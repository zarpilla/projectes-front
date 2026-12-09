// Tasques · Llista (issues/482): the tasks of the same day, sorted by «Data
// límit», are put in the order they will be done in, by dragging them or with the
// arrow keys on their handle, and the order is saved for everyone.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Buefy from 'buefy'
import moment from 'moment'

const states = [{ id: 1, name: 'Pendents', order: 0 }, { id: 2, name: 'Acabades', order: 1 }]
const day = moment().add(2, 'days').format('YYYY-MM-DD')
const later = moment().add(20, 'days').format('YYYY-MM-DD')
const task = (id, name, extra = {}) => ({ id, name, archived: false, due_date: day, task_state: states[0], users_permissions_users: [], ...extra })
const tasks = () => [
  task(21, 'Primera entrada'),
  task(22, 'Segona entrada', { day_order: 1 }),
  task(23, 'Tercera entrada'),
  task(24, 'Un altre dia', { due_date: later })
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
  api.put.mockImplementation(async (url, data) => ({ data }))
})

async function mountList () {
  const w = mount(Tasks, {
    props: { view: 'state', mode: 'list', projects: [], users: [], listFilters: { state: 'open', due: 'all', activityType: null }, groupBy: 'due' },
    global: { plugins: [createPinia(), Buefy], stubs: { ModalBoxTask: true } },
    attachTo: document.body
  })
  await flushPromises()
  return w
}
const rowNames = w => w.findAll('.tl-title').map(a => a.text())
const grips = w => w.findAll('.tl-grip')

describe('Tasques · Llista, order of the day (issues/482)', () => {
  it('shows the saved order first, the unmoved tasks after it by entry', async () => {
    const w = await mountList()
    expect(rowNames(w)).toEqual(['Segona entrada', 'Primera entrada', 'Tercera entrada', 'Un altre dia'])
    // a handle only on the days with more than one task
    expect(grips(w)).toHaveLength(3)
    w.unmount()
  })

  it('moves a task one place down with the keyboard and saves the order of the day', async () => {
    const w = await mountList()
    await grips(w)[0].trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    expect(api.put).toHaveBeenCalledWith('tasks/day-order', { ids: [21, 22, 23] })
    expect(rowNames(w)).toEqual(['Primera entrada', 'Segona entrada', 'Tercera entrada', 'Un altre dia'])
    w.unmount()
  })

  it('drops a task onto another of its day, not onto another day', async () => {
    const w = await mountList()
    const dataTransfer = { setData: vi.fn(), effectAllowed: '' }
    const rows = () => w.findAll('tbody tr').filter(r => r.find('.tl-title').exists())
    await grips(w)[2].trigger('dragstart', { dataTransfer })
    await rows()[3].trigger('drop')
    expect(api.put).not.toHaveBeenCalled()
    await grips(w)[2].trigger('dragstart', { dataTransfer })
    await rows()[0].trigger('drop')
    await flushPromises()
    expect(api.put).toHaveBeenCalledWith('tasks/day-order', { ids: [23, 22, 21] })
    expect(rowNames(w)).toEqual(['Tercera entrada', 'Segona entrada', 'Primera entrada', 'Un altre dia'])
    w.unmount()
  })

  it('has no handles when sorted by another column', async () => {
    const w = await mountList()
    const nameHeader = w.findAll('.tl-sort').find(b => b.text().startsWith('Tasca'))
    await nameHeader.trigger('click')
    expect(grips(w)).toHaveLength(0)
    w.unmount()
  })
})
