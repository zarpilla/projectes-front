// issues/492 — the four views of Hores share one header: the title «Hores»
// (the switch names the view), no per-view subtitle; «Últimes modificades»
// is gone from Mes.
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'
vi.mock('@/service/index', () => ({ default: () => ({ get: vi.fn(async () => ({ data: [] })) }) }))
import Dedicacio from '@/views/Dedicacio.vue'
import Jornada from '@/views/Jornada.vue'
import HoresCalendari from '@/views/HoresCalendari.vue'
import DedicationInput from '@/components/DedicationInput.vue'

describe('the header of Hores (issues/492)', () => {
  it('is «Hores» on Mes and Registre, as on Setmana / Dia', () => {
    expect(Dedicacio.computed.titleStack.call({})).toEqual(['Projectes', 'Hores'])
    expect(Jornada.computed.titleStack.call({})).toEqual(['Projectes', 'Hores'])
  })

  it('has no subtitle of its own on any view', () => {
    expect(Jornada.computed.subtitle).toBeUndefined()
    expect(HoresCalendari.computed.subtitle).toBeUndefined()
  })

  it('Mes has no «Últimes modificades» filter', () => {
    expect(DedicationInput.props.last).toBeUndefined()
    expect(Dedicacio.data.call({}).filters).not.toHaveProperty('lastUpdated')
  })
})

describe('«Afegeix hores» on Mes (issues/492)', () => {
  it('sits in the filter row, as on Setmana and Dia, and opens the form', async () => {
    const showModal = vi.fn()
    localStorage.setItem('user', JSON.stringify({ id: 5 }))
    const w = mount(Dedicacio, {
      global: {
        plugins: [createPinia(), Buefy],
        mocks: { $route: { path: '/dedicacio', query: {} }, $router: { replace: vi.fn() } },
        stubs: { 'router-link': true, 'dedication-input': { template: '<div class="input-stub" />', methods: { showModal } } }
      }
    })
    await flushPromises()
    const button = w.find('form.filter-bar').findAll('button').find(b => b.text().includes('Afegeix hores'))
    expect(button.exists()).toBe(true)
    await button.trigger('click')
    expect(showModal).toHaveBeenCalledWith(null)
  })
})

describe('leaving Mes with changes not saved in the panel (issues/492)', () => {
  it('asks the calendar, which asks the person; nothing open, it just leaves', async () => {
    const leavePanel = vi.fn(async () => false)
    expect(await Dedicacio.beforeRouteLeave.call({ $refs: { input: { leavePanel } } })).toBe(false)
    expect(leavePanel).toHaveBeenCalled()
    leavePanel.mockResolvedValueOnce(true)
    expect(await Dedicacio.beforeRouteLeave.call({ $refs: { input: { leavePanel } } })).toBe(true)
    expect(await Dedicacio.beforeRouteLeave.call({ $refs: {} })).toBe(true)
  })
})
