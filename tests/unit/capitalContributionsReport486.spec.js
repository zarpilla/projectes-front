// Informes › Aportacions de capital (issues/486): the total of the capital
// contributions recorded in Contactes and, per person, a row that unfolds into
// her movements (date and amount); each name opens her contact.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import Buefy from 'buefy'

const rows = [
  { contact_id: 4, name: 'Anna Puig', id: 1, date: '2025-01-01', amount: 300, comment: null },
  { contact_id: 4, name: 'Anna Puig', id: 2, date: '2026-06-30', amount: -100.5, comment: 'Retorn parcial' },
  { contact_id: 7, name: 'Pau Serra', id: 3, date: '2026-02-17', amount: 300, comment: null }
]
const api = { get: vi.fn() }
vi.mock('@/service/index', () => ({ default: () => api }))
import CapitalContributionsReport from '@/views/CapitalContributionsReport.vue'
import { ROUTE_PERMISSIONS } from '@/domain/routeAccess'
import menu from '@/service/menu'

beforeEach(() => {
  vi.clearAllMocks()
  api.get.mockResolvedValue({ data: rows })
})

async function mountReport () {
  const w = mount(CapitalContributionsReport, {
    global: { plugins: [Buefy], stubs: { RouterLink: RouterLinkStub, TitleBar: true } }
  })
  await flushPromises()
  return w
}

describe('Aportacions de capital (issues/486)', () => {
  it('reads contacts/capital and shows the total and one row per person', async () => {
    const w = await mountReport()
    expect(api.get).toHaveBeenCalledWith('contacts/capital')
    expect(w.find('.capital-total').text()).toBe('499,50 €')
    expect(w.findAll('.capital-person').map(r => r.find('.capital-name').text())).toEqual(['Anna Puig', 'Pau Serra'])
    expect(w.findAllComponents(RouterLinkStub).map(l => l.props('to'))).toEqual(['/contacte/4', '/contacte/7'])
    expect(w.findAll('.capital-movement')).toHaveLength(0)
  })

  it('unfolds a person into her movements, with date and amount', async () => {
    const w = await mountReport()
    const toggle = w.findAll('.capital-toggle')[0]
    expect(toggle.attributes('aria-expanded')).toBe('false')
    await toggle.trigger('click')
    const moves = w.findAll('.capital-movement').map(r => r.findAll('td').map(td => td.text()))
    expect(moves).toEqual([
      ['', '01/01/2025', '', '300,00 €'],
      ['Retorn parcial', '30/06/2026', '', '−100,50 €']
    ])
    expect(toggle.attributes('aria-expanded')).toBe('true')
  })

  it('is in the Informes menu for the projects permission, and so is its route', () => {
    expect(ROUTE_PERMISSIONS['/aportacions-capital']).toEqual(['projects'])
    const reports = menu[menu.indexOf('Informes') + 1]
    expect(reports).toContainEqual(expect.objectContaining({ to: '/aportacions-capital', label: 'Aportacions de capital', permission: 'projects' }))
  })
})
