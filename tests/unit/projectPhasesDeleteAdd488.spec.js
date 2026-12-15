// Deleting a line and then adding a new one while editing a project: the new
// line did not show until the project was saved. Deleting replaced the lines
// array, and b-table (which only watches `data` shallowly) then kept a copy of
// it and missed the lines pushed afterwards (issues/488, resilience).
// Also: on page 2 of a paginated table the row index restarts at 0, so the
// trash button removed a line of page 1 from the screen.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Buefy from 'buefy'

const get = vi.fn()
vi.mock('@/service/index', () => ({ default: () => ({ get }) }))

import ProjectPhases from '@/components/ProjectPhases.vue'
import { useMainStore } from '@/stores/main'

const line = i => ({ id: i, concept: `Línia ${i}`, quantity: 1, amount: 10, vat_pct: 21 })
const phase = n => ({
  id: 1, name: 'Fase', position: 0,
  incomes: Array.from({ length: n }, (_, i) => line(100 + i)),
  expenses: Array.from({ length: n }, (_, i) => line(200 + i))
})

const mountPhases = async p => {
  const pinia = createPinia()
  setActivePinia(pinia)
  useMainStore().me = { options: {} }
  const wrapper = mount(ProjectPhases, {
    props: { form: { id: 1 }, contacts: [], editable: true, mode: 'simple', projectPhases: [p] },
    global: { plugins: [pinia, Buefy] }
  })
  await flushPromises()
  return wrapper
}

const TABLE = { incomes: 0, expenses: 1 }
const rows = (wrapper, kind) =>
  wrapper.findAll('table')[TABLE[kind]].findAll('tbody tr').filter(tr => !tr.classes('is-empty'))
const click = async (row, title) => {
  await row.find(`button[title="${title}"]`).trigger('click')
  await flushPromises()
}

describe('ProjectPhases delete then add a line (issues/488)', () => {
  beforeEach(() => {
    get.mockReset()
    get.mockImplementation(() => Promise.resolve({ data: [] }))
  })

  for (const kind of ['incomes', 'expenses']) {
    it(`${kind}: the new line shows right after deleting one`, async () => {
      const wrapper = await mountPhases(phase(3))
      await click(rows(wrapper, kind)[1], 'Esborra la línia')
      expect(rows(wrapper, kind)).toHaveLength(2)
      await click(rows(wrapper, kind)[1], 'Afegeix una línia')
      expect(rows(wrapper, kind)).toHaveLength(3)
      await click(rows(wrapper, kind)[2], 'Afegeix una línia')
      expect(rows(wrapper, kind)).toHaveLength(4)
      // same lines on screen and in the data that is saved, no duplicates
      const p = wrapper.vm.phases[0]
      expect(p[kind].map(l => l.id)).toEqual([kind === 'incomes' ? 100 : 200, kind === 'incomes' ? 102 : 202, undefined, undefined])
      expect(wrapper.vm[kind === 'incomes' ? 'deletedIncomes' : 'deletedExpenses']).toEqual([kind === 'incomes' ? 101 : 201])
    })

    it(`${kind}: deleting the only line, then adding one`, async () => {
      const wrapper = await mountPhases(phase(1))
      await click(rows(wrapper, kind)[0], 'Esborra la línia')
      expect(wrapper.vm.phases[0][kind]).toHaveLength(0)
      await wrapper.findAll('.add-subphase button').at(-1).trigger('click')
      await flushPromises()
      expect(rows(wrapper, kind)).toHaveLength(1)
    })

    it(`${kind}: on page 2 the trash button deletes that line`, async () => {
      const wrapper = await mountPhases(phase(12))
      const p = wrapper.vm.phases[0]
      wrapper.vm.setLinePage(p, kind, 2)
      await flushPromises()
      const base = kind === 'incomes' ? 100 : 200
      await click(rows(wrapper, kind)[0], 'Esborra la línia')
      expect(p[kind].map(l => l.id)).not.toContain(base + 10)
      expect(p[kind].map(l => l.id)).toContain(base)
      expect(p[kind]).toHaveLength(11)
      await click(rows(wrapper, kind)[0], 'Afegeix una línia')
      expect(p[kind]).toHaveLength(12)
      expect(rows(wrapper, kind)).toHaveLength(2)
    })
  }
})
