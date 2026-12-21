// issues/510: Tresoreria › Reemborsaments loads what is owed to people, shows
// it per person and marks the rows ticked as reimbursed.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import Buefy from 'buefy'

const get = vi.fn()
const post = vi.fn()
vi.mock('@/service/index', () => ({ default: () => ({ get, post }) }))
import ReimbursementsTable from '@/components/ReimbursementsTable.vue'

const ROWS = [
  { kind: 'received-invoices', id: 1, user: { id: 7, name: 'anna' }, amount: 100, reimbursed: false, code: 'F1', to: '/document/1/received-invoices', paid_on: '2026-03-04' },
  { kind: 'received-expenses', id: 4, diet: true, user: { id: 7, name: 'anna' }, amount: 20, reimbursed: false, code: 'D4', to: '/document/4/received-expenses', paid_on: '2026-03-15' }
]

const mountTable = async (query = {}) => {
  const w = mount(ReimbursementsTable, {
    global: {
      plugins: [Buefy],
      mocks: { $route: { query } },
      stubs: { 'router-link': { props: ['to'], template: '<a><slot /></a>' }, 'download-excel': { template: '<div><slot /></div>' } }
    }
  })
  await flushPromises()
  return w
}

describe('Reemborsaments tab (issues/510)', () => {
  beforeEach(() => {
    get.mockReset()
    post.mockReset()
    get.mockImplementation(url => {
      if (url.startsWith('treasuries/reimbursements')) return Promise.resolve({ data: ROWS })
      if (url.startsWith('users')) return Promise.resolve({ data: [{ id: 7, username: 'anna' }] })
      return Promise.resolve({ data: [{ id: 9, name: 'Caixa' }] })
    })
  })

  it('loads the pending ones of the person in the address, and totals them', async () => {
    const w = await mountTable({ persona: '7' })
    expect(get).toHaveBeenCalledWith('treasuries/reimbursements?state=pending&user=7')
    expect(w.find('.reimbursement-people tbody').text()).toContain('anna')
    expect(w.vm.totals).toMatchObject({ pending: 120, pendingCount: 2 })
  })

  it('marks the rows ticked on the date and account chosen', async () => {
    post.mockResolvedValue({ data: { count: 2, skipped: [] } })
    const w = await mountTable()
    w.vm.checkedRows = [...ROWS]
    w.vm.markDate = new Date(2026, 2, 31)
    w.vm.bankAccount = 9
    await w.vm.mark()
    expect(post).toHaveBeenCalledWith('treasuries/reimbursements/mark', {
      documents: [{ kind: 'received-invoices', id: 1 }, { kind: 'received-expenses', id: 4 }],
      date: '2026-03-31',
      bank_account: 9,
      in_payroll: false
    })
    expect(w.vm.checkedRows).toEqual([])
  })

  it('a selection is all pending or all reimbursed; a diet paid in part is not ticked', async () => {
    const w = await mountTable()
    w.vm.checkedRows = [ROWS[0]]
    expect(w.vm.isCheckable({ ...ROWS[1] })).toBe(true)
    expect(w.vm.isCheckable({ ...ROWS[1], reimbursed: true })).toBe(false)
    w.vm.checkedRows = []
    expect(w.vm.isCheckable({ ...ROWS[1], partial: true })).toBe(false)
  })
})
