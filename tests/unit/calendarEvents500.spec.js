// issues/500 — the person's calendar events beside the hours, as Toggl Track
// does: Setmana and Dia show them in a lane at the right of each day; a click
// shows the event and «Afegeix registre», which makes the hours and their slot
// at the event's time with the project its title names, or a slot without a
// project linked to the event (uid_ical). Events with hours are not shown.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'
import {
  eventKey, eventTimes, pendingEvents, matchEventProject, eventDedicationType, monthsOf,
  hasCalendar, eventLink, eventWhen, readShowEvents, writeShowEvents, EVENTS_KEY, toPending
} from '@/domain/calendarEvents.js'
import { fetchEvents, addEventEntry, clearEventsCache } from '@/service/calendarEvents.js'

const ASSIGNABLE = { project_state: { can_assign_activities: true } }
const PROJECTS = [
  { id: 3, name: 'Web', ...ASSIGNABLE, default_dedication_type: { id: 7 } },
  { id: 4, name: 'Fira', ...ASSIGNABLE },
  { id: 5, name: 'PRN-Calendari', ...ASSIGNABLE },
  { id: 6, name: 'Àgora', ...ASSIGNABLE },
  { id: 8, name: 'Mare', ...ASSIGNABLE, is_mother: true },
  { id: 9, name: 'Tancat', project_state: { can_assign_activities: false } }
]

describe('calendar events, the rules (issues/500)', () => {
  it('an occurrence of an iCal recurring event is told apart by its day; Google ids are their own', () => {
    expect(eventKey({ uid: 'a' })).toBe('a')
    expect(eventKey({ uid: 'a', recurringDate: '2026-07-21' })).toBe('a@2026-07-21')
    expect(eventKey({ uid: 'g_1', recurringDate: '2026-07-21', isGoogleCalendar: true })).toBe('g_1')
  })

  it('times in minutes of the day; past midnight ends at 23:59; whole-day ones have none', () => {
    expect(eventTimes({ start: '2026-07-21T09:15:00', end: '2026-07-21T10:45:00' })).toEqual({ date: '2026-07-21', start: 555, end: 645, allDay: false })
    expect(eventTimes({ start: '2026-07-21T22:00:00', end: '2026-07-22T01:00:00' }).end).toBe(23 * 60 + 59)
    expect(eventTimes({ start: '2026-07-21T00:00:00', end: '2026-07-22T00:00:00', allDay: true })).toMatchObject({ date: '2026-07-21', allDay: true, start: null })
    expect(eventTimes({ start: '2026-07-21', datetype: 'date' }).allDay).toBe(true)
    expect(eventTimes({ start: '2026-07-21T09:00:00', end: '2026-07-21T09:00:00' })).toBeNull()
    expect(eventTimes({})).toBeNull()
  })

  it('events with hours (an activity or a slot) are left out, and so are other days', () => {
    const events = [
      { uid: 'free', summary: 'Lliure', start: '2026-07-21T12:00:00', end: '2026-07-21T13:00:00' },
      { uid: 'act', summary: 'Fet', start: '2026-07-21T09:00:00', end: '2026-07-21T10:00:00' },
      { uid: 'slot', summary: 'Fitxat', start: '2026-07-21T15:00:00', end: '2026-07-21T16:00:00' },
      { uid: 'rec', recurringDate: '2026-07-20', summary: 'Setmanal', start: '2026-07-20T08:00:00', end: '2026-07-20T09:00:00' },
      { uid: 'rec', recurringDate: '2026-07-21', summary: 'Setmanal', start: '2026-07-21T08:00:00', end: '2026-07-21T09:00:00' },
      { uid: 'old', recurringDate: '2026-07-22', summary: 'Abans', start: '2026-07-22T08:00:00', end: '2026-07-22T09:00:00' },
      { uid: 'away', summary: 'Un altre mes', start: '2026-08-21T08:00:00', end: '2026-08-21T09:00:00' },
      { uid: 'day', summary: 'Vacances', start: '2026-07-21T00:00:00', end: '2026-07-22T00:00:00', allDay: true }
    ]
    const list = pendingEvents(events, {
      dates: ['2026-07-20', '2026-07-21', '2026-07-22'],
      activities: [{ uid_ical: 'act', date: '2026-07-21' }, { uid_ical: 'rec@2026-07-20', date: '2026-07-20' }, { uid_ical: 'old', date: '2026-07-22' }],
      logs: [{ uid_ical: 'slot', date: '2026-07-21' }]
    })
    // the recurring one on the 21st is still to add; «old» was saved by its bare uid that day
    expect(list.map(e => e.key)).toEqual(['day', 'rec@2026-07-21', 'free'])
    expect(list[2]).toMatchObject({ title: 'Lliure', start: 720, end: 780, hours: 1 })
  })

  it('the project its title names, as «Importa .ics» finds it', () => {
    const ok = PROJECTS.filter(p => p.project_state.can_assign_activities && !p.is_mother)
    expect(matchEventProject('Web reunió amb la Carla', ok).id).toBe(3)
    expect(matchEventProject('agora assemblea', ok).id).toBe(6)
    expect(matchEventProject('[Fira] muntatge', ok).id).toBe(4)
    expect(matchEventProject('[x-Calendari] revisió', ok).id).toBe(5)
    expect(matchEventProject('PRN-Calen seguiment', ok).id).toBe(5)
    expect(matchEventProject('Dinar', ok)).toBeNull()
    expect(matchEventProject('', ok)).toBeNull()
  })

  it('dedication type: [h1]…[h4] in the title, else the project\'s own', () => {
    expect(eventDedicationType('Web [H2] disseny', PROJECTS[0])).toBe(2)
    expect(eventDedicationType('Web disseny', PROJECTS[0])).toBe(7)
    expect(eventDedicationType('Fira', PROJECTS[1])).toBeNull()
  })

  it('a month at a time; calendar from the person\'s iCal or the entity\'s Google', () => {
    expect(monthsOf(['2026-07-27', '2026-08-02'])).toEqual({ from: '2026-07-01', to: '2026-08-31' })
    expect(hasCalendar({ id: 1, ical: 'https://cal/x.ics' }, {})).toBe(true)
    expect(hasCalendar({ id: 1, ical: '' }, {})).toBe(false)
    expect(hasCalendar({ id: 1 }, { google_calendar: true })).toBe(true)
    expect(hasCalendar(null, { google_calendar: true })).toBe(false)
  })

  it('only https links; «Calendari» remembered in the browser', () => {
    expect(eventLink({ url: 'https://calendar.google.com/x' })).toBe('https://calendar.google.com/x')
    expect(eventLink({ url: 'javascript:alert(1)' })).toBe('')
    localStorage.clear()
    expect(readShowEvents()).toBe(false)
    writeShowEvents(true)
    expect(localStorage.getItem(EVENTS_KEY)).toBe('1')
    expect(readShowEvents()).toBe(true)
  })

  it('says when it is', () => {
    const p = toPending({ uid: 'a', summary: 'X', start: '2026-07-21T09:00:00', end: '2026-07-21T10:30:00' })
    expect(eventWhen(p)).toBe('dimarts 21 de juliol · 9:00 – 10:30 · 1 h 30 min')
    // «d'octubre», as Catalan writes it
    expect(eventWhen(toPending({ uid: 'b', start: '2025-10-15T09:00:00', end: '2025-10-15T09:45:00' }))).toBe("dimecres 15 d'octubre · 9:00 – 9:45 · 45 min")
  })
})

describe('calendar events, the API (issues/500)', () => {
  beforeEach(() => clearEventsCache())

  it('reads a month once in five minutes, again when asked fresh', async () => {
    const api = { get: vi.fn(async () => ({ data: { ical: [{ uid: 'a' }] } })) }
    const at = 1000
    expect(await fetchEvents(api, { user: 5, from: '2026-07-01', to: '2026-07-31' }, at)).toEqual([{ uid: 'a' }])
    expect(api.get).toHaveBeenCalledWith('activities/import-calendar/5?from=2026-07-01&to=2026-08-01')
    await fetchEvents(api, { user: 5, from: '2026-07-01', to: '2026-07-31' }, at + 5 * 60 * 1000)
    expect(api.get).toHaveBeenCalledTimes(1)
    await fetchEvents(api, { user: 5, from: '2026-07-01', to: '2026-07-31' }, at + 5 * 60 * 1000 + 1)
    expect(api.get).toHaveBeenCalledTimes(2)
    await fetchEvents(api, { user: 5, from: '2026-07-01', to: '2026-07-31', fresh: true }, at + 5 * 60 * 1000 + 2)
    expect(api.get).toHaveBeenLastCalledWith('activities/import-calendar/5?from=2026-07-01&to=2026-08-01&fresh=1')
  })

  const fakeApi = () => {
    const calls = []
    return {
      calls,
      get: vi.fn(async () => ({ data: [] })),
      post: vi.fn(async (url, data) => { calls.push([url, data]); return { data: { id: url === 'activities' ? 70 : 80 } } }),
      put: vi.fn(async () => ({ data: {} })),
      delete: vi.fn(async () => ({ data: {} }))
    }
  }
  const event = { uid: 'ev1', summary: 'Web [h2] reunió', start: '2026-07-21T09:00:00', end: '2026-07-21T10:30:00' }

  it('«Afegeix registre» with a project: its hours and their slot, linked to the event', async () => {
    const api = fakeApi()
    const r = await addEventEntry(api, { event, project: PROJECTS[0], user: 5 })
    expect(r).toEqual({ id: 80, activityId: 70 })
    expect(api.calls[0]).toEqual(['activities', expect.objectContaining({
      date: '2026-07-21', hours: 1.5, project: 3, description: 'Web [h2] reunió', dedication_type: 2, uid_ical: 'ev1', users_permissions_user: 5
    })])
    expect(api.calls[1]).toEqual(['workday-logs', expect.objectContaining({ hour_in: '09:00:00.000', hour_out: '10:30:00.000', activity: 70 })])
  })

  it('without a project it refuses: nothing is saved', async () => {
    const api = fakeApi()
    await expect(addEventEntry(api, { event, project: null, user: 5 })).rejects.toThrow(/Tria el projecte/)
    expect(api.post).not.toHaveBeenCalled()
  })

  it('a whole-day event needs the form', async () => {
    const api = fakeApi()
    await expect(addEventEntry(api, { event: { uid: 'd', start: '2026-07-21', allDay: true }, user: 5 })).rejects.toThrow(/tot el dia/)
    expect(api.post).not.toHaveBeenCalled()
  })
})

// ---- the week view, with an in-memory register ----
let logs = []
let activities = []
let events = []
let nextId = 500
const NAMES = { 3: 'Web', 4: 'Fira' }
const toLog = data => ({ ...data, activity: data.activity ? activities.find(a => a.id === data.activity) || { id: data.activity } : null })
const get = vi.fn(async url => {
  if (url.startsWith('users')) return { data: [{ id: 5, username: 'Anna', ical: 'https://cal.exemple.coop/anna.ics' }] }
  if (url === 'me') return { data: { id: 1 } }
  if (url.startsWith('activities/import-calendar')) return { data: { ical: events } }
  if (url.startsWith('workday-logs')) return { data: logs.map(l => ({ ...l })) }
  if (url.startsWith('activities/calendar')) return { data: activities.map(a => ({ ...a })) }
  if (url.startsWith('projects/basic')) return { data: PROJECTS.slice(0, 2) }
  return { data: [] }
})
const post = vi.fn(async (url, data) => {
  const row = { ...data, id: nextId++ }
  if (url === 'workday-logs') logs.push(toLog(row))
  if (url === 'activities') activities.push({ ...row, project: { id: data.project, name: NAMES[data.project] } })
  return { data: row }
})
const put = vi.fn(async (url, data) => {
  const [kind, id] = url.split('/')
  if (kind === 'workday-logs') {
    const i = logs.findIndex(l => l.id === +id)
    logs[i] = { ...logs[i], ...('activity' in data ? toLog(data) : data) }
  } else {
    const a = activities.find(x => x.id === +id)
    Object.assign(a, data, data.project ? { project: { id: data.project, name: NAMES[data.project] } } : {})
  }
  return { data }
})
const del = vi.fn(async url => {
  const [kind, id] = url.split('/')
  if (kind === 'workday-logs') logs = logs.filter(l => l.id !== +id)
  else activities = activities.filter(a => a.id !== +id)
  return { data: {} }
})
vi.mock('@/service/index', () => ({ default: () => ({ get, post, put, delete: del }) }))
import HoresCalendari from '@/views/HoresCalendari.vue'

const open = async () => {
  const w = mount(HoresCalendari, {
    props: { mode: 'setmana' },
    global: {
      plugins: [createPinia(), Buefy],
      mocks: { $route: { path: '/hores/setmana', query: { data: '2026-07-20' } } },
      stubs: { 'router-link': { template: '<a><slot /></a>' } }
    }
  })
  await flushPromises()
  await flushPromises()
  vi.spyOn(w.vm.$buefy.snackbar, 'open').mockImplementation(() => {})
  vi.spyOn(w.vm.$buefy.toast, 'open').mockImplementation(() => {})
  return w
}
const lane = w => w.findAll('.hc-event').map(b => b.find('.hc-title').text())
const panel = w => w.findComponent({ name: 'CalendarEventPanel' })

describe('Hores, week view, with «Calendari» on (issues/500)', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('user', JSON.stringify({ id: 5 }))
    localStorage.setItem(EVENTS_KEY, '1')
    clearEventsCache()
    activities = [{ id: 10, date: '2026-07-21', hours: 1, project: { id: 3, name: 'Web' }, uid_ical: 'done' }]
    logs = [
      { id: 1, date: '2026-07-21', hour_in: '08:00:00.000', hour_out: '09:00:00.000', activity: activities[0] },
      { id: 2, date: '2026-07-21', hour_in: '13:00:00.000', hour_out: '14:00:00.000', activity: null }
    ]
    events = [
      { uid: 'done', summary: 'Web feta', start: '2026-07-21T08:00:00', end: '2026-07-21T09:00:00' },
      { uid: 'web', summary: 'Web reunió', start: '2026-07-21T10:00:00', end: '2026-07-21T11:30:00' },
      { uid: 'lunch', summary: 'Dinar de feina', start: '2026-07-21T14:00:00', end: '2026-07-21T15:00:00' },
      { uid: 'trip', summary: 'Viatge', start: '2026-07-22T00:00:00', end: '2026-07-23T00:00:00', allDay: true }
    ]
    get.mockClear(); post.mockClear(); put.mockClear(); del.mockClear()
  })

  it('shows the events without hours in a lane at the right, the whole-day ones over the grid', async () => {
    const w = await open()
    expect(lane(w)).toEqual(['Web reunió', 'Dinar de feina'])
    expect(w.findAll('.hc-chip.is-event').map(c => c.text())).toEqual(['Viatgetot el dia'])
    // the hours take the left 60 %
    const hours = w.findAll('.hc-block').find(b => b.text().includes('Web'))
    expect(hours.attributes('style')).toContain('width: calc(60% - 6px)')
    expect(w.find('.hc-event').attributes('style')).toContain('left: calc(60% + 1px)')
  })

  it('each event in the lane names the project its title points to, as «Importa .ics» does', async () => {
    const w = await open()
    const subs = w.findAll('.hc-event').map(b => b.find('.hc-sub').text())
    expect(subs).toEqual(['10:00 – 11:30 · Web', '14:00 – 15:00'])
  })

  it('off, nothing is read and the hours take the whole day', async () => {
    localStorage.setItem(EVENTS_KEY, '0')
    const w = await open()
    expect(lane(w)).toEqual([])
    expect(get.mock.calls.some(([url]) => url.startsWith('activities/import-calendar'))).toBe(false)
    await w.find('.events-toggle input').setValue(true)
    await flushPromises()
    expect(lane(w)).toEqual(['Web reunió', 'Dinar de feina'])
    expect(localStorage.getItem(EVENTS_KEY)).toBe('1')
  })

  it('a click shows the event with the project its title names; «Afegeix registre» makes its hours now', async () => {
    const w = await open()
    await w.findAll('.hc-event')[0].trigger('click')
    await flushPromises()
    expect(panel(w).text()).toContain('Web reunió')
    expect(panel(w).vm.project.id).toBe(3)
    const add = panel(w).findAll('button').find(b => b.text() === 'Afegeix registre')
    await add.trigger('click')
    await flushPromises()
    const made = activities.find(a => a.uid_ical === 'web')
    expect(made).toMatchObject({ date: '2026-07-21', hours: 1.5, project: { id: 3 } })
    const slot = logs.find(l => l.activity && l.activity.id === made.id)
    expect([slot.hour_in, slot.hour_out]).toEqual(['10:00:00.000', '11:30:00.000'])
    // it leaves the lane, and its slot opens in the hours panel
    expect(lane(w)).toEqual(['Dinar de feina'])
    expect(w.vm.selected.id).toBe(slot.id)
    expect(w.vm.selectedEvent).toBeNull()
  })

  it('two clicks on «Afegeix registre» make the hours once', async () => {
    const w = await open()
    await w.findAll('.hc-event')[0].trigger('click')
    await flushPromises()
    const project = panel(w).vm.project
    const first = w.vm.addEvent(project)
    const second = w.vm.addEvent(project)
    await Promise.all([first, second])
    await flushPromises()
    expect(activities.filter(a => a.uid_ical === 'web')).toHaveLength(1)
  })

  it('without a project «Afegeix registre» is off until one is chosen; then the hours go to it, linked to the event', async () => {
    const w = await open()
    await w.findAll('.hc-event')[1].trigger('click')
    await flushPromises()
    expect(panel(w).vm.project).toBeNull()
    const add = () => panel(w).findAll('button').find(b => b.text() === 'Afegeix registre')
    expect(add().attributes('disabled')).toBeDefined()
    expect(panel(w).text()).toContain('Tria el projecte per afegir el registre')
    await add().trigger('click')
    await flushPromises()
    expect(logs.find(l => l.uid_ical === 'lunch')).toBeUndefined()

    panel(w).vm.project = PROJECTS.find(p => p.id === 4)
    await flushPromises()
    expect(add().attributes('disabled')).toBeUndefined()
    await add().trigger('click')
    await flushPromises()
    const hours = activities.find(a => a.project.id === 4)
    expect(hours).toMatchObject({ uid_ical: 'lunch', hours: 1 })
    const slot = logs.find(l => l.activity && (l.activity.id || l.activity) === hours.id)
    expect([slot.hour_in, slot.hour_out]).toEqual(['14:00:00.000', '15:00:00.000'])
    expect(lane(w)).toEqual(['Web reunió'])
  })

  it('«Edita i afegeix» opens the hours form filled in from the event', async () => {
    const w = await open()
    await w.findAll('.hc-event')[0].trigger('click')
    await flushPromises()
    await panel(w).findAll('button').find(b => b.text() === 'Edita i afegeix').trigger('click')
    await flushPromises()
    expect(w.vm.panelObject).toMatchObject({ date: '2026-07-21', hour_in: '10:00', hour_out: '11:30', project: { id: 3 }, description: 'Web reunió' })
    await w.vm.saveForm({ date: new Date(2026, 6, 21), hours: '1,5', hour_in: '10:00', hour_out: '11:30', project: 3, description: 'Web reunió' })
    await flushPromises()
    expect(activities.find(a => a.uid_ical === 'web')).toMatchObject({ hours: 1.5, project: { id: 3 } })
    expect(lane(w)).toEqual(['Dinar de feina'])
  })

  it('a second click on the event closes it; opening hours closes it too', async () => {
    const w = await open()
    await w.findAll('.hc-event')[0].trigger('click')
    await flushPromises()
    expect(w.vm.selectedEvent.key).toBe('web')
    await w.findAll('.hc-event')[0].trigger('click')
    await flushPromises()
    expect(w.vm.selectedEvent).toBeNull()
    await w.findAll('.hc-event')[0].trigger('click')
    await flushPromises()
    await w.vm.pick(w.vm.allBlocks.find(b => b.id === 1))
    await flushPromises()
    expect(w.vm.selectedEvent).toBeNull()
    expect(w.vm.selected.id).toBe(1)
  })
})
