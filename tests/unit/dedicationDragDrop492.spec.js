// issues/492 — Hores, month view: an entry dragged to another day moves there
// (with Alt / Ctrl, a copy), and dragged by its handle it repeats on the
// working days up to the day it lands on, skipping weekends and holidays.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'
import VCalendar from 'v-calendar'

globalThis.ResizeObserver ??= class { observe () {} unobserve () {} disconnect () {} }

let LOGS = []
const get = vi.fn(async url => {
  if (url.startsWith('workday-logs?_where[activity.id]=')) {
    const id = Number(url.match(/activity\.id]=(\d+)/)[1])
    return { data: LOGS.filter(l => l.activity && l.activity.id === id) }
  }
  if (url.startsWith('workday-logs?_where[date_gte]=')) {
    const date = url.match(/date_gte]=([\d-]+)/)[1]
    return { data: LOGS.filter(l => l.date === date) }
  }
  return { data: [] }
})
const del = vi.fn(async () => ({ data: {} }))
const put = vi.fn(async (url, data) => ({ data }))
const post = vi.fn(async (url, data) => ({ data }))
vi.mock('@/service/index', () => ({ default: () => ({ get, put, post, delete: del }) }))
import DedicationInput from '@/components/DedicationInput.vue'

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
  w.vm.monthFestives = [{ date: '2026-12-25' }]
  return w
}

const attr = {
  customData: {
    type: 'activity',
    a: { id: 7, date: '2026-12-22', hours: 2, description: 'x', project: { id: 1, name: 'Web' }, users_permissions_user: { id: 5 } }
  }
}
const dragEvent = (keys = {}) => ({ dataTransfer: { setData () {}, effectAllowed: '' }, preventDefault () {}, ...keys })
const day = iso => ({ date: new Date(iso + 'T12:00:00') })

beforeEach(() => { put.mockClear(); post.mockClear(); del.mockClear(); LOGS = [] })

describe('month drag and drop (issues/492)', () => {
  it('moves the entry to the day it is dropped on', async () => {
    const w = await mountInput()
    w.vm.dragStartEntry(dragEvent(), attr)
    await w.vm.dropOnDay(dragEvent(), day('2026-12-23'))
    expect(put).toHaveBeenCalledWith('activities/7', { date: '2026-12-23', users_permissions_user: 5 })
    expect(post).not.toHaveBeenCalled()
  })

  it('moved with its slot onto a day clocked without a project, that time gives way (no double «Fitxat»)', async () => {
    LOGS = [
      // the slot of the hours, already on the new day (the API moved it)
      { id: 40, date: '2026-12-23', hour_in: '09:00:00.000', hour_out: '11:00:00.000', activity: { id: 7 } },
      // clocked on the new day, no project
      { id: 41, date: '2026-12-23', hour_in: '08:00:00.000', hour_out: '14:00:00.000', activity: null }
    ]
    const w = await mountInput()
    w.vm.dragStartEntry(dragEvent(), attr)
    await w.vm.dropOnDay(dragEvent(), day('2026-12-23'))
    expect(put).toHaveBeenCalledWith('activities/7', { date: '2026-12-23', users_permissions_user: 5 })
    // the free time keeps 8–9 and 11–14, never 9–11
    const pieces = [
      ...put.mock.calls.filter(c => c[0] === 'workday-logs/41').map(c => c[1].data || c[1]),
      ...post.mock.calls.filter(c => c[0] === 'workday-logs').map(c => c[1].data || c[1])
    ].map(d => `${d.hour_in.slice(0, 5)}-${d.hour_out.slice(0, 5)}`).sort()
    expect(pieces).toEqual(['08:00-09:00', '11:00-14:00'])
    expect(put.mock.calls.some(c => c[0] === 'workday-logs/40')).toBe(false)
  })

  it('moved without a slot, nothing else is touched', async () => {
    LOGS = [{ id: 41, date: '2026-12-23', hour_in: '08:00:00.000', hour_out: '14:00:00.000', activity: null }]
    const w = await mountInput()
    w.vm.dragStartEntry(dragEvent(), attr)
    await w.vm.dropOnDay(dragEvent(), day('2026-12-23'))
    expect(put.mock.calls.map(c => c[0])).toEqual(['activities/7'])
    expect(post).not.toHaveBeenCalled()
    expect(del).not.toHaveBeenCalled()
  })

  it('copies it with Alt', async () => {
    const w = await mountInput()
    w.vm.dragStartEntry(dragEvent(), attr)
    await w.vm.dropOnDay(dragEvent({ altKey: true }), day('2026-12-23'))
    expect(put).not.toHaveBeenCalled()
    expect(post).toHaveBeenCalledWith('activities', expect.objectContaining({ date: '2026-12-23', hours: 2, project: 1, users_permissions_user: 5 }))
  })

  it('repeats it from the handle on the working days, skipping Christmas and the weekend', async () => {
    const w = await mountInput()
    w.vm.repeatArmed = true
    w.vm.dragStartEntry(dragEvent(), attr)
    await w.vm.dropOnDay(dragEvent(), day('2026-12-28'))
    expect(post.mock.calls.map(c => c[1].date)).toEqual(['2026-12-23', '2026-12-24', '2026-12-28'])
  })

  it('a click on the handle without dragging leaves the next drag a move', async () => {
    const w = await mountInput()
    w.vm.armRepeat()
    window.dispatchEvent(new Event('pointerup'))
    w.vm.dragStartEntry(dragEvent(), attr)
    await w.vm.dropOnDay(dragEvent(), day('2026-12-28'))
    expect(put).toHaveBeenCalledWith('activities/7', { date: '2026-12-28', users_permissions_user: 5 })
    expect(post).not.toHaveBeenCalled()
  })

  it('the drag that starts from the handle repeats, whatever the browser does with the pointer', async () => {
    const w = await mountInput()
    w.vm.armRepeat()
    w.vm.dragStartEntry(dragEvent(), attr)
    window.dispatchEvent(new Event('pointercancel'))
    await w.vm.dropOnDay(dragEvent(), day('2026-12-24'))
    expect(post.mock.calls.map(c => c[1].date)).toEqual(['2026-12-23', '2026-12-24'])
  })

  it('does nothing when dropped on its own day', async () => {
    const w = await mountInput()
    w.vm.dragStartEntry(dragEvent(), attr)
    await w.vm.dropOnDay(dragEvent(), day('2026-12-22'))
    expect(put).not.toHaveBeenCalled()
    expect(post).not.toHaveBeenCalled()
  })
})
