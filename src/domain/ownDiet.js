import moment from 'moment'

// A worker's own diet (issues/476, review): the API keeps it hers until the
// office pays it, even in part (issues/412), or locks it («Modificable» off);
// from then on she only reads it. A new diet goes in the series of its year,
// as the API numbers it.

const storedPayments = (form) => {
  let list = form && form.partial_payments
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list)
    } catch (e) {
      list = null
    }
  }
  return Array.isArray(list) ? list : []
}

/** Whether her diet is the office's now: paid, paid in part or locked. */
export const isDietClosed = (form) =>
  Boolean(form && (form.paid || form.paid_date || storedPayments(form).length || form.updatable === false))

const idOf = (value) => (value && typeof value === 'object' ? value.id : value)

/**
 * The series of a new diet, as the API sets it: the one named after the year
 * of `emitted`; without it, the chosen one if it isn't a rectificative one.
 */
export const dietSerialId = (series, emitted, chosen) => {
  const usable = (series || []).filter((s) => s && !s.rectificative)
  const year = moment(emitted || undefined).format('YYYY')
  const ofYear = usable.find((s) => String(s.name || '').trim() === year)
  if (ofYear) return ofYear.id
  const picked = usable.find((s) => s.id === Number(idOf(chosen)))
  return picked ? picked.id : null
}
