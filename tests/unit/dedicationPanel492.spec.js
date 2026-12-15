// issues/492 — the entry form of Mes is also a side panel, the one the week /
// day grid uses (with Entrada / Sortida): the same fields on every view,
// Tipus dedicació included. The project of saved hours can be changed (it was
// locked since 2021; the backend refreshes both projects' totals).
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'

const get = vi.fn(async (url) => {
  if (url.startsWith('dedication-types')) return { data: [{ id: 1, name: 'H1 facturable' }, { id: 2, name: 'H2 gestió' }] }
  return { data: [] }
})
vi.mock('@/service/index', () => ({ default: () => ({ get, post: vi.fn(), put: vi.fn(), delete: vi.fn() }) }))
import ModalBoxDedication from '@/components/ModalBoxDedication.vue'

const PROJECTS = [
  { id: 3, name: 'Web', project_state: { can_assign_activities: true }, global_activity_types: [] },
  { id: 4, name: 'Fira', project_state: { can_assign_activities: true }, global_activity_types: [] },
  { id: 5, name: 'Tancat', project_state: { can_assign_activities: false }, global_activity_types: [] }
]

const mountPanel = async (props) => {
  const w = mount(ModalBoxDedication, {
    props: { panel: true, projects: PROJECTS, users: [], ...props },
    global: { plugins: [createPinia(), Buefy] }
  })
  await w.setProps({ isActive: true })
  await flushPromises()
  return w
}

describe('the entry panel (issues/492)', () => {
  it('is a panel, not a dialog, with Tipus dedicació', async () => {
    const w = await mountPanel({ dedicationObject: { id: 9, date: '2026-12-15', hours: 3, project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5, username: 'Anna' }, dedication_type: { id: 2 } } })
    expect(w.find('.dedication-panel').exists()).toBe(true)
    expect(w.find('.modal-card').exists()).toBe(false)
    expect(w.text()).toContain('Tipus dedicació')
    expect(w.vm.form.dedication_type).toBe(2)
  })

  it('lets the project of saved hours change, among open projects and its own', async () => {
    const w = await mountPanel({ dedicationObject: { id: 9, date: '2026-12-15', hours: 3, project: { id: 5, name: 'Tancat' }, users_permissions_user: { id: 5, username: 'Anna' } } })
    const auto = w.findComponent({ ref: 'projectInput' })
    expect(auto.props('disabled')).toBeFalsy()
    w.vm.projectNameSearch = ''
    expect(w.vm.filteredProjects.map(p => p.id)).toEqual([3, 4, 5])
    await w.setProps({ dedicationObject: { id: 10, date: '2026-12-15', hours: 1, project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5 } } })
    w.vm.projectNameSearch = ''
    expect(w.vm.filteredProjects.map(p => p.id)).toEqual([3, 4])
  })

  it('a slot: Entrada / Sortida instead of Data and Hores, the project optional', async () => {
    const w = await mountPanel({ slotTimes: true, dedicationObject: { id: 0, slotId: 7, date: '2026-12-15', hour_in: '08:00', hour_out: '10:30', project: null, users_permissions_user: { id: 5 } } })
    expect(w.find('input[aria-label="Entrada"]').element.value).toBe('08:00')
    expect(w.text()).not.toContain('Hores')
    expect(w.vm.enabled).toBe(true)
    expect(w.vm.canDelete).toBe(true)
    expect(w.text()).toContain('2 h 30 fitxades sense projecte')
  })
})

describe('another project picked for saved hours (issues/492)', () => {
  const projects = [
    { id: 3, name: 'Web', project_state: { can_assign_activities: true }, global_activity_types: [{ id: 21, name: 'Disseny' }] },
    { id: 4, name: 'Fira', project_state: { can_assign_activities: true }, global_activity_types: [{ id: 21, name: 'Disseny' }] },
    { id: 8, name: 'Altres', project_state: { can_assign_activities: true }, global_activity_types: [] }
  ]
  const saved = { id: 9, date: '2026-12-15', hours: 3, project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5 }, task: { id: 11 }, activity_type: { id: 21 } }

  it('opening the entry keeps its task and Funció', async () => {
    const w = await mountPanel({ projects, dedicationObject: saved })
    expect(w.vm.form.task).toBe(11)
    expect(w.vm.form.activity_type).toBe(21)
  })

  it('drops the task (of the old project) and keeps a Funció the new one has', async () => {
    const w = await mountPanel({ projects, dedicationObject: saved })
    w.vm.selectProject(projects[1])
    expect(w.vm.form.project).toBe(4)
    expect(w.vm.form.task).toBeNull()
    expect(w.vm.form.activity_type).toBe(21)
  })

  it('drops a Funció the new project does not have', async () => {
    const w = await mountPanel({ projects, dedicationObject: saved })
    w.vm.selectProject(projects[2])
    expect(w.vm.form.task).toBeNull()
    expect(w.vm.form.activity_type).toBeNull()
  })

  it('the same project picked again changes nothing', async () => {
    const w = await mountPanel({ projects, dedicationObject: saved })
    w.vm.selectProject(projects[0])
    expect(w.vm.form.task).toBe(11)
    expect(w.vm.form.activity_type).toBe(21)
  })
})
