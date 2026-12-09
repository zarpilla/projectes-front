import moment from 'moment'

// Duplicating a phase of the original quote (issues/484): its lines' «Previsió fac.»
// and «Previsió pag.» dates can move exactly one year later, as the copy is usually
// next year's budget. 29 February becomes 28 February.

/** The dates of an income or expense line of a phase that move with the copy. */
export const PHASE_LINE_DATES = ['date_estimate_document', 'date']

/** One year later, in the same form it came: a Date, or a «YYYY-MM-DD» text. */
export function nextYear (value) {
  if (!value) return value
  if (value instanceof Date) return moment(value).add(1, 'year').toDate()
  const day = moment(String(value).slice(0, 10), 'YYYY-MM-DD', true)
  return day.isValid() ? day.add(1, 'year').format('YYYY-MM-DD') : value
}

/** A copy of the line with its dates one year later. */
export function lineNextYear (line) {
  const copy = { ...line }
  PHASE_LINE_DATES.forEach(field => { copy[field] = nextYear(line[field]) })
  return copy
}

/** Whether any line of the phase has one of those dates (no question otherwise). */
export function phaseHasLineDates (phase) {
  return [...(phase.incomes || []), ...(phase.expenses || [])]
    .some(line => PHASE_LINE_DATES.some(field => !!line[field]))
}
