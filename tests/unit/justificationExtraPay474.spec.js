// review of issues/474: with 14 payments a person has two payrolls in June and
// December, the month's advance and the extra payment. Justificacions takes one
// payroll per person, year and month (the % of the advance a justification
// uses, the cost per month), the first one found: it could be the extra. It
// works with the month's advances only.
import { describe, it, expect, vi } from 'vitest'

const ANNA = { id: 5, username: 'Anna' }
const payroll = (id, extra, total) => ({ id, extra, total, users_permissions_user: ANNA, year: { id: 7, year: 2026 }, month: { id: 6, month: 6 } })
// the extra first, as it may come from the API
const PAYROLLS = [payroll(2, true, 1000), payroll(1, false, 2000), { ...payroll(3, null, 1900), month: { id: 5, month: 5 } }]
const JUSTIFICATIONS = [{ id: 9, users_permissions_user: ANNA, year: 2026, month: 6, quantity: 1500, project: { id: 1 } }]

const get = vi.fn(async url => {
  if (url.startsWith('years')) return { data: [{ id: 7, year: 2026 }] }
  if (url.startsWith('payrolls')) return { data: PAYROLLS }
  if (url.startsWith('justifications')) return { data: JUSTIFICATIONS }
  return { data: [] }
})
vi.mock('@/service/index', () => ({ default: () => ({ get }) }))
vi.mock('@/service/fiscalYear', async (orig) => ({ ...(await orig()), loadFiscalSettings: async () => ({ grantableFiscal: false, startMonth: 1 }) }))
import Justification from '@/components/Justification.vue'
import { monthlyPayrolls } from '@/domain/monthPayrolls.js'

describe('Justificacions with 14 payments (review of issues/474)', () => {
  it('keeps the advances, those saved before included, not the extras', () => {
    expect(monthlyPayrolls(PAYROLLS).map(p => p.id)).toEqual([1, 3])
    expect(monthlyPayrolls(null)).toEqual([])
  })

  it("a justification of June takes the month's advance, not the extra payment", async () => {
    const ctx = { year: { id: 7, year: 2026 }, theYear: 2026, type: 'Reals', projectState: null, users: [], $buefy: { toast: { open: vi.fn() } } }
    for (const [name, fn] of Object.entries(Justification.methods)) ctx[name] = fn.bind(ctx)
    for (const [name, fn] of Object.entries(Justification.computed)) Object.defineProperty(ctx, name, { get: () => fn.call(ctx), configurable: true })
    await ctx.getActivities().catch(() => {})
    expect(ctx.payrolls.map(p => p.id)).toEqual([1, 3])
    expect(ctx.justifications[0].payroll.id).toBe(1)
    // 1.500 € of the 2.000 € advance: 75 %, not 150 % of the extra
    expect(ctx.justifications[0].quantity / ctx.justifications[0].payroll.total).toBe(0.75)
  })
})
