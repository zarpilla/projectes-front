// Previsió econòmica › «Resum periodificacions» (issues/467, Raiels): only the
// periodified amounts, grouped as «Resum per projectes».
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import Buefy from 'buefy'
import { carryByYear, forecastChildRows, forecastRows, periodificationFigures } from '@/domain/forecastByProject.js'

vi.mock('@/service/index', () => ({ default: () => ({ get: vi.fn(async () => ({ data: [] })) }) }))
vi.mock('@/service/treasury', () => ({ default: vi.fn(async () => ({ treasury: [] })) }))
vi.mock('@/helpers/addScript', () => ({ loadKendo: vi.fn(), waitForJQuery: () => () => {} }))
import PrevisioTable from '@/components/PrevisioTable.vue'

const per = (incomes, expenses, real_incomes = 0, real_expenses = 0) => ({ incomes, expenses, real_incomes, real_expenses })
const years = { 2026: { forecast_incomes: 9000, forecast_expenses: 4000, forecast_expenses_vat: 0 } }
const projects = [
  { id: 1, name: 'Pla', project_state: { id: 1, name: 'Actiu' }, years, periodification: { 2026: per(-500, 0), 2027: per(500, 0) } },
  { id: 2, name: 'Riu', project_state: { id: 3, name: 'Tancat' }, years, periodification: { 2025: per(-200, 0), 2026: per(200, 0) } },
  { id: 3, name: 'Bosc', project_state: { id: 1, name: 'Actiu' }, years, periodification: {} }
]

const kinds = (fromPrevious = 0, toNext = 0, otherAdded = 0, otherTaken = 0) => ({ fromPrevious, toNext, otherAdded, otherTaken })
const only = r => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== 0))
const carry = amounts => carryByYear(Object.fromEntries(Object.entries(amounts).map(([y, v]) => [y, { incomes: v }])), 'incomes')

describe('carryByYear', () => {
  it('what is left to the next year, and what comes from the previous one', () => {
    expect(carry({ 2026: -500, 2027: 500 })).toEqual({ 2026: kinds(0, 500), 2027: kinds(500) })
    expect(carry({ 2025: -500, 2026: 200, 2027: 300 })).toEqual({ 2025: kinds(0, 500), 2026: kinds(200), 2027: kinds(300) })
    expect(carry({ 2025: -500, 2026: -100, 2027: 600 })).toEqual({ 2025: kinds(0, 500), 2026: kinds(0, 100), 2027: kinds(600) })
  })
  it('an amount advanced from a later year is not from the previous one', () => {
    expect(carry({ 2026: 500, 2027: -500 })).toEqual({ 2026: kinds(0, 0, 500), 2027: kinds(0, 0, 0, 500) })
    expect(carry({ 2026: 500, 2027: -800, 2028: 300 })).toEqual({ 2026: kinds(0, 0, 500), 2027: kinds(0, 300, 0, 500), 2028: kinds(300) })
    expect(carry({ 2026: -500, 2027: 700, 2028: -200 })).toEqual({ 2026: kinds(0, 500), 2027: kinds(500, 0, 200), 2028: kinds(0, 0, 0, 200) })
  })
  it('undated amounts are not a year, and cents do not drift', () => {
    expect(carry({ 9999: -500, 2027: 500 })).toEqual({ 2027: kinds(0, 0, 500) })
    expect(carry({ 2025: -0.1, 2026: -0.2, 2027: 0.3 })[2027]).toEqual(kinds(0.3))
    expect(carry({})).toEqual({})
    expect(carryByYear(undefined, 'incomes')).toEqual({})
  })
})

describe('periodificationFigures', () => {
  const ps = [
    { id: 1, name: 'Pla', project_state: { id: 1, name: 'Actiu' }, project_scope: { id: 7, name: 'Social' }, periodification: { 2026: per(-500, -100, -40), 2027: per(500, 100, 40) } },
    { id: 2, name: 'Riu', project_state: { id: 1, name: 'Actiu' }, project_scope: { id: 7, name: 'Social' }, periodification: { 2025: per(-200, 0), 2026: per(200, 0) } },
    { id: 3, name: 'Bosc', project_state: { id: 1, name: 'Actiu' }, periodification: {} }
  ]
  const rows = (mode, y, grouping = 'project') => forecastRows(ps, y, grouping, periodificationFigures(mode))
  it('each project, positive; the ones without any are left out', () => {
    expect(rows('prevista', ['2026']).map(only)).toEqual([
      { key: 'p1', label: 'Pla', projectId: 1, projects: 1, incomes_toNext: 500, invoices_toNext: 100 },
      { key: 'p2', label: 'Riu', projectId: 2, projects: 1, incomes_fromPrevious: 200 }
    ])
    expect(rows('real', ['2026']).map(only)).toEqual([{ key: 'p1', label: 'Pla', projectId: 1, projects: 1, incomes_toNext: 40 }])
    expect(rows('no', ['2026'])).toEqual([])
  })
  it('grouped, what comes in and what goes out do not cancel each other', () => {
    const both = { incomes_fromPrevious: 200, incomes_toNext: 500, invoices_toNext: 100 }
    for (const g of ['state', 'scope']) expect(only(rows('prevista', ['2026'], g)[0])).toMatchObject(both)
    expect(forecastChildRows(ps, ['2026'], 'scope', 'scope7', periodificationFigures('prevista')).map(only)[0]).toMatchObject(both)
  })
  it('in all the years, a project whose adjustments add up to 0 stays', () => {
    expect(rows('prevista', ['2025', '2026', '2027']).map(r => [r.label, r.incomes_fromPrevious, r.incomes_toNext])).toEqual([['Pla', 500, 500], ['Riu', 200, 200]])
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
    const base = ['Estat', 'Projectes', "Ingressos que vénen de l'exercici anterior", "Ingressos que se'n van a l'exercici següent",
      "Factures i despeses que vénen de l'exercici anterior", "Factures i despeses que se'n van a l'exercici següent"]
    expect(heads).toEqual(base)
    const cells = w.findAll('.periodifications tbody tr').map(tr => tr.findAll('th, td').map(c => c.text()))
    expect(cells.map(c => [c[0], c[2], c[3]])).toEqual([['Actiu', '0,00 €', '500,00 €'], ['Tancat', '200,00 €', '0,00 €']])
    await w.findAll('.group-toggle')[0].trigger('click')
    expect(w.findAll('.periodifications tr.is-child a').map(a => a.text())).toEqual(['Pla'])

    // amounts advanced from a later year have their own column, only then
    await w.setData({ forecastByProject: [{ ...projects[0], periodification: { 2026: per(500, 0), 2027: per(-500, 0) } }] })
    expect(w.findAll('.periodifications thead th').map(th => th.text())).toEqual([...base.slice(0, 4), 'Ingressos afegits, altres', ...base.slice(4)])
  })
})
