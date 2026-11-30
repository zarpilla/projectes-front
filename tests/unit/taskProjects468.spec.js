// Tasques: the Projecte dropdown only offers active projects (issues/468)
import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'
import { taskProjectOptions } from '@/domain/tasks.js'

vi.mock('@/service/index', () => ({ default: () => ({ get: vi.fn(async () => ({ data: [] })) }) }))
import ModalBoxTask from '@/components/ModalBoxTask.vue'

const projects = [
  { id: 1, name: 'Viu', project_state: { id: 1, name: 'Actiu', can_assign_activities: true } },
  { id: 2, name: 'Tancat', project_state: { id: 2, name: 'Tancat', can_assign_activities: false } },
  { id: 3, name: 'Denegat', project_state: { id: 4, name: 'Denegat', can_assign_activities: null } },
  { id: 4, name: 'Orfe', project_state: null }
]
const ids = list => list.map(p => p.id)

describe('taskProjectOptions', () => {
  it('only the projects whose state admits hours', () => {
    expect(ids(taskProjectOptions(projects))).toEqual([1])
  })
  it('and the one the task already has', () => {
    expect(ids(taskProjectOptions(projects, 2))).toEqual([1, 2])
  })
})

describe('the task modal', () => {
  const options = taskObject => {
    const w = mount(ModalBoxTask, { props: { isActive: false, users: [], states: [], projects, taskObject }, global: { plugins: [createPinia(), Buefy] } })
    return ids(w.vm.filteredProject)
  }
  it('a new task: active projects', () => {
    expect(options({ name: '' })).toEqual([1])
  })
  it("an old task keeps its closed project", () => {
    expect(options({ id: 9, name: 'x', project: projects[1] })).toEqual([1, 2])
  })
})
