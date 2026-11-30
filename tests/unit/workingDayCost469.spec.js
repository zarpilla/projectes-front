// Persones › «Cost/hora» (issues/469)
import { describe, it, expect } from 'vitest'
import { yearCostByHour } from '@/domain/workingDayCost.js'

const d = (from, to, costByHour, hours = 8) => ({ from, to, costByHour, hours })
const rows = [d('2026-07-01', '2026-12-31', 22), d('2025-01-01', '2025-12-31', 18), d('2026-01-01', '2026-06-30', 20), d('2027-01-01', '2027-12-31', 25)]

describe('yearCostByHour', () => {
  it('this year: the jornada covering today, with every one of the year', () => {
    const r = yearCostByHour(rows, 2026, '2026-11-30')
    expect(r.cost).toBe(22)
    expect(r.periods.map(p => p.cost)).toEqual([20, 22])
    expect(yearCostByHour(rows, '2026', '2026-03-01').cost).toBe(20)
  })
  it('a past year, its last one; a year to come, its first one', () => {
    expect(yearCostByHour(rows, 2025, '2026-11-30').cost).toBe(18)
    expect(yearCostByHour(rows, 2026, '2027-02-01').cost).toBe(22)
    expect(yearCostByHour(rows, 2026, '2025-02-01').cost).toBe(20)
  })
  it('none: no jornada, 0 h, no salary or not active today', () => {
    expect(yearCostByHour([], 2026, '2026-11-30').cost).toBe(null)
    expect(yearCostByHour([d('2026-01-01', '2026-12-31', 20, 0)], 2026, '2026-11-30').cost).toBe(null)
    expect(yearCostByHour([d('2026-01-01', '2026-12-31', null)], 2026, '2026-11-30').cost).toBe(null)
    expect(yearCostByHour([d('2026-01-01', '2026-06-30', 20)], 2026, '2026-11-30').cost).toBe(null)
  })
  it('an open jornada (no end)', () => {
    expect(yearCostByHour([d('2026-01-01', null, 20)], 2026, '2026-11-30').cost).toBe(20)
  })
})
