// issues/476 (2026-12-03, Damià): the «Hores» permission now also opens Dedicació
// real, Previsió dedicació, Saldo hores and Hores anuals, and Despeses for the
// worker's own diets. A worker (hours without projects/admin) sees the «Persona»
// filter locked on herself, Despeses only her diets («Dieta» type, «Nova dieta»).
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import Buefy from 'buefy'

const calls = []
vi.mock('@/service/index', () => ({
  default: () => ({
    get: vi.fn(async (url) => {
      calls.push(url)
      return { data: [] }
    })
  })
}))

import { canOpen, canOpenPath, isHoursWorker, routePermissions } from '@/domain/routeAccess'
import menuList from '@/service/menu'
import LockedPerson from '@/components/LockedPerson.vue'
import ReceivedInvoicesTable from '@/components/ReceivedInvoicesTable.vue'

const rec = path => [{ path, meta: {} }]
const REPORTS = ['/panell-dedicacio-real', '/panell-previsio-dedicacio', '/dedicacio-saldo', '/resum-hores']

describe('the hours permission opens the hours reports and her diets (issues/476)', () => {
  it('opens the reports, the hours screens and Despeses to a worker', () => {
    for (const path of [...REPORTS, '/dedicacio', '/registre-jornades', '/panell-dedicacio', '/factures-rebudes']) {
      expect(canOpen(rec(path), ['hours'])).toBe(true)
      expect(canOpen(rec(path), ['orders'])).toBe(false)
    }
    for (const path of [...REPORTS, '/factures-rebudes']) expect(canOpen(rec(path), ['projects'])).toBe(true)
  })

  it('opens her diets (received expenses), not the other documents', () => {
    const doc = [{ path: '/document/:id/:type', meta: {} }]
    expect(canOpen(doc, ['hours'], { id: '5', type: 'received-expenses' })).toBe(true)
    for (const type of ['received-invoices', 'emitted-invoices', 'payrolls', 'quotes', 'received-incomes']) {
      expect(canOpen(doc, ['hours'], { id: '5', type })).toBe(false)
      expect(canOpen(doc, ['projects'], { id: '5', type })).toBe(true)
    }
    expect(canOpenPath('/document/0/received-expenses?document_type=4', ['hours'])).toBe(true)
    expect(canOpenPath('/document/3/received-invoices', ['hours'])).toBe(false)
    expect(routePermissions({ path: '/document/:id/:type', meta: {} }, { type: 'quotes' })).toEqual(['projects'])
  })

  it('shows them in her menu', () => {
    const items = menuList.flatMap(group => (Array.isArray(group) ? group : []))
    for (const to of [...REPORTS, '/factures-rebudes']) {
      const item = items.find(i => i && i.to === to)
      expect(item, to).toBeTruthy()
      expect([].concat(item.permission)).toContain('hours')
    }
    // the rest of «Diners» stays projects-only
    for (const to of ['/factures-emeses', '/bestretes', '/tresoreria']) {
      expect([].concat(items.find(i => i && i.to === to).permission)).not.toContain('hours')
    }
  })

  it('tells a worker from a user who picks the person', () => {
    expect(isHoursWorker(['hours'])).toBe(true)
    expect(isHoursWorker(['hours', 'orders_delivery'])).toBe(true)
    expect(isHoursWorker(['hours', 'projects'])).toBe(false)
    expect(isHoursWorker(['hours', 'admin'])).toBe(false)
    expect(isHoursWorker(['orders'])).toBe(false)
    expect(isHoursWorker(null)).toBe(false)
  })
})

describe('«Persona» locked on herself (issues/476)', () => {
  it('shows her name, greyed out and not changeable', () => {
    const wrapper = mount(LockedPerson, { props: { name: 'anna' }, global: { plugins: [Buefy] } })
    const select = wrapper.find('select')
    expect(select.attributes('disabled')).toBeDefined()
    expect(wrapper.findAll('option').map(o => o.text())).toEqual(['anna'])
    expect(wrapper.text()).toContain('Persona')
  })
})

describe('Despeses for a worker (issues/476)', () => {
  const load = async (worker, documentType = 0) => {
    calls.length = 0
    const self = {
      worker,
      year: 2026,
      month: 0,
      quarter: 0,
      contact: 0,
      documentType,
      project: 0,
      paid: 0,
      serial: 0,
      code: '',
      formatDate: v => v,
      assignedToProject: ReceivedInvoicesTable.methods.assignedToProject
    }
    await ReceivedInvoicesTable.methods.getData.call(self)
    return calls.map(u => u.split('?')[0])
  }

  beforeEach(() => {
    calls.length = 0
  })

  it('asks only for her expenses, without invoices, payrolls nor the budget-line assignments', async () => {
    expect(await load(true, 4)).toEqual(['received-expenses/list'])
  })

  it('asks for everything with projects', async () => {
    expect((await load(false)).sort()).toEqual(
      ['payrolls/list', 'phase-expenses/assigned', 'received-expenses/list', 'received-invoices/list'].sort()
    )
  })

  it('offers her «Nova dieta» only', () => {
    localStorage.setItem('user', JSON.stringify({ id: 1, permissions: [{ permission: 'hours' }] }))
    const wrapper = mount(ReceivedInvoicesTable, {
      props: { year: 2026 },
      global: { plugins: [Buefy], stubs: { 'download-excel': true } }
    })
    const labels = wrapper.findAll('button').map(b => b.text())
    expect(labels).toContain('Nova dieta')
    expect(labels).not.toContain('Nova despesa')
    expect(labels).not.toContain('Nova factura')
    localStorage.removeItem('user')
  })
})
