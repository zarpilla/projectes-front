// The document tag of a phase line opens the document in a new tab, both in the
// project and in the invoice form; in the project a pencil changes the
// assignment (what a click on the tag did before).
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import Buefy from 'buefy'

const get = vi.fn()
vi.mock('@/service/index', () => ({ default: () => ({ get }) }))

import ProjectPhases from '@/components/ProjectPhases.vue'
import { useMainStore } from '@/stores/main'

const line = (id, docs) => ({ id, concept: `Línia ${id}`, quantity: 1, amount: 10, vat_pct: 21, paid: true, ...docs })
const doc = (id, code) => ({ id, code, total_base: 10, paid: true })

const mountPhases = async mode => {
  const pinia = createPinia()
  setActivePinia(pinia)
  useMainStore().me = { options: { treasury: true } }
  const page = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: page }, { path: '/document/:id/:type', name: 'document.edit', component: page }]
  })
  const wrapper = mount(ProjectPhases, {
    props: {
      form: { id: 1 }, contacts: [], editable: true, mode,
      projectPhases: [{
        id: 1, name: 'Fase', position: 0,
        incomes: [line(1, { invoice: doc(8, '2026-008') }), line(2, { income: doc(9, 'I-9') })],
        expenses: [line(3, { invoice: doc(8, 'R-8') }), line(4, { expense: doc(5, 'D-5') })]
      }]
    },
    global: { plugins: [pinia, Buefy, router], stubs: { ModalBoxInvoicing: true } }
  })
  await flushPromises()
  return wrapper
}

describe('document tag of a phase line', () => {
  beforeEach(() => {
    get.mockReset()
    get.mockImplementation(() => Promise.resolve({ data: [] }))
  })

  it.each(['', 'incomes', 'expenses'])('opens each document in a new tab (mode "%s")', async mode => {
    const links = (await mountPhases(mode)).findAll('a.invoice-tag')
    const hrefs = links.map(l => l.attributes('href'))
    expect(hrefs.length).toBeGreaterThan(0)
    if (mode !== 'expenses') expect(hrefs).toEqual(expect.arrayContaining(['/document/8/emitted-invoices', '/document/9/received-incomes']))
    if (mode !== 'incomes') expect(hrefs).toEqual(expect.arrayContaining(['/document/8/received-invoices', '/document/5/received-expenses']))
    links.forEach(l => expect(l.attributes('target')).toBe('_blank'))
  })

  it('changes the assignment with the pencil, only in the project', async () => {
    const wrapper = await mountPhases('')
    const pencils = wrapper.findAll('button[title="Canvia el document assignat"]')
    expect(pencils).toHaveLength(4)
    await pencils[0].trigger('click')
    expect(wrapper.vm.isModalActive).toBe(true)
    expect(wrapper.vm.invoicingObject.subphase.id).toBe(1)
    expect((await mountPhases('incomes')).findAll('button[title="Canvia el document assignat"]')).toHaveLength(0)
  })
})
