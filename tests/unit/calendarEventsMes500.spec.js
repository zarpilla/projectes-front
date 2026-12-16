// issues/500 — Hores, Mes: with «Calendari» on, the person's events without
// hours show in each day; a click opens them in the panel; «Afegeix registre»
// makes their hours at once. Slots added from an event without a project
// count as hours for it: the event is not shown again.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'
import VCalendar from 'v-calendar'
import { EVENTS_KEY } from '@/domain/calendarEvents.js'
import { clearEventsCache } from '@/service/calendarEvents.js'

globalThis.ResizeObserver ??= class { observe () {} unobserve () {} disconnect () {} }

let activities = []
let logs = []
let events = []
const get = vi.fn(async url => {
  if (url === 'me') return { data: { id: 1, google_calendar: true } }
  if (url.startsWith('activities/import-calendar')) return { data: { ical: events } }
  if (url.startsWith('activities/calendar')) return { data: activities }
  if (url.startsWith('workday-logs')) return { data: logs }
  return { data: [] }
})
const post = vi.fn(async (url, data) => ({ data: { id: url === 'activities' ? 60 : 61, ...data } }))
vi.mock('@/service/index', () => ({ default: () => ({ get, put: vi.fn(async () => ({ data: {} })), post, delete: vi.fn() }) }))
import DedicationInput from '@/components/DedicationInput.vue'

const PROJECTS = [{ id: 1, name: 'Web', project_state: { can_assign_activities: true } }]
async function mountInput () {
  const w = mount(DedicationInput, {
    props: { date1: new Date(2026, 11, 1), date2: new Date(2026, 11, 31), user: 5, users: [{ id: 5, username: 'Anna' }], projects: PROJECTS },
    global: {
      plugins: [createPinia(), Buefy, [VCalendar, { componentPrefix: 'v' }]],
      stubs: { 'download-excel': true, 'kk-progress': true, 'b-modal': true, 'modal-box-dedication': true }
    }
  })
  await flushPromises()
  await flushPromises()
  vi.spyOn(w.vm.$buefy.snackbar, 'open').mockImplementation(() => {})
  vi.spyOn(w.vm.$buefy.toast, 'open').mockImplementation(() => {})
  return w
}
const shown = w => w.vm.attributes.filter(a => a.customData && a.customData.type === 'ical').map(a => a.customData.project)

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('user', JSON.stringify({ id: 5 }))
  localStorage.setItem(EVENTS_KEY, '1')
  clearEventsCache()
  activities = [{ id: 9, date: '2026-12-15', hours: 1, project: { id: 1, name: 'Web' }, uid_ical: 'done', users_permissions_user: { id: 5, username: 'Anna' } }]
  logs = [{ id: 3, date: '2026-12-16', hour_in: '12:00:00.000', hour_out: '13:00:00.000', activity: null, uid_ical: 'slot' }]
  events = [
    { uid: 'done', summary: 'Web feta', start: '2026-12-15T09:00:00', end: '2026-12-15T10:00:00' },
    { uid: 'slot', summary: 'Fitxada', start: '2026-12-16T12:00:00', end: '2026-12-16T13:00:00' },
    { uid: 'web', summary: 'Web reunió', start: '2026-12-17T10:00:00', end: '2026-12-17T11:00:00' }
  ]
  get.mockClear(); post.mockClear()
})

describe('Hores, Mes, today (issues/492)', () => {
  it('marks today with the accent, like Setmana and Dia, not in red', async () => {
    const w = await mountInput()
    const today = w.vm.attributes.find(a => a.key === 'today')
    expect(today.highlight).toEqual(expect.objectContaining({ class: 'is-today-mark', fillMode: 'solid' }))
  })
})

describe('Hores, Mes, a click on an empty spot of a day (issues/492)', () => {
  const inDay = html => {
    const day = document.createElement('div')
    day.className = 'vc-day'
    day.innerHTML = html
    return day.firstElementChild
  }
  it('closes the panel; a click on an entry or the day number does not', async () => {
    const w = await mountInput()
    w.vm.wide = true
    w.vm.isModalEditActive = true
    await flushPromises()
    await w.vm.calendarClicked({ target: inDay('<span class="tag tag-hours">Web</span>') })
    await w.vm.calendarClicked({ target: inDay('<span class="day-label">3</span>') })
    expect(w.vm.isModalEditActive).toBe(true)
    await w.vm.calendarClicked({ target: inDay('<div class="empty"></div>') })
    await flushPromises()
    expect(w.vm.isModalEditActive).toBe(false)
  })
})

describe('Hores, Mes, with «Calendari» on (issues/500)', () => {
  it('shows only the events without hours (an activity or a slot linked to them)', async () => {
    const w = await mountInput()
    expect(w.vm.canShowEvents).toBe(true)
    expect(shown(w)).toEqual(['Web reunió'])
  })

  it('switched off, they go; on again, they come back without duplicates', async () => {
    const w = await mountInput()
    w.vm.toggleEvents(false)
    expect(shown(w)).toEqual([])
    expect(localStorage.getItem(EVENTS_KEY)).toBe('0')
    w.vm.toggleEvents(true)
    await flushPromises()
    w.vm.showICalEvents()
    expect(shown(w)).toEqual(['Web reunió'])
  })

  it('a click opens the event; «Afegeix registre» saves its hours and slot', async () => {
    const w = await mountInput()
    const attr = w.vm.attributes.find(a => a.customData && a.customData.type === 'ical')
    await w.vm.pickEvent(attr)
    await flushPromises()
    expect(w.vm.selectedEvent).toMatchObject({ key: 'web', start: 600, end: 660 })
    const panel = w.findComponent({ name: 'CalendarEventPanel' })
    expect(panel.vm.project.id).toBe(1)
    await w.vm.addEvent(panel.vm.project)
    await flushPromises()
    expect(post).toHaveBeenCalledWith('activities', expect.objectContaining({ date: '2026-12-17', hours: 1, project: 1, uid_ical: 'web' }))
    expect(post).toHaveBeenCalledWith('workday-logs', expect.objectContaining({ hour_in: '10:00:00.000', hour_out: '11:00:00.000', activity: 60 }))
    expect(w.vm.selectedEvent).toBeNull()
  })

  it('«Edita i afegeix» opens the form with the event and the project chosen', async () => {
    const w = await mountInput()
    const attr = w.vm.attributes.find(a => a.customData && a.customData.type === 'ical')
    await w.vm.pickEvent(attr)
    w.vm.editEvent(null)
    await flushPromises()
    expect(w.vm.isModalEditActive).toBe(true)
    expect(w.vm.dedicationObject).toMatchObject({ uid_ical: 'web', project: null, hour_in: '10:00', hour_out: '11:00' })
  })
})
