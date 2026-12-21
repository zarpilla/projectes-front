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

  it('a slot: the same fields, the hours from its times, the project optional', async () => {
    const w = await mountPanel({ dedicationObject: { id: 0, slotId: 7, date: '2026-12-15', hour_in: '08:00', hour_out: '10:30', project: null, users_permissions_user: { id: 5 } } })
    await flushPromises()
    expect(w.find('input[aria-label="Entrada"]').element.value).toBe('08:00')
    expect(w.vm.form.hours).toBe('2,5')
    expect(w.vm.hoursFromTimes).toBe(true)
    expect(w.vm.enabled).toBe(true)
    expect(w.vm.canDelete).toBe(true)
    expect(w.text()).toContain('2 h 30 fitxades sense projecte')
  })
})

// 2026-12-16: one form for hours with and without a time (Entrada and Sortida
// empty when they have none). An entry typed gives them a slot; an entry
// cleared takes the slot out of the workday register.
describe('one form for hours with and without a time (issues/492)', () => {
  const field = (w, label) => w.find(`input[aria-label="${label}"]`)

  it('hours without a time: Data, Hores, Entrada and Sortida, the last two empty', async () => {
    const w = await mountPanel({ dedicationObject: { id: 9, date: '2026-12-15', hours: 1.25, project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5 } } })
    for (const label of ['Hores', 'Entrada', 'Sortida']) expect(field(w, label).exists()).toBe(true)
    expect(w.text()).toContain('Data')
    expect(field(w, 'Entrada').element.value).toBe('')
    expect(field(w, 'Sortida').element.value).toBe('')
    expect(w.vm.form.hours).toBe('1,25')
    expect(w.vm.hoursFromTimes).toBe(false)
    expect(w.vm.entryNote).toBe('')
    expect(w.vm.enabled).toBe(true)
  })

  it('an entry typed: the exit is the entry plus the hours', async () => {
    const w = await mountPanel({ dedicationObject: { id: 9, date: '2026-12-15', hours: 1.25, project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5 } } })
    await field(w, 'Entrada').setValue('09:30')
    expect(w.vm.entryNote).toBe("Sortida a les 10:45: l'entrada més les hores.")
    expect(w.vm.enabled).toBe(true)
  })

  it('an exit too: the hours are theirs and can no longer be typed', async () => {
    const w = await mountPanel({ dedicationObject: { id: 9, date: '2026-12-15', hours: 1.25, project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5 } } })
    await field(w, 'Entrada').setValue('09:30')
    await field(w, 'Sortida').setValue('12:00')
    await flushPromises()
    expect(w.vm.form.hours).toBe('2,5')
    expect(w.find('input[name="hours"]').element.disabled).toBe(true)
    expect(w.vm.entryNote).toBe('Compta 2,5 h a «Web» aquest dia.')
  })

  it('an exit before the entry cannot be saved', async () => {
    const w = await mountPanel({ dedicationObject: { id: 9, date: '2026-12-15', hours: 1, project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5 } } })
    await field(w, 'Entrada').setValue('12:00')
    await field(w, 'Sortida').setValue('10:00')
    expect(w.vm.enabled).toBe(false)
    expect(w.vm.entryNote).toBe("La sortida ha de ser després de l'entrada.")
  })

  it('a slot with a project and its times cleared: «Sense hora», saved with its hours', async () => {
    const w = await mountPanel({ dedicationObject: { id: 9, slotId: 7, date: '2026-12-15', hours: 2, hour_in: '09:00', hour_out: '11:00', project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5 } } })
    await field(w, 'Entrada').setValue('')
    await field(w, 'Sortida').setValue('')
    expect(w.vm.hoursFromTimes).toBe(false)
    expect(w.vm.form.hours).toBe('2')
    expect(w.vm.entryNote).toContain('queden «Sense hora»')
    expect(w.vm.enabled).toBe(true)
  })

  it('clocked time without a project needs its entry', async () => {
    const w = await mountPanel({ dedicationObject: { id: 0, slotId: 7, date: '2026-12-15', hour_in: '08:00', hour_out: '10:30', project: null, users_permissions_user: { id: 5 } } })
    await field(w, 'Entrada').setValue('')
    expect(w.vm.enabled).toBe(false)
    expect(w.vm.entryNote).toBe("Les hores fitxades sense projecte necessiten l'entrada.")
  })

  it('an open slot: no exit, no hours to type', async () => {
    const w = await mountPanel({ dedicationObject: { id: 9, slotId: 7, date: '2026-12-15', hours: 0, hour_in: '09:00', hour_out: '', project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5 } } })
    expect(w.vm.hoursFromTimes).toBe(true)
    expect(w.vm.entryNote).toBe('Sense sortida: la franja és oberta.')
  })

  it('Persona is left out where the person is the view\'s', async () => {
    // no stored permissions: someone who can pick a person
    const users = [{ id: 5, username: 'Anna' }]
    const entry = { id: 9, date: '2026-12-15', hours: 1, project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5, username: 'Anna' } }
    const free = await mountPanel({ users, dedicationObject: entry })
    const fixed = await mountPanel({ users, personFixed: true, dedicationObject: entry })
    expect(free.vm.canPickPerson).toBe(true)
    expect(free.text()).toContain('Persona')
    expect(fixed.text()).not.toContain('Persona')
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

// 2026-12-16: Enter saves from every field; on Projecte and Persona it first
// picks from their list (the autocomplete swallows every Enter)
describe('Enter saves the form (issues/492)', () => {
  const entry = { id: 9, date: '2026-12-15', hours: 1, project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5, username: 'Anna' } }

  it('on Projecte with its list closed: saves', async () => {
    const w = await mountPanel({ dedicationObject: entry })
    w.vm.$refs.projectInput.isActive = false
    await w.findComponent({ ref: 'projectInput' }).find('input').trigger('keydown', { key: 'Enter' })
    expect(w.emitted('submit')).toHaveLength(1)
  })

  it('on Projecte with its list open: only picks', async () => {
    const w = await mountPanel({ dedicationObject: entry })
    w.vm.$refs.projectInput.isActive = true
    w.vm.enterOnPicker('projectInput')
    expect(w.emitted('submit')).toBeUndefined()
  })

  it('nothing is saved while the form is not complete', async () => {
    const w = await mountPanel({ dedicationObject: { ...entry, project: null, hours: null } })
    w.vm.enterOnPicker('projectInput')
    expect(w.vm.enabled).toBeFalsy()
    expect(w.emitted('submit')).toBeUndefined()
  })
})

// 2026-12-16: the views ask before a click drops changes not saved
describe('changes not saved (issues/492)', () => {
  const entry = { id: 9, date: '2026-12-15', hours: 1.5, project: { id: 3, name: 'Web' }, users_permissions_user: { id: 5, username: 'Anna' } }

  it('none right after opening, one after a change, none once it is undone', async () => {
    const w = await mountPanel({ dedicationObject: entry })
    await flushPromises()
    expect(w.vm.isDirty()).toBe(false)
    w.vm.form.description = 'Disseny'
    expect(w.vm.isDirty()).toBe(true)
    w.vm.form.description = null
    expect(w.vm.isDirty()).toBe(false)
  })

  it('the same hours typed another way are no change', async () => {
    const w = await mountPanel({ dedicationObject: entry })
    await flushPromises()
    w.vm.form.hours = '1:30'
    expect(w.vm.isDirty()).toBe(false)
    w.vm.form.hours = '2'
    expect(w.vm.isDirty()).toBe(true)
  })

  it('an entry typed is a change', async () => {
    const w = await mountPanel({ dedicationObject: entry })
    await flushPromises()
    await w.find('input[aria-label="Entrada"]').setValue('09:00')
    expect(w.vm.isDirty()).toBe(true)
  })
})

