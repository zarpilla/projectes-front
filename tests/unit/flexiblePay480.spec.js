// issues/480 (2026-12-03, demo-sccl): «Retribució flexible» in Persones and
// Bestretes. The same cases as the backend's tests/flexible-pay-480.test.js.
// «Retribució ordinària» stays exactly as before (user, 2026-12-15).
import { describe, it, expect } from 'vitest'
import { annualIrpf, flexibleBase, flexiblePayroll, isFlexible, payrollIrpf } from '@/domain/flexiblePay'

describe('flexiblePay', () => {
  it('ordinary or no amount: nothing flexible, IRPF as before', () => {
    expect(isFlexible({})).toBe(false)
    expect(isFlexible(null)).toBe(false)
    expect(isFlexible({ remuneration: 'ordinaria', flexible_amount: 200 })).toBe(false)
    expect(flexiblePayroll('2000.00', { pct_irpf: 15 })).toBeNull()
    // the same float as total × pct / 100, also with the string «Crea» sends
    expect(payrollIrpf('1234.56', 15)).toBe(('1234.56' * 15) / 100)
    expect(payrollIrpf(1000, 0, 200, 100)).toBe(0)
  })

  it('the ticket\'s rule', () => {
    expect(payrollIrpf(2000, 15, 300, 100)).toBeCloseTo(255, 10)
    expect(payrollIrpf(2000, 15, 300, 40)).toBeCloseTo(282, 10)
    expect(payrollIrpf(2000, 15, 300, 0)).toBeCloseTo(300, 10)
    expect(payrollIrpf(200, 15, 300, 100)).toBe(0)
    expect(payrollIrpf('2000', '15', '300', '100')).toBeCloseTo(255, 10)
  })

  it('a year of flexible amounts over the period\'s payments', () => {
    expect(flexibleBase({ remuneration: 'flexible', flexible_amount: 140 })).toBe(140)
    expect(flexibleBase({ remuneration: 'flexible', flexible_amount: 140, payments: 14 })).toBe(120)
    const p = flexiblePayroll('2000.00', { remuneration: 'flexible', flexible_amount: 140, payments: 14, pct_irpf: 10, pct_flexible_exempt: 100 })
    expect(p.flexible_base).toBe(120)
    expect(p.irpf_base).toBeCloseTo(188, 10)
  })

  it('the year in the Persones form', () => {
    expect(annualIrpf({ monthly_salary: 2000, pct_irpf: 15, remuneration: 'flexible', flexible_amount: 300, pct_flexible_exempt: 100 }))
      .toEqual({ payments: 12, ordinary: 3600, flexible: 3060, perPayment: 255 })
    expect(annualIrpf({ monthly_salary: 2000, pct_irpf: 15, payments: 14 }))
      .toEqual({ payments: 14, ordinary: 4200, flexible: 4200, perPayment: 300 })
  })
})
