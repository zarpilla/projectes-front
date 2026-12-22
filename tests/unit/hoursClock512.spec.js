// issues/512 — «Fitxa l'entrada»: Tipus dedicació, Funció and Tasca are chosen
// with the project, in the clock itself, as the old «Comptador» allowed, not
// only afterwards in the panel.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Buefy from 'buefy'
import { useMainStore } from '@/stores/main.js'

let logs = []
let activity = null
let failActivity = false
const PROJECTS = [
  {
    id: 3, name: 'Web', project_state: { can_assign_activities: true },
    default_dedication_type: { id: 2 },
    global_activity_types: [{ id: 10, name: 'Disseny' }, { id: 11, name: 'Programació' }]
  },
  { id: 5, name: 'Botiga', project_state: { can_assign_activities: true }, global_activity_types: [{ id: 11, name: 'Programació' }] }
]
const TASKS = {
  3: [
    { id: 51, name: 'Maqueta', activity_type: { id: 10 }, task_state: null },
    { id: 52, name: 'API', activity_type: { id: 11 }, task_state: null },
    { id: 53, name: 'Reunions', activity_type: null, task_state: null },
    { id: 54, name: 'Feta', activity_type: null, task_state: { id: 9 } }
  ],
  5: [{ id: 61, name: 'Catàleg', activity_type: null, task_state: null }]
}
const get = vi.fn(async url => {
  if (url.startsWith('projects/basic')) return { data: PROJECTS }
  if (url.startsWith('dedication-types')) return { data: [{ id: 1, name: 'Interna' }, { id: 2, name: 'Facturable' }] }
  if (url.startsWith('task-states')) return { data: [{ id: 8, name: 'Pendents', order: 1 }, { id: 9, name: 'Acabades', order: 2 }] }
  if (url.startsWith('workday-logs')) return { data: logs }
  if (url.startsWith('activities/')) {
    if (failActivity) throw new Error('down')
    return { data: activity }
  }
  if (url.startsWith('tasks')) {
    const project = Number(url.match(/project_eq]=(\d+)/)[1])
    return { data: TASKS[project] || [] }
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

const freeSlot = () => [{ id: 8, date: '2026-12-15', hour_in: '09:00:00.000', hour_out: null, activity: null }]
const slotWithWeb = () => [{ id: 8, date: '2026-12-15', hour_in: '09:00:00.000', hour_out: null, activity: { id: 4, project: { id: 3, name: 'Web' }, description: 'x' } }]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 15, 10, 30))
  logs = []
  activity = null
  failActivity = false
  get.mockClear(); put.mockClear(); post.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('HoursClock: Tipus dedicació, Funció and Tasca (issues/512)', () => {
  it('a project picked in the clock offers its Funció and open tasks, and saves the task with it', async () => {
    logs = freeSlot()
    const w = await mountClock()
    await w.vm.onDropdown(true)
    w.vm.selectProject(PROJECTS[0])
    await flushPromises()
    expect(w.vm.form.dedication_type).toBe(2)
    expect(w.vm.activityTypes.map(a => a.id)).toEqual([10, 11])
    // the finished task is left out
    expect(w.vm.taskOptions.map(t => t.id)).toEqual([51, 52, 53])
    w.vm.form.activity_type = 10
    w.vm.activityTypeChanged()
    // a Funció leaves the tasks of that Funció and those without one
    expect(w.vm.taskOptions.map(t => t.id)).toEqual([51, 53])
    w.vm.form.task = 51
    await w.vm.saveProject()
    expect(post).toHaveBeenCalledWith('activities', expect.objectContaining({
      project: 3, dedication_type: 2, activity_type: 10, task: 51, users_permissions_user: 7
    }))
    expect(put).toHaveBeenCalledWith('workday-logs/8', expect.objectContaining({ hour_out: null, activity: 100 }))
  })

  it('the fields show in the clock once there is a project', async () => {
    logs = freeSlot()
    const w = await mountClock()
    await w.vm.onDropdown(true)
    expect(w.text()).not.toContain('Tasca')
    w.vm.selectProject(PROJECTS[0])
    await flushPromises()
    expect(w.text()).toContain('Tipus dedicació')
    expect(w.text()).toContain('Funció')
    expect(w.text()).toContain('Tasca')
    expect(w.text()).toContain('Maqueta')
    expect(w.text()).not.toContain('Feta')
  })

  it('opening the clock of a slot with hours shows what its activity has, and keeps it on save', async () => {
    logs = slotWithWeb()
    activity = { id: 4, project: { id: 3 }, dedication_type: { id: 1 }, activity_type: { id: 11 }, task: { id: 52 } }
    const w = await mountClock()
    await w.vm.onDropdown(true)
    await flushPromises()
    expect(get).toHaveBeenCalledWith('activities/4')
    expect(w.vm.form).toMatchObject({ project: 3, dedication_type: 1, activity_type: 11, task: 52 })
    expect(w.vm.taskOptions.map(t => t.id)).toEqual([52, 53])
    w.vm.form.description = 'Sprint'
    await w.vm.saveProject()
    expect(put).toHaveBeenCalledWith('activities/4', expect.objectContaining({
      project: 3, description: 'Sprint', dedication_type: 1, activity_type: 11, task: 52
    }))
  })

  it('another project drops the old task and a Funció the new one has not got', async () => {
    logs = slotWithWeb()
    activity = { id: 4, project: { id: 3 }, dedication_type: { id: 1 }, activity_type: { id: 10 }, task: { id: 51 } }
    const w = await mountClock()
    await w.vm.onDropdown(true)
    await flushPromises()
    w.vm.selectProject(PROJECTS[1])
    await flushPromises()
    expect(w.vm.form.task).toBe(null)
    expect(w.vm.form.activity_type).toBe(null)
    expect(w.vm.taskOptions.map(t => t.id)).toEqual([61])
    await w.vm.saveProject()
    expect(put).toHaveBeenCalledWith('activities/4', expect.objectContaining({ project: 5, task: null, activity_type: null }))
  })

  it('if the activity can\'t be read, saving leaves its Tipus, Funció and Tasca as they were', async () => {
    logs = slotWithWeb()
    failActivity = true
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const w = await mountClock()
    await w.vm.onDropdown(true)
    await flushPromises()
    w.vm.form.description = 'Sprint'
    await w.vm.saveProject()
    const call = put.mock.calls.find(c => c[0] === 'activities/4')
    expect(call[1]).toMatchObject({ project: 3, description: 'Sprint' })
    expect(call[1]).not.toHaveProperty('task')
    expect(call[1]).not.toHaveProperty('activity_type')
    expect(call[1]).not.toHaveProperty('dedication_type')
    warn.mockRestore()
  })
})
