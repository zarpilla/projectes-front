// issues/492 — the hours calendar saves slots like the workday register:
// one slot = one activity (hours = exit − entry); no project, no activity.
import { describe, it, expect, vi } from 'vitest'
import { saveSlot, deleteSlot, placeActivity, clockIn, clockOut, mergeFreeSlots } from '@/service/workdaySlots.js'

const fakeApi = () => {
  let next = 100
  return {
    put: vi.fn(async () => ({ data: {} })),
    post: vi.fn(async () => ({ data: { id: next++ } })),
    delete: vi.fn(async () => ({ data: {} }))
  }
}

describe('saveSlot', () => {
  it('creates the activity and the slot linked to it', async () => {
    const api = fakeApi()
    const r = await saveSlot(api, { date: '2026-12-15', start: 570, end: 720, user: 7, project: 3, description: 'Fitxes' })
    expect(api.post).toHaveBeenNthCalledWith(1, 'activities', { hours: 2.5, date: '2026-12-15', users_permissions_user: 7, project: 3, description: 'Fitxes' })
    expect(api.post).toHaveBeenNthCalledWith(2, 'workday-logs', { date: '2026-12-15', hour_in: '09:30:00.000', hour_out: '12:00:00.000', users_permissions_user: 7, activity: 100 })
    expect(r).toEqual({ id: 101, activityId: 100 })
  })

  it('updates both when a linked slot is moved or resized', async () => {
    const api = fakeApi()
    await saveSlot(api, { id: 8, activityId: 4, date: '2026-12-16', start: 600, end: 660, user: 7, project: 3 })
    expect(api.put).toHaveBeenCalledWith('activities/4', expect.objectContaining({ hours: 1, date: '2026-12-16', project: 3 }))
    expect(api.put).toHaveBeenCalledWith('workday-logs/8', expect.objectContaining({ hour_in: '10:00:00.000', hour_out: '11:00:00.000', activity: 4 }))
    expect(api.post).not.toHaveBeenCalled()
  })

  it('removes the activity when the project is taken away', async () => {
    const api = fakeApi()
    const r = await saveSlot(api, { id: 8, activityId: 4, date: '2026-12-16', start: 600, end: 660, user: 7, project: null })
    expect(api.delete).toHaveBeenCalledWith('activities/4')
    expect(api.put).toHaveBeenCalledWith('workday-logs/8', expect.objectContaining({ activity: null }))
    expect(r.activityId).toBe(null)
  })

  it('saves a slot without a project as clocked time only', async () => {
    const api = fakeApi()
    await saveSlot(api, { date: '2026-12-16', start: 600, end: 615, user: 7 })
    expect(api.post).toHaveBeenCalledTimes(1)
    expect(api.post).toHaveBeenCalledWith('workday-logs', expect.objectContaining({ activity: null }))
  })
})

describe('deleteSlot and placeActivity', () => {
  it('deletes the slot and its activity', async () => {
    const api = fakeApi()
    await deleteSlot(api, { id: 8, activityId: 4 })
    expect(api.delete.mock.calls).toEqual([['activities/4'], ['workday-logs/8']])
  })

  it('places hours without a time as a slot as long as them, moving the day', async () => {
    const api = fakeApi()
    await placeActivity(api, { id: 4, date: '2026-12-14', hours: 1.5 }, { date: '2026-12-15', start: 540, user: 7 })
    expect(api.put).toHaveBeenCalledWith('activities/4', { date: '2026-12-15' })
    expect(api.post).toHaveBeenCalledWith('workday-logs', { date: '2026-12-15', hour_in: '09:00:00.000', hour_out: '10:30:00.000', users_permissions_user: 7, activity: 4 })
  })
})

describe('carveFreeSlots', () => {
  it('cuts the free slot around the new one', async () => {
    const { carveFreeSlots } = await import('@/service/workdaySlots.js')
    const api = fakeApi()
    await carveFreeSlots(api, [{ id: 1, start: 480, end: 960 }], { date: '2026-07-20', start: 600, end: 720, user: 7 })
    expect(api.put).toHaveBeenCalledWith('workday-logs/1', { date: '2026-07-20', hour_in: '08:00:00.000', hour_out: '10:00:00.000' })
    expect(api.post).toHaveBeenCalledWith('workday-logs', { date: '2026-07-20', hour_in: '12:00:00.000', hour_out: '16:00:00.000', users_permissions_user: 7, activity: null })
  })
})

describe('a slot dropped late in the day', () => {
  it('ends at 23:59, not 24:00 (the backend refuses it)', async () => {
    const api = fakeApi()
    await placeActivity(api, { id: 4, date: '2026-12-15', hours: 8 }, { date: '2026-12-15', start: 20 * 60, user: 7 })
    expect(api.post).toHaveBeenCalledWith('workday-logs', expect.objectContaining({ hour_in: '20:00:00.000', hour_out: '23:59:00.000' }))
  })
})

describe('the clock', () => {
  it('«Fitxa l\'entrada» opens a slot with no exit and no project', async () => {
    const api = fakeApi()
    await clockIn(api, { date: '2026-12-15', start: 545, user: 7 })
    expect(api.post).toHaveBeenCalledTimes(1)
    expect(api.post).toHaveBeenCalledWith('workday-logs', { date: '2026-12-15', hour_in: '09:05:00.000', hour_out: null, users_permissions_user: 7, activity: null })
  })

  it('«Fitxa la sortida» closes it, and its project gets the hours of the slot', async () => {
    const api = fakeApi()
    await clockOut(api, { id: 8, activityId: 4, date: '2026-12-15', start: 540, end: null, user: 7, project: 3, description: 'Web' }, 630)
    expect(api.put).toHaveBeenCalledWith('activities/4', expect.objectContaining({ hours: 1.5, project: 3, description: 'Web' }))
    expect(api.put).toHaveBeenCalledWith('workday-logs/8', expect.objectContaining({ hour_in: '09:00:00.000', hour_out: '10:30:00.000', activity: 4 }))
  })

  it('a slot of an earlier day closes at 23:59 of its own day, not at the time now', async () => {
    const api = fakeApi()
    await clockOut(api, { id: 8, activityId: 4, date: '2026-12-14', start: 1200, end: null, user: 7, project: 3 }, 30, '2026-12-15')
    expect(api.put).toHaveBeenCalledWith('activities/4', expect.objectContaining({ date: '2026-12-14', hours: 4 - 1 / 60 }))
    expect(api.put).toHaveBeenCalledWith('workday-logs/8', expect.objectContaining({ date: '2026-12-14', hour_out: '23:59:00.000' }))
  })
})

describe('mergeFreeSlots', () => {
  it('stretches the first free slot and deletes the pieces it swallows', async () => {
    const api = fakeApi()
    await mergeFreeSlots(api, [{ id: 1, start: 765, end: 780 }, { id: 2, start: 780, end: 930 }], { date: '2026-07-20', touched: [2] })
    expect(api.put).toHaveBeenCalledWith('workday-logs/1', { date: '2026-07-20', hour_in: '12:45:00.000', hour_out: '15:30:00.000' })
    expect(api.delete).toHaveBeenCalledWith('workday-logs/2')
  })
})
