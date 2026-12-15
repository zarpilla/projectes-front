// Retribució flexible (issues/480). The same rule as the backend's
// src/services/flexible-pay.js: keep both in step.
//
// A jornada period is «Retribució ordinària» (every period saved before, and
// the default) or «Retribució flexible»: an amount a month of the base salary
// exempt from IRPF in full or in part. SS and gross don't change, only the
// income IRPF is withheld on:
//   IRPF = (base − flexible) × % IRPF + flexible × (100 − % exempt) % × % IRPF
// A year is 12 monthly amounts spread over all the period's payments (12 or
// 14, issues/474). The amount isn't scaled by the jornada's hours.
import { periodPayments } from '@/domain/payments'

const num = v => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
const round2 = v => Math.round(v * 100) / 100

export const isFlexible = dedication =>
  !!dedication && dedication.remuneration === 'flexible' && num(dedication.flexible_amount) > 0

// the flexible amount of each of the period's payments (0 when ordinary)
export function flexibleBase (dedication) {
  if (!isFlexible(dedication)) return 0
  return round2((num(dedication.flexible_amount) * 12) / periodPayments(dedication))
}

// The IRPF of an advance of base `total`. Without a flexible part it is
// total × % IRPF / 100, as it always was; the flexible part is at most the base.
export function payrollIrpf (total, pctIrpf, flexible = 0, pctExempt = 0) {
  if (!num(pctIrpf)) return 0
  const flex = Math.min(Math.max(num(flexible), 0), Math.max(num(total), 0))
  if (!flex) return (total * pctIrpf) / 100
  const exempt = Math.min(Math.max(num(pctExempt), 0), 100)
  return ((num(total) - flex) * num(pctIrpf) + (flex * (100 - exempt) * num(pctIrpf)) / 100) / 100
}

// the flexible base and IRPF of an advance for a flexible period; null when ordinary
export function flexiblePayroll (total, dedication) {
  const base = flexibleBase(dedication)
  if (!base) return null
  const flexible = round2(Math.min(base, Math.max(num(total), 0)))
  return {
    flexible_base: flexible,
    irpf_base: payrollIrpf(total, dedication.pct_irpf, flexible, dedication.pct_flexible_exempt)
  }
}

// The year of a period for the Persones form: the IRPF of its 12 or 14
// payments of the full-time salary, ordinary and with the flexible part.
export function annualIrpf (dedication) {
  const payments = periodPayments(dedication)
  const salary = num(dedication && dedication.monthly_salary)
  const pct = num(dedication && dedication.pct_irpf)
  const ordinary = (salary * pct * payments) / 100
  const flexible = flexibleBase(dedication)
  const withFlexible = payrollIrpf(salary, pct, flexible, dedication && dedication.pct_flexible_exempt) * payments
  return { payments, ordinary: round2(ordinary), flexible: round2(withFlexible), perPayment: round2(withFlexible / payments) }
}
