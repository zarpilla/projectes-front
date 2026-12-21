// issues/509: the project's Tasques tab offers the Llista and Calendari views of
// /tasques. Inside a project the list leaves out the project name under each task.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Buefy from 'buefy'
import moment from 'moment'

const states = [{ id: 1, name: 'Pendents', order: 0 }, { id: 3, name: 'Acabades', order: 1 }]
const project = { id: 7, name: 'Projecte Riu', global_activity_types: [] }
const day = n => moment().add(n, 'days').format('YYYY-MM-DD')
const tasks = () => [
  { id: 11, name: 'Publicar la difusió', archived: false, due_date: day(2), task_state: states[0], project, users_permissions_users: [] },
  { id: 12, name: 'Tancar la justificació', archived: false, due_date: day(4), task_state: states[1], project, users_permissions_users: [] }
]

const api = { get: vi.fn(), put: vi.fn(), post: vi.fn() }
vi.mock('@/service/index', () => ({ default: () => api }))
import Tasks from '@/components/Tasks.vue'

beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  localStorage.setItem('user', JSON.stringify({ id: 5 }))
  api.get.mockImplementation(async url => {
    if (url.startsWith('task-states')) return { data: states }
    if (url.startsWith('tasks')) return { data: tasks() }
    return { data: [] }
  })
})

async function mountTasks (props) {
  const w = mount(Tasks, {
    props: { view: 'state', projects: [project], users: [], listFilters: { state: 'open' }, ...props },
    global: { plugins: [createPinia(), Buefy], stubs: { ModalBoxTask: true, TaskTemplates: true } }
  })
  await flushPromises()
  return w
}

describe('project Tasques tab views (issues/509)', () => {
  it('Llista inside a project: only the project tasks query, no project name per task', async () => {
    const w = await mountTasks({ mode: 'list', project: 7, projectInfo: project })
    expect(api.get.mock.calls.some(([url]) => url.startsWith('tasks') && url.includes('7'))).toBe(true)
    expect(w.text()).toContain('Publicar la difusió')
    // «Obertes»: the finished one is left out
    expect(w.text()).not.toContain('Tancar la justificació')
    expect(w.find('.tl-sub').text()).not.toContain('Projecte Riu')
  })

  it('Llista in /tasques keeps the project name', async () => {
    const w = await mountTasks({ mode: 'list' })
    expect(w.find('.tl-sub').text()).toContain('Projecte Riu')
  })

  it('Calendari inside a project shows the project tasks', async () => {
    const w = await mountTasks({ mode: 'calendar', project: 7, projectInfo: project, listFilters: { state: 'all' } })
    expect(w.findComponent({ name: 'TasksCalendar' }).exists()).toBe(true)
    expect(w.findComponent({ name: 'TasksCalendar' }).props('tasks').map(t => t.id)).toEqual([11, 12])
  })
})
