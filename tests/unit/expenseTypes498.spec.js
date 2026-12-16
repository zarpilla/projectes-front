// issues/498: Despeses shows and exports the expense types of the project
// budget lines each document is assigned to (`expense_types` of `<type>/list`):
// in the Excel, on the document's row (the one with num_document_proveidor),
// not on its line rows; on screen, in a column to the right of the concept.
// Documents without a type, and payrolls, are left blank.
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import Buefy from 'buefy'
import { createPinia, setActivePinia } from 'pinia'

const api = { get: vi.fn() }
vi.mock('@/service/index', () => ({ default: () => api }))
import ReceivedInvoicesTable from '@/components/ReceivedInvoicesTable.vue'
import { expenseTypesText } from '@/domain/expenseTypes'

const AMOUNTS = { emitted: '2025-03-01', total_base: 10, total_vat: 2.1, total_irpf: 0, total: 12.1 }
const INVOICES = [
  { ...AMOUNTS, id: 1, code: 'F1', contact_invoice_number: 'PROV-7', expense_types: ['Material fungible', 'Dietes'], lines: [{ concept: 'Paper', base: 10, quantity: 1 }] },
  { ...AMOUNTS, id: 2, code: 'F2', contact_invoice_number: 'PROV-8', expense_types: [], lines: [] }
]
const EXPENSES = [{ ...AMOUNTS, id: 3, code: 'D1', expense_types: ['Desplaçaments'], document_type: { name: 'Tiquet' } }]
const PAYROLLS = [{ ...AMOUNTS, id: 4, total: 100, year: { year: 2025 }, month: { month: 1 } }]

api.get.mockImplementation(async url => {
  if (url.startsWith('phase-expenses/assigned')) return { data: { invoices: [], expenses: [] } }
  if (url.startsWith('received-invoices/list')) return { data: INVOICES }
  if (url.startsWith('received-expenses/list')) return { data: EXPENSES }
  if (url.startsWith('payrolls/list')) return { data: PAYROLLS }
  return { data: [] }
})

const ctx = () => ({
  year: 2025, month: null, quarter: null, contact: null, project: null, paid: null,
  serial: null, code: '', documentType: null,
  assignedToProject: () => false, formatDate: () => '', zeroPad: v => v
})

describe('expense types in Despeses (issues/498)', () => {
  it('joins the names, blank without types', () => {
    expect(expenseTypesText({ expense_types: ['Material fungible', 'Dietes'] })).toBe('Material fungible, Dietes')
    expect(expenseTypesText({ expense_types: [] })).toBe('')
    expect(expenseTypesText({})).toBe('')
    expect(expenseTypesText(null)).toBe('')
  })

  it('exports them on the document row, next to the concept, not on its line rows', async () => {
    const vm = ctx()
    await ReceivedInvoicesTable.methods.getData.call(vm)
    const row = code => vm.emittedCSV.find(r => r.num === code && r.num_document_proveidor !== undefined)

    expect(row('F1')).toMatchObject({ num_document_proveidor: 'PROV-7', tipologia: 'Material fungible, Dietes' })
    expect(row('F2').tipologia).toBe('')
    expect(row('D1').tipologia).toBe('Desplaçaments')
    const payroll = vm.emittedCSV.find(r => r.tipus === 'Nòmina')
    expect(payroll.tipologia).toBe('')
    // the line row of F1 carries no type
    const lineRow = vm.emittedCSV.find(r => r.num === 'F1' && r.line_concept === 'Paper')
    expect(lineRow.tipologia).toBeUndefined()
  })

  it('shows a «Tipologia» column right after «Concepte», and exports it after «concepte»', async () => {
    const DownloadExcel = { name: 'DownloadExcel', props: ['fields', 'data', 'name'], template: '<div><slot /></div>' }
    const pinia = createPinia()
    setActivePinia(pinia)
    const wrapper = mount(ReceivedInvoicesTable, {
      props: { year: 2025 },
      global: {
        plugins: [pinia, Buefy],
        config: { warnHandler: () => {} },
        stubs: { 'router-link': true, 'download-excel': DownloadExcel },
        mocks: { $route: { query: {}, params: {} }, $router: { push: vi.fn(), replace: vi.fn() } }
      }
    })
    await flushPromises()

    const headers = wrapper.findAll('th').map(th => th.text().trim()).filter(Boolean)
    expect(headers.indexOf('Tipologia')).toBe(headers.indexOf('Concepte') + 1)
    const cells = wrapper.findAll('td.doc-expense-types').map(td => td.text())
    expect(cells).toContain('Material fungible, Dietes')
    expect(cells).toContain('Desplaçaments')

    const keys = Object.keys(wrapper.findComponent(DownloadExcel).props('fields'))
    expect(keys.indexOf('tipologia')).toBe(keys.indexOf('concepte') + 1)
  })
})
