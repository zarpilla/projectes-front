// issues/492 — «Fitxa l'entrada» / «Fitxa la sortida» on the four views of
// Hores: the open slot of the register is the counter; a project chosen for it
// gets its time as hours on clocking out. A slot forgotten open yesterday still
// shows, and closes at 23:59 of its own day.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Buefy from 'buefy'
import { useMainStore } from '@/stores/main.js'
import { HOURS_CLOCK_EVENT } from '@/domain/hoursCalendar.js'

let logs = []
let failLogs = 0
const PROJECTS = [
  { id: 3, name: 'Web', project_state: { can_assign_activities: true }, default_dedication_type: { id: 2 } },
  { id: 4, name: 'Tancat', project_state: { can_assign_activities: false } },
  { id: 6, name: 'Mare', project_state: { can_assign_activities: true }, is_mother: true }
]
const get = vi.fn(async url => {
  if (url.startsWith('projects/basic')) return { data: PROJECTS }
  if (url.startsWith('workday-logs')) {
    if (failLogs > 0) { failLogs--; throw new Error('down') }
    return { data: logs }
  }
  return { data: [] }
})
const put = vi.fn(async (url, data) => ({ data }))
const post = vi.fn(async () => ({ data: { id: 100 } }))
vi.mock('@/service/index', () => ({ default: () => ({ get, put, post, delete: vi.fn() }) }))
import HoursClock from '@/components/HoursClock.vue'

const mountClock = async () => {
  const pinia = createPinia()
  setActivePinia(pinia)
  useMainStore().user = { id: 7 }
  const w = mount(HoursClock, { global: { plugins: [pinia, Buefy] } })
  await flushPromises()
  vi.spyOn(w.vm.$buefy.snackbar, 'open').mockImplementation(() => {})
  vi.spyOn(w.vm.$buefy.toast, 'open').mockImplementation(() => {})
  return w
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 15, 10, 30))
  logs = []
  failLogs = 0
  get.mockClear(); put.mockClear(); post.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('HoursClock (issues/492)', () => {
  it('with nothing open: «Fitxa l\'entrada» opens a slot today at the time now', async () => {
    const w = await mountClock()
    expect(w.text()).toContain("Fitxa l'entrada")
    expect(get.mock.calls.some(c => c[0].includes('date_gte]=2026-12-14&[date_lte]=2026-12-15'))).toBe(true)
    await w.vm.clockIn()
    expect(post).toHaveBeenCalledWith('workday-logs', expect.objectContaining({ date: '2026-12-15', hour_in: '10:30:00.000', hour_out: null, users_permissions_user: 7 }))
    expect(w.vm.$buefy.snackbar.open).toHaveBeenCalledWith(expect.objectContaining({ message: 'Entrada fitxada a les 10:30' }))
  })

  it('with a slot open today: «Fitxa la sortida» closes it and its project gets the hours', async () => {
    logs = [{ id: 8, date: '2026-12-15', hour_in: '09:00:00.000', hour_out: null, activity: { id: 4, project: { id: 3, name: 'Web' }, description: 'x' } }]
    const w = await mountClock()
    expect(w.text()).toContain('Fitxa la sortida')
    expect(w.text()).toContain('Web')
    expect(w.vm.elapsed).toBe('1 h 30')
    await w.vm.clockOut()
    expect(put).toHaveBeenCalledWith('activities/4', expect.objectContaining({ hours: 1.5, project: 3, date: '2026-12-15' }))
    expect(put).toHaveBeenCalledWith('workday-logs/8', expect.objectContaining({ hour_out: '10:30:00.000', activity: 4 }))
    expect(w.vm.$buefy.snackbar.open).toHaveBeenCalledWith(expect.objectContaining({ message: 'Sortida fitxada: 1 h 30 a «Web»' }))
  })

  it('a slot with no project closes with no activity', async () => {
    logs = [{ id: 8, date: '2026-12-15', hour_in: '09:00:00.000', hour_out: null, activity: null }]
    const w = await mountClock()
    expect(w.text()).toContain('Sense projecte')
    await w.vm.clockOut()
    expect(post).not.toHaveBeenCalled()
    expect(put).toHaveBeenCalledTimes(1)
    expect(put).toHaveBeenCalledWith('workday-logs/8', expect.objectContaining({ hour_out: '10:30:00.000', activity: null }))
    expect(w.vm.$buefy.snackbar.open).toHaveBeenCalledWith(expect.objectContaining({ message: 'Sortida fitxada' }))
  })

  it('a slot left open yesterday shows as «ahir» and closes at 23:59 of that day', async () => {
    logs = [{ id: 8, date: '2026-12-14', hour_in: '17:00:00.000', hour_out: null, activity: { id: 4, project: { id: 3 } } }]
    const w = await mountClock()
    expect(w.vm.earlier).toBe(true)
    expect(w.find('.hc-running').classes()).toContain('is-earlier')
    expect(w.text()).toContain('ahir 17:00')
    await w.vm.clockOut()
    expect(put).toHaveBeenCalledWith('workday-logs/8', expect.objectContaining({ date: '2026-12-14', hour_out: '23:59:00.000' }))
    expect(put).toHaveBeenCalledWith('activities/4', expect.objectContaining({ date: '2026-12-14' }))
    expect(w.vm.$buefy.snackbar.open).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('Sortida del 14/12 fitxada a les 23:59') }))
  })

  it('choosing a project creates its activity with the project\'s Tipus dedicació', async () => {
    logs = [{ id: 8, date: '2026-12-15', hour_in: '09:00:00.000', hour_out: null, activity: null }]
    const w = await mountClock()
    w.vm.form = { project: 3, projectSearch: 'Web', description: 'Fitxes' }
    await w.vm.saveProject()
    expect(post).toHaveBeenCalledWith('activities', expect.objectContaining({ project: 3, description: 'Fitxes', dedication_type: 2, users_permissions_user: 7 }))
    expect(put).toHaveBeenCalledWith('workday-logs/8', expect.objectContaining({ hour_out: null, activity: 100 }))
  })

  it('offers only projects open to hours, plus the slot\'s own', async () => {
    logs = [{ id: 8, date: '2026-12-15', hour_in: '09:00:00.000', hour_out: null, activity: null }]
    const w = await mountClock()
    w.vm.form = { project: null, projectSearch: '', description: '' }
    expect(w.vm.filteredProjects.map(p => p.id)).toEqual([3])
    w.vm.form = { project: 4, projectSearch: '', description: '' }
    expect(w.vm.filteredProjects.map(p => p.id)).toEqual([3, 4])
  })

  it('reloads on a change made elsewhere, not on its own', async () => {
    const w = await mountClock()
    get.mockClear()
    window.dispatchEvent(new CustomEvent(HOURS_CLOCK_EVENT, { detail: { source: w.vm } }))
    await flushPromises()
    expect(get).not.toHaveBeenCalled()
    window.dispatchEvent(new CustomEvent(HOURS_CLOCK_EVENT, { detail: { source: 'registre' } }))
    await flushPromises()
    expect(get).toHaveBeenCalledWith(expect.stringContaining('workday-logs'))
    w.unmount()
  })

  it('tells the person when the API refuses, and stays usable', async () => {
    const w = await mountClock()
    post.mockRejectedValueOnce({ response: { data: { error: { message: 'Hora invàlida' } } } })
    await w.vm.clockIn()
    expect(w.vm.$buefy.toast.open).toHaveBeenCalledWith(expect.objectContaining({ message: "No s'ha pogut fitxar: Hora invàlida", type: 'is-danger' }))
    expect(w.vm.$buefy.snackbar.open).not.toHaveBeenCalled()
    expect(w.vm.busy).toBe(false)
  })
})

describe('the clock when the register can\'t be read (issues/492)', () => {
  it('no button while it is unknown, and it shows once a later read works', async () => {
    failLogs = 1
    logs = [{ id: 9, date: '2026-12-15', hour_in: '08:00:00.000', hour_out: null, activity: null }]
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const w = await mountClock()
    expect(w.find('.hours-clock').exists()).toBe(false)
    expect(warn).toHaveBeenCalled()
    w.vm.onTick()
    await flushPromises()
    expect(w.find('.hours-clock').exists()).toBe(true)
    expect(w.find('.hours-clock').classes()).toContain('is-running')
    warn.mockRestore()
    w.unmount()
  })
})
