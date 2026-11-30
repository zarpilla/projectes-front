// Payroll form figures (issues/280): «Despesa total» read «1289.6399999999999»
// (a float sum, where the other inputs show two decimals) and the heading code
// was «2026-9-859» while the list says «2026-09-Quim».

export function payrollTotal (totalBase, ssBase) {
  return ((parseFloat(totalBase) || 0) + (parseFloat(ssBase) || 0)).toFixed(2)
}

// year-month-username, the code the payrolls list shows and filters by
export function payrollCode (payroll) {
  const year = payroll.year && payroll.year.year
  const month = payroll.month && payroll.month.month
  const user = payroll.users_permissions_user && payroll.users_permissions_user.username
  if (!year || !month) return ''
  return `${year}-${String(month).padStart(2, '0')}${user ? '-' + user : ''}`
}

// The net's date (the one Tresoreria shows) follows the date of «Pagament» when
// the bestreta is marked paid or that date changes (issues/466). The API does
// it on save too; here so the form shows it, and so its next save doesn't send
// the old date back. With partial payments each payment has its own date.
export function netDateFollowsPayment (form) {
  const partial = Array.isArray(form.partial_payments) && form.partial_payments.length > 0
  if (form.paid && form.paid_date && !partial) form.net_date = form.paid_date
  return form
}

// A payroll amount's label with the dedication's percentage, «IRPF a càrrec de
// la treballadora (15%)», or just the text when the dedication has none: it
// printed «(null%)» (issues/299).
export function payrollLabel (text, pct) {
  if (pct === null || pct === undefined || pct === '' || !Number(pct)) return text
  return `${text} (${String(Number(pct)).replace('.', ',')}%)`
}
