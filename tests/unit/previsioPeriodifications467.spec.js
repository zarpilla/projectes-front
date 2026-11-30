// Previsió econòmica › «Resum periodificacions» (issues/467, Raiels): only the
// periodified amounts, grouped as «Resum per projectes».
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import Buefy from 'buefy'
import { forecastRows, periodificationFigures } from '@/domain/forecastByProject.js'

vi.mock('@/service/index', () => ({ default: () => ({ get: vi.fn(async () => ({ data: [] })) }) }))
vi.mock('@/service/treasury', () => ({ default: vi.fn(async () => ({ treasury: [] })) }))
vi.mock('@/helpers/addScript', () => ({ loadKendo: vi.fn(), waitForJQuery: () => () => {} }))
import PrevisioTable from '@/components/PrevisioTable.vue'

const per = (incomes, expenses, real_incomes = 0, real_expenses = 0) => ({ incomes, expenses, real_incomes, real_expenses })
const years = { 2026: { forecast_incomes: 9000, forecast_expenses: 4000, forecast_expenses_vat: 0 } }
const projects = [
  { id: 1, name: 'Pla', project_state: { id: 1, name: 'Actiu' }, years, periodification: { 2026: per(-500, 100, 40, 5), 2027: per(500, 0) } },
  { id: 2, name: 'Riu', project_state: { id: 3, name: 'Tancat' }, years, periodification: { 2026: per(200, 0) } },
  { id: 3, name: 'Bosc', project_state: { id: 1, name: 'Actiu' }, years, periodification: {} }
]

describe('periodificationFigures', () => {
  const rows = (mode, y = ['2026']) => forecastRows(projects, y, 'project', periodificationFigures(mode)).map(r => [r.label, r.incomes, r.invoices])
  it('the periodified amounts, not the totals; projects without any are left out', () => {
    expect(rows('prevista')).toEqual([['Riu', 200, 0], ['Pla', -500, -100]])
    expect(rows('real')).toEqual([['Pla', 40, -5]])
    expect(rows('prevista', ['2026', '2027'])).toEqual([['Riu', 200, 0], ['Pla', 0, -100]])
    expect(rows('no')).toEqual([])
  })
})

describe('the tab', () => {
  beforeEach(() => localStorage.clear())

  it('by state, and a note with «No»', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/previsio', component: { template: '<div/>' } },
        { path: '/projecte/:id', name: 'project.edit', component: { template: '<div/>' } }
      ]
    })
    await router.push('/previsio?vista=periodificacions')
    const w = mount(PrevisioTable, { global: { plugins: [createPinia(), Buefy, router], config: { warnHandler: () => {} } } })
    await w.setData({
      pivotData: [{ year: '2026', month: '00', forecast_incomes: 1, forecast_expenses: -1, forecast_amount: 0 }],
      forecastByProject: projects,
      grouping: 'state'
    })
    await flushPromises()
    expect(w.find('.periodifications').text()).toContain('Trieu «Prevista» o «Real»')
    expect(w.find('.periodifications table').exists()).toBe(false)

    await w.setData({ periodificacio: 'prevista' })
    const heads = w.findAll('.periodifications thead th').map(th => th.text())
    expect(heads).toEqual(['Estat', 'Projectes', 'Ingressos periodificats', 'Factures i despeses periodificades'])
    const cells = w.findAll('.periodifications tbody tr').map(tr => tr.findAll('th, td').map(c => c.text()))
    expect(cells.map(c => c[0])).toEqual(['Tancat', 'Actiu'])
    expect(cells[1][2]).toBe('−500,00 €')
    await w.findAll('.group-toggle')[1].trigger('click')
    expect(w.findAll('.periodifications tr.is-child a').map(a => a.text())).toEqual(['Pla'])
  })
})
