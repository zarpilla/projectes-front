// issues/483 (Arran de Terra, 2026-12-04): the «Any» of the add rows of
// Justificacions offered only the current year and the four before it, so the
// 2027 payslips of a 2024–2027 grant could not be added. Now the next five years
// are offered too.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import Buefy from 'buefy'
import { justificationFormYears } from '@/domain/years'

vi.mock('@/service/index', () => ({ default: () => ({ get: vi.fn(async () => ({ data: [] })) }) }))
vi.mock('@/service/fiscalYear', () => ({ loadFiscalSettings: async () => ({ grantableFiscal: false, startMonth: 1 }) }))
import Justification from '@/components/Justification.vue'

afterEach(() => vi.useRealTimers())

describe('years of the add rows of Justificacions (issues/483)', () => {
  it('the next five years, the current one and the four before, newest first', () => {
    expect(justificationFormYears(2026)).toEqual([2031, 2030, 2029, 2028, 2027, 2026, 2025, 2024, 2023, 2022])
  })

  it('both add rows offer 2027 in 2026', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-04T10:00:00'))
    const w = mount(Justification, {
      props: { type: 'Previstes', year: null, view: 'Bestretes', projectState: null },
      global: { plugins: [Buefy] }
    })
    await flushPromises()
    // the tables (and their add rows) show once there is something
    await w.setData({ justifications: [{ id: 1, year: 2026, month: 12, quantity: 10, project: { id: 1, name: 'P' }, users_permissions_user: { id: 2, username: 'ana' } }] })
    const selects = w.findAll('.add-row-form select')
    const yearSelects = selects.filter(s => s.findAll('option').some(o => o.text() === '2026'))
    expect(yearSelects.length).toBeGreaterThan(0)
    for (const s of yearSelects) {
      const years = s.findAll('option').map(o => o.text())
      expect(years).toContain('2027')
      expect(years).toContain('2031')
      expect(years).toContain('2022')
    }
    w.unmount()
  })
})
