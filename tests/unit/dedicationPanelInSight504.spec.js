// issues/504 — the hours panel of Mes / Setmana / Dia opens by its day, often
// half under the window: with the tasks of a project at its end, they were out
// of sight and «couldn't be clicked». Now the panel is never taller than the
// window (its fields scroll inside, the buttons stay) and, opened or grown with
// the dedication types and the tasks, it is brought into sight.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const get = vi.fn(async (url) => {
  if (url.startsWith('dedication-types')) return { data: [{ id: 1, name: 'H1 facturable' }] }
  if (url.startsWith('tasks')) return { data: [{ id: 21, name: 'Disseny' }, { id: 22, name: 'Difusió' }] }
  return { data: [] }
})
vi.mock('@/service/index', () => ({ default: () => ({ get, post: vi.fn(), put: vi.fn(), delete: vi.fn() }) }))
import ModalBoxDedication from '@/components/ModalBoxDedication.vue'

const PROJECTS = [{ id: 3, name: 'Web', project_state: { can_assign_activities: true }, global_activity_types: [] }]
const entry = { id: 0, date: '2026-12-02', hours: 1, project: null, users_permissions_user: { id: 5 } }

let scroll
beforeEach(() => {
  scroll = vi.fn()
  Element.prototype.scrollIntoView = scroll
})
afterEach(() => { delete Element.prototype.scrollIntoView })

const mountForm = async (panel) => {
  const w = mount(ModalBoxDedication, {
    props: { panel, projects: PROJECTS, users: [], dedicationObject: entry },
    global: { plugins: [createPinia(), Buefy], stubs: { 'b-modal': { template: '<div><slot /></div>' } } }
  })
  await w.setProps({ isActive: true })
  await flushPromises()
  return w
}

describe('the hours panel stays in sight (issues/504)', () => {
  it('opened, the whole panel is brought into the window', async () => {
    const w = await mountForm(true)
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
    expect(scroll.mock.contexts.some(el => el.matches && el.matches('[role=region]') && el.querySelector('.dedication-panel'))).toBe(true)
  })

  it('a project picked: once its tasks are in, brought into sight again', async () => {
    const w = await mountForm(true)
    scroll.mockClear()
    w.vm.form.project = 3
    w.vm.projectNameSearch = 'Web'
    await w.vm.projectChanged()
    await flushPromises()
    expect(w.vm.hasTasks).toBe(true)
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
  })

  it('the dialog (narrow screens) does not move the page: it scrolls inside', async () => {
    await mountForm(false)
    expect(scroll).not.toHaveBeenCalled()
  })

  it('the panel is never taller than the window and its fields scroll inside', () => {
    const css = readFileSync(resolve(__dirname, '../../src/components/ModalBoxDedication.vue'), 'utf8')
    expect(css).toMatch(/\.dedication-panel \{\s*max-height: calc\(100vh - 2rem\);/)
    expect(css).toMatch(/\.dedication-panel > form > \.modal-card-body \{[^}]*overflow-y: auto;/)
  })
})
