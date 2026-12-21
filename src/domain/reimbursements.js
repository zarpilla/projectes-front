// Reimbursements to people (issues/510): a member or worker pays a received
// invoice or expense of the cooperative out of her own pocket, and the
// cooperative pays it back to her later. «Pagat per» on the document; the
// «Reemborsaments» tab of Tresoreria lists what is owed to each person (her
// diets too, from the API: GET treasuries/reimbursements) and marks it
// reimbursed.

export const PAID_BY_TYPES = ['received-invoices', 'received-expenses']

// set from «Reemborsaments» only: the form never sends them, so a save can't
// undo a reimbursement marked meanwhile (the API forgets them when «Pagat per»
// is taken off)
export const REIMBURSEMENT_FIELDS = ['reimbursed_date', 'reimbursed_bank_account', 'reimbursed_in_payroll']

const pad = n => String(n).padStart(2, '0')
const toDay = d => (d instanceof Date ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : d ? String(d).substring(0, 10) : null)

/** The id of «Pagat per» as the API returns it (an object, an id or nothing). */
export const paidByUserId = value => {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'object') return value.id || null
  return Number(value) || null
}

/**
 * The form after choosing who paid it: paid, on the day she paid (the payment
 * date already there, else the document's date, else `today`), without
 * partial payments. Choosing nobody leaves the payment as it was.
 */
export function setPaidBy (form, userId, today = new Date()) {
  const id = paidByUserId(userId)
  form.paid_by_user = id
  if (!id) return form
  form.paid = true
  if (!form.paid_date) form.paid_date = form.emitted || today
  form.partial_payments = []
  return form
}

/** «Pendent de reemborsar» / «Reemborsat el …», or null when nobody paid it. */
export function reimbursementLabel (form) {
  if (!paidByUserId(form && form.paid_by_user)) return null
  const day = toDay(form.reimbursed_date)
  if (!day) return 'Pendent de reemborsar'
  const [y, m, d] = day.split('-')
  return `Reemborsat el ${d}/${m}/${y}${form.reimbursed_in_payroll ? ' (amb la nòmina)' : ''}`
}

/**
 * The people a document can be paid by: the users not blocked nor hidden (as
 * the other person pickers), by name; `keepId`, the one already chosen, stays
 * even if she isn't any more.
 */
export const payers = (users, keepId = null) =>
  (users || [])
    .filter(u => u && ((!u.blocked && u.hidden !== true) || (keepId && u.id === keepId)))
    .map(u => ({ id: u.id, name: u.username || u.email || `#${u.id}` }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ca'))

/** The people filter of «Reemborsaments»: the users offered plus anyone owed something in the list. */
export function peopleFilter (users, rows) {
  const out = new Map(payers(users).map(u => [u.id, u]))
  for (const row of rows || []) {
    if (row.user && row.user.id && !out.has(row.user.id)) out.set(row.user.id, { id: row.user.id, name: row.user.name })
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name, 'ca'))
}

const round2 = v => Math.round((v + Number.EPSILON) * 100) / 100

/**
 * The rows of the list grouped per person, in the API's order: her total,
 * what is pending and what was reimbursed.
 */
export function groupByPerson (rows) {
  const groups = new Map()
  for (const row of rows || []) {
    const key = row.user && row.user.id
    if (!groups.has(key)) groups.set(key, { user: row.user, rows: [], total: 0, pending: 0, reimbursed: 0 })
    const g = groups.get(key)
    g.rows.push(row)
    g.total = round2(g.total + (row.amount || 0))
    if (row.reimbursed) g.reimbursed = round2(g.reimbursed + (row.amount || 0))
    else g.pending = round2(g.pending + (row.amount || 0))
  }
  return [...groups.values()]
}

/** What «Marcar com a reemborsat» sends for the rows ticked. */
export const markPayload = (rows, { date, bankAccount, inPayroll }) => ({
  documents: (rows || []).map(r => ({ kind: r.kind, id: r.id })),
  date: toDay(date),
  bank_account: inPayroll ? null : bankAccount || null,
  in_payroll: Boolean(inPayroll)
})

const kindLabel = row => (row.diet ? 'Dieta' : row.kind === 'received-invoices' ? 'Factura' : 'Despesa')

/** One line per document for the spreadsheet. */
export const exportRows = rows =>
  (rows || []).map(r => ({
    persona: r.user ? r.user.name : '',
    tipus: kindLabel(r),
    document: r.code || '',
    proveidora: r.contact || '',
    concepte: r.concept || '',
    data_pagament: r.paid_on || '',
    import: r.amount,
    estat: r.reimbursed ? 'Reemborsat' : 'Pendent',
    data_reemborsament: r.reimbursed_date || '',
    amb_la_nomina: r.reimbursed_in_payroll ? 'Sí' : '',
    compte: r.bank_account ? r.bank_account.name : ''
  }))

export const EXPORT_FIELDS = {
  Persona: 'persona',
  Tipus: 'tipus',
  Document: 'document',
  Proveïdora: 'proveidora',
  Concepte: 'concepte',
  'Data de pagament': 'data_pagament',
  Import: 'import',
  Estat: 'estat',
  'Data del reemborsament': 'data_reemborsament',
  'Amb la nòmina': 'amb_la_nomina',
  Compte: 'compte'
}

export { kindLabel }
