// Informes › Informe econòmic (issues/465)
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import Buefy from 'buefy'
import moment from 'moment'
import { chartRows, filterProjects, reportFigures, reportProjects, reportTotal, reportYears } from '@/domain/economicReport.js'
import { forecastRows } from '@/domain/forecastByProject.js'

const Y = String(moment().year())
const ref = (id, name) => ({ id, name })
const projects = [
  { id: 1, name: 'Caixa', project_state: ref(1, 'Actiu'), project_type: null, project_scope: null, project_likelihood: ref(7, 'Alta') },
  { id: 2, name: 'Àgora', project_state: null, project_type: null, project_scope: null, project_likelihood: null }
]
const rows = [
  { id: 1, year: Y, month: '03', row_type: 'Serveis', income_esti: 1000, income_real: 800 },
  { id: 1, year: Y, month: '04', row_type: 'Lloguer', expense_esti: -300, expense_esti_vat: -20, expense_real: -100, expense_real_vat: -5 },
  { id: 1, year: Y, month: '05', row_type: 'Hores previstes', total_estimated_hours_price: -400 },
  { id: 1, year: Y, month: '05', row_type: 'Hores reals', total_real_hours_price: -350 },
  { id: 1, year: Y, month: '12', row_type: 'Periodificació', periodification: true, income_esti: -200, income_real: -50, expense_esti: -10 },
  { id: 2, year: '9999', month: '', row_type: 'Serveis', income_esti: 70 }
]
const payrolls = { [Y]: 600, 2020: 5 }

const apiGet = vi.fn(async path => {
  if (path.startsWith('project-states')) return { data: [ref(1, 'Actiu')] }
  if (path.startsWith('project-likelihoods')) return { data: [ref(7, 'Alta')] }
  if (path === 'projects/economic-report') return { data: { projects, rows, payrolls_by_year: payrolls } }
  return { data: {} }
})
vi.mock('@/service/index', () => ({ default: () => ({ get: (...a) => apiGet(...a) }) }))
vi.mock('@/components/Charts/BarChart.js', () => ({ default: { name: 'BarChart', props: ['chartData'], template: '<div class="bar-chart" />' } }))
import EconomicReport from '@/views/EconomicReport.vue'

const built = opts => reportProjects(projects, rows, opts)

describe('economicReport', () => {
  it('filters by state and likelihood, «Sense» too', () => {
    const ids = (s, l) => filterProjects(projects, s, l).map(p => p.id)
    expect(ids([1, 0], [7, null])).toEqual([1, 2])
    expect(ids([1], [7, null])).toEqual([1])
    expect(ids([1, 0], [null])).toEqual([2])
  })

  it('Previsió: planned amounts and planned hours', () => {
    const [y, undated] = reportYears(built({ dataType: 'Previsió' }), payrolls, 'hours')
    expect(y).toEqual({ year: Y, incomes: 1000, invoices: -300, vat: -20, people: -400, expenses: -720, result: 280 })
    expect(undated).toMatchObject({ year: '9999', incomes: 70 })
  })

  it('Execució and Totes: executed amounts and hours', () => {
    const exec = reportYears(built({ dataType: 'Execució' }), payrolls, 'hours')
    expect(exec).toEqual([{ year: Y, incomes: 800, invoices: -100, vat: -5, people: -350, expenses: -455, result: 345 }])
    expect(reportYears(built({ dataType: 'Totes' }), payrolls, 'hours')).toEqual(exec)
  })

  it('Cost real de nòmines: the payrolls, also the years with nothing else', () => {
    const ys = reportYears(built({ dataType: 'Execució' }), payrolls, 'payroll')
    expect(ys.map(y => [y.year, y.people])).toEqual([['2020', -5], [Y, -600]])
    expect(reportTotal(ys)).toMatchObject({ incomes: 800, people: -605, result: 800 - 105 - 605 })
  })

  it('the periodification chosen goes on top', () => {
    const of = (dataType, periodification) => reportYears(built({ dataType, periodification }), {}, 'hours')[0]
    expect(of('Previsió', 'prevista')).toMatchObject({ incomes: 800, invoices: -310 })
    expect(of('Previsió', 'real')).toMatchObject({ incomes: 950, invoices: -300 })
    expect(of('Execució', 'real')).toMatchObject({ incomes: 750 })
  })

  it('per project: the cost of its hours, or the payroll it can cover', () => {
    const [a] = forecastRows(built({ dataType: 'Previsió' }), [Y], 'project', reportFigures('hours'))
    expect(a).toMatchObject({ label: 'Caixa', incomes: 1000, invoices: -300, vat: -20, hoursCost: -400 })
    const [b] = forecastRows(built({ dataType: 'Previsió' }), [Y], 'project', reportFigures('payroll'))
    expect(b).toMatchObject({ payrollCover: 680 })
  })

  it('chart rows: of those projects and year', () => {
    expect(chartRows([projects[0]], rows, Y)).toHaveLength(5)
    expect(chartRows(projects, rows, 'Tots').map(r => r.project_name)).toContain('Àgora')
  })
})

describe('the screen', () => {
  beforeEach(() => localStorage.clear())

  const open = async query => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/informe-economic', component: { template: '<div/>' } },
        { path: '/projecte/:id', name: 'project.edit', component: { template: '<div/>' } }
      ]
    })
    await router.push('/informe-economic' + query)
    const w = mount(EconomicReport, { global: { plugins: [createPinia(), Buefy, router], stubs: { TitleBar: true }, config: { warnHandler: () => {} } } })
    await flushPromises()
    return w
  }
  const click = (w, text) => w.findAll('button').find(b => b.text() === text).trigger('click')

  it('Resum global: the hours cost under «Nòmines», then the payrolls', async () => {
    const w = await open('')
    const people = () => w.findAll('.forecast-table tr.is-sub').find(tr => tr.text().startsWith('Nòmines')).findAll('td').map(td => td.text())
    expect(people()[0]).toBe('−400,00 €')
    await click(w, 'Execució')
    expect(people()[0]).toBe('−350,00 €')
    await click(w, 'Cost real de nòmines')
    expect(people()).toEqual(['−5,00 €', '−600,00 €', '−605,00 €'])
  })

  it('Resum global: hovering or focusing a year shows its figures', async () => {
    const w = await open('')
    expect(w.find('.year-tip').exists()).toBe(false)
    const col = w.findAll('.year-col')[0]
    await col.trigger('mouseenter')
    const tip = w.find('.year-tip').text()
    for (const text of [Y, '1.000,00 €', '−400,00 €', '−300,00 €', '−20,00 €', '−720,00 €', '280,00 €', '28 %']) expect(tip).toContain(text)
    await col.trigger('mouseleave')
    expect(w.find('.year-tip').exists()).toBe(false)
    await col.trigger('focus')
    expect(w.find('.year-tip').exists()).toBe(true)
  })

  it('Resum per projectes: «Cost de la dedicació», or the payroll it covers', async () => {
    const w = await open('?vista=projectes')
    const heads = () => w.findAll('.by-project-table thead th').map(th => th.text())
    expect(heads()).toContain('Cost de la dedicació')
    await click(w, 'Cost real de nòmines')
    expect(heads()).toContain('Despesa de nòmines que pot cobrir')
    expect(w.text()).toContain('Les nòmines queden cobertes')
  })

  it('Gràfiques only with «Hores dedicades»', async () => {
    const w = await open('?vista=grafiques')
    expect(w.findAll('.bar-chart').length).toBeGreaterThan(0)
    await click(w, 'Cost real de nòmines')
    expect(w.findAll('.bar-chart')).toHaveLength(0)
    expect(w.text()).toContain('Gràfiques disponibles amb el filtre «Hores dedicades» activat')
  })
})
