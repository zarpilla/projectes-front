// The «Tasca» picker of the hours modal (issues/481): the finished tasks
// («Acabades», the last state) are not offered any more, unless the hour being
// edited was logged against one.
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useMainStore } from '@/stores/main.js'
import Buefy from 'buefy'

const states = [
  { id: 1, name: 'Pendents', order: 0 },
  { id: 2, name: 'En procés', order: 1 },
  { id: 3, name: 'Acabades', order: 2 }
]
const tasks = [
  { id: 21, name: 'Oberta', task_state: { id: 1 }, activity_type: null },
  { id: 22, name: 'En marxa', task_state: { id: 2 }, activity_type: null },
  { id: 23, name: 'Tancada', task_state: { id: 3 }, activity_type: null }
]
vi.mock('@/service/index', () => ({
  default: () => ({
    get: vi.fn(url => Promise.resolve({
      data: url.startsWith('task-states') ? states : url.startsWith('tasks') ? tasks : []
    }))
  })
}))
import ModalBoxDedication from '@/components/ModalBoxDedication.vue'

const project = {
  id: 3,
  name: 'Projecte',
  project_state: { can_assign_activities: true },
  global_activity_types: [],
  default_dedication_type: null
}

async function taskLabels (props = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useMainStore().userName = 'anna'
  const w = mount(ModalBoxDedication, {
    props: { isActive: false, projects: [project], users: [{ id: 5, username: 'anna' }], ...props },
    global: { plugins: [pinia, Buefy] },
    attachTo: document.body
  })
  await w.setProps({ isActive: true })
  await flushPromises()
  const labels = w.findAll('label.b-radio').map(l => l.text())
  w.unmount()
  return labels
}

const hour = task => ({
  dedicationObject: {
    id: 9, date: '2026-12-01', hours: 2, project, task,
    users_permissions_user: { id: 5, username: 'anna' }
  }
})

describe('ModalBoxDedication «Tasca» picker (issues/481)', () => {
  it('does not offer the finished tasks', async () => {
    const labels = await taskLabels(hour(null))
    expect(labels).toEqual(expect.arrayContaining(['Cap', 'Oberta', 'En marxa']))
    expect(labels).not.toContain('Tancada')
  })
  it('keeps the finished task of the hour being edited', async () => {
    expect(await taskLabels(hour({ id: 23 }))).toContain('Tancada')
  })
})
