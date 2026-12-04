// 12 or 14 payments a year (issues/474). The same rule as the backend's
// src/services/payments.js: keep both in step.
//
// Configuració general › «Persones i dietes» › «Pagues»: 12 (prorated, as
// before), 14, or chosen on each jornada period of Persones (mixed); and the
// months of the two extra payments (June and December). Each period keeps its
// `payments` (none: 12). With 14 the base salary is each of the 14 payments:
// the monthly advances don't change, two extra ones are added
// (payrollSalary.js extraPay), and the cost per hour counts 14 salaries.

export const MODES = ['twelve', 'fourteen', 'mixed']
export const DEFAULT_MONTHS = [6, 12]

const monthOrNull = v => (Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 12 ? Number(v) : null)

export const paymentsSettings = me => {
  const options = (me && me.options) || {}
  const mode = MODES.includes(options.payments_mode) ? options.payments_mode : 'twelve'
  const months = [
    monthOrNull(options.extra_pay_month_1) || DEFAULT_MONTHS[0],
    monthOrNull(options.extra_pay_month_2) || DEFAULT_MONTHS[1]
  ]
  return { mode, months: [...new Set(months)].sort((a, b) => a - b) }
}

export const periodPayments = period => (Number(period && period.payments) === 14 ? 14 : 12)

// the payments of a new period: 14 with «14 pagues», else 12
export const newPeriodPayments = settings => (settings && settings.mode === 'fourteen' ? 14 : 12)
