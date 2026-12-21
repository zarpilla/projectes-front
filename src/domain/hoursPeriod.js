// The period of Hores › Mes (issues/492): the same ‹ month › navigation as
// Setmana / Dia and Registre, with «Mes» or a free «Interval» (the two dates
// it had before, for a quarter, a year or a project's span). «Any sencer» is
// gone: Interval does it (issues/492). The year helpers stay for old states.
import moment from 'moment'

export const PERIOD_SCOPES = [
  { key: 'month', label: 'Mes' },
  { key: 'range', label: 'Interval' }
]

const unit = scope => (scope === 'year' ? 'year' : 'month')

/** First and last day of the month / year of `anchor`; a range keeps its dates. */
export function periodRange (anchor, scope) {
  const a = moment(anchor)
  return { date1: a.clone().startOf(unit(scope)).toDate(), date2: a.clone().endOf(unit(scope)).startOf('day').toDate() }
}

/** The period `step` months / years away from the one of `date1`. */
export const shiftPeriod = (date1, scope, step) => periodRange(moment(date1).add(step, unit(scope)), scope)

/** «desembre 2026» or «2026»; the screen capitalizes it. */
export const periodLabel = (date1, scope) => (date1 ? moment(date1).format(scope === 'year' ? 'YYYY' : 'MMMM YYYY') : '')

/** Whether `date1` is in the current month / year (then «Avui» does nothing). */
export const isCurrentPeriod = (date1, scope, today = new Date()) => !!date1 && moment(date1).isSame(today, unit(scope))
