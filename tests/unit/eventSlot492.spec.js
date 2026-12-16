// issues/492 (2026-12-16) — hours entered from a calendar event (Google or iCal)
// get their slot in the workday register at the event's time, from
// EVENT_SLOTS_FROM on: Resilience enters almost every hour from its calendar
// and they all showed «Sense hora». The slot is as long as the hours entered;
// whole-day events and older ones get none.
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'
import VCalendar from 'v-calendar'
import { eventSlot, EVENT_SLOTS_FROM } from '@/domain/hoursCalendar.js'
import { slotForEvent } from '@/service/workdaySlots.js'

globalThis.ResizeObserver ??= class { observe () {} unobserve () {} disconnect () {} }

// local times: the screen shows the event where the calendar has it
const at = (date, hm) => new Date(`${date}T${hm}:00`).toISOString()
const meeting = { uid: 'abc', start: at('2026-12-02', '09:15'), end: at('2026-12-02', '10:45') }

describe('eventSlot', () => {
  it('starts at the event and lasts the event without hours entered', () => {
    expect(eventSlot(meeting)).toEqual({ date: '2026-12-02', start: 555, end: 645 })
  })

  it('lasts the hours entered when they were changed', () => {
    expect(eventSlot(meeting, 0.75)).toEqual({ date: '2026-12-02', start: 555, end: 600 })
    expect(eventSlot(meeting, '2')).toEqual({ date: '2026-12-02', start: 555, end: 675 })
  })

  it('never goes past 23:59', () => {
    const late = { start: at('2026-12-02', '22:00'), end: at('2026-12-03', '01:00') }
    expect(eventSlot(late)).toEqual({ date: '2026-12-02', start: 1320, end: 1439 })
  })

  it('gives none for a whole-day event (Google allDay, iCal datetype date)', () => {
    expect(eventSlot({ ...meeting, allDay: true })).toBe(null)
    expect(eventSlot({ ...meeting, datetype: 'date' })).toBe(null)
  })

  it('gives none before EVENT_SLOTS_FROM, one on that day', () => {
    expect(EVENT_SLOTS_FROM).toBe('2026-12-01')
    expect(eventSlot({ start: at('2026-11-30', '09:00'), end: at('2026-11-30', '10:00') })).toBe(null)
    expect(eventSlot({ start: at('2026-12-01', '09:00'), end: at('2026-12-01', '10:00') })).toEqual({ date: '2026-12-01', start: 540, end: 600 })
  })

  it('gives none without a length or a start', () => {
    expect(eventSlot(meeting, 0)).toBe(null)
    expect(eventSlot({ start: meeting.start, end: meeting.start })).toBe(null)
    expect(eventSlot({})).toBe(null)
    expect(eventSlot(null)).toBe(null)
  })
})

const fakeApi = (logs = []) => {
  let next = 100
  return {
    get: vi.fn(async () => ({ data: logs })),
    put: vi.fn(async () => ({ data: {} })),
    post: vi.fn(async () => ({ data: { id: next++ } })),
    delete: vi.fn(async () => ({ data: {} }))
  }
}

describe('slotForEvent', () => {
  it('creates the slot linked to the activity', async () => {
    const api = fakeApi()
    const id = await slotForEvent(api, { activityId: 9, event: meeting, user: 7 })
    expect(api.get).toHaveBeenCalledWith(expect.stringContaining('date_gte]=2026-12-02&[date_lte]=2026-12-02&[users_permissions_user.id]=7'))
    expect(api.post).toHaveBeenCalledWith('workday-logs', { date: '2026-12-02', hour_in: '09:15:00.000', hour_out: '10:45:00.000', users_permissions_user: 7, activity: 9 })
    expect(id).toBe(100)
  })

  it('the clocked time without a project of that day gives way to it', async () => {
    const api = fakeApi([{ id: 4, date: '2026-12-02', hour_in: '08:00:00.000', hour_out: '14:00:00.000', activity: null }])
    await slotForEvent(api, { activityId: 9, event: meeting, user: 7 })
    expect(api.put).toHaveBeenCalledWith('workday-logs/4', { date: '2026-12-02', hour_in: '08:00:00.000', hour_out: '09:15:00.000' })
    expect(api.post).toHaveBeenCalledWith('workday-logs', expect.objectContaining({ hour_in: '10:45:00.000', hour_out: '14:00:00.000', activity: null }))
    expect(api.post).toHaveBeenLastCalledWith('workday-logs', expect.objectContaining({ hour_in: '09:15:00.000', activity: 9 }))
  })

  it('leaves the other slots with a project as they are', async () => {
    const api = fakeApi([{ id: 4, date: '2026-12-02', hour_in: '09:00:00.000', hour_out: '10:00:00.000', activity: { id: 3 } }])
    await slotForEvent(api, { activityId: 9, event: meeting, user: 7 })
    expect(api.put).not.toHaveBeenCalled()
    expect(api.delete).not.toHaveBeenCalled()
    expect(api.post).toHaveBeenCalledTimes(1)
  })

  it('makes none when the activity already has its slot', async () => {
    const api = fakeApi([{ id: 4, date: '2026-12-02', hour_in: '09:15:00.000', hour_out: '10:45:00.000', activity: { id: 9 } }])
    expect(await slotForEvent(api, { activityId: 9, event: meeting, user: 7 })).toBe(null)
    expect(api.post).not.toHaveBeenCalled()
  })

  it('asks nothing when the event gives no slot', async () => {
    const api = fakeApi()
    expect(await slotForEvent(api, { activityId: 9, event: { ...meeting, allDay: true }, user: 7 })).toBe(null)
    expect(api.get).not.toHaveBeenCalled()
  })
})

// the Mes view: an event clicked and saved, and «Importa» of the events
const get = vi.fn(async () => ({ data: [] }))
const post = vi.fn(async url => ({ data: { id: url === 'activities' ? 61 : 62 } }))
vi.mock('@/service/index', () => ({ default: () => ({ get, put: vi.fn(async () => ({ data: {} })), post, delete: vi.fn() }) }))
const { default: DedicationInput } = await import('@/components/DedicationInput.vue')

async function mountInput () {
  const w = mount(DedicationInput, {
    props: { date1: new Date(2026, 11, 1), date2: new Date(2026, 11, 31), user: 5, users: [], projects: [{ id: 1, name: 'Web' }] },
    global: {
      plugins: [createPinia(), Buefy, [VCalendar, { componentPrefix: 'v' }]],
      stubs: { 'download-excel': true, 'kk-progress': true, 'b-modal': true, 'modal-box-dedication': true }
    }
  })
  await flushPromises()
  vi.spyOn(w.vm.$buefy.snackbar, 'open').mockImplementation(() => {})
  return w
}

describe('DedicationInput: an event saved from the month view', () => {
  it('saves the hours and their slot at the event time', async () => {
    const w = await mountInput()
    post.mockClear()
    w.vm.showModalICal({ customData: { a: { ...meeting, summary: 'Web reunió' }, hours: 1.5 } })
    await w.vm.saveActivity({ ...w.vm.dedicationObject, hours: '1', users_permissions_user: 5, project: 1 })
    expect(post).toHaveBeenCalledWith('activities', expect.objectContaining({ uid_ical: 'abc', hours: 1 }))
    expect(post).toHaveBeenCalledWith('workday-logs', { date: '2026-12-02', hour_in: '09:15:00.000', hour_out: '10:15:00.000', users_permissions_user: 5, activity: 61 })
  })

  it('makes no slot for hours entered by hand', async () => {
    const w = await mountInput()
    post.mockClear()
    await w.vm.saveActivity({ date: '2026-12-02', hours: '1', users_permissions_user: 5, project: 1, uid_ical: null })
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith('activities', expect.anything())
  })

  it('keeps the hours and warns when the slot cannot be made', async () => {
    const w = await mountInput()
    post.mockClear()
    post.mockImplementation(async url => {
      if (url === 'workday-logs') throw new Error('500')
      return { data: { id: 61 } }
    })
    w.vm.showModalICal({ customData: { a: { ...meeting, summary: 'Web reunió' }, hours: 1.5 } })
    await w.vm.saveActivity({ ...w.vm.dedicationObject, hours: '1.5', users_permissions_user: 5, project: 1 })
    expect(w.vm.$buefy.snackbar.open).toHaveBeenCalledWith(expect.objectContaining({ type: 'is-warning' }))
    expect(w.vm.isModalEditActive).toBe(false)
  })
})
