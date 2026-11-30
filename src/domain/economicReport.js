// Informes › Informe econòmic (issues/465), Beta. Like Previsió econòmica, but:
//
// - «Previsió» takes the planned incomes, invoices and VAT of the projects,
//   «Execució» (and «Totes») the executed ones, dated by their documents;
// - the people's cost is, with «Hores dedicades», what the projects' hours cost
//   (planned or executed) or, with «Cost real de nòmines», the payrolls of
//   Despeses, the same in both.
//
// From GET projects/economic-report: `projects` [{ id, name, project_state,
// project_type, project_scope, project_likelihood }], `rows` (one per project,
// year, month and type, with the fields of economic-detail; expenses and hours
// negative) and `payrolls_by_year` (positive).

export const DATA_TYPES = ['Totes', 'Previsió', 'Execució']
export const COSTS = [
  { id: 'hours', label: 'Hores dedicades' },
  { id: 'payroll', label: 'Cost real de nòmines' }
]
export const UNDATED_YEAR = '9999'

const FIELDS = {
  prev: { incomes: 'income_esti', invoices: 'expense_esti', vat: 'expense_esti_vat', hoursCost: 'total_estimated_hours_price' },
  exec: { incomes: 'income_real', invoices: 'expense_real', vat: 'expense_real_vat', hoursCost: 'total_real_hours_price' }
}
const num = v => Number(v) || 0

export const scenarioOf = dataType => (dataType === 'Previsió' ? 'prev' : 'exec')

/** The projects of the chosen states (0: none) and likelihoods (null: none). */
export function filterProjects (projects, states, likelihoods) {
  const id = r => (r && r.id) || null
  return (projects || []).filter(p => states.includes(id(p.project_state) || 0) && likelihoods.includes(id(p.project_likelihood)))
}

/**
 * Each project with its figures per year: { ...project, years: { '2026':
 * { incomes, invoices, vat, hoursCost } } }, expenses negative. The
 * periodification goes on top as in Previsió econòmica: «no», «prevista» or «real».
 */
export function reportProjects (projects, rows, { dataType = 'Previsió', periodification = 'no' } = {}) {
  const fields = FIELDS[scenarioOf(dataType)]
  const byId = new Map(projects.map(p => [p.id, { ...p, years: {} }]))
  for (const r of rows || []) {
    const p = byId.get(r.id)
    if (!p) continue
    if (r.periodification && periodification === 'no') continue
    const from = r.periodification ? FIELDS[periodification === 'real' ? 'exec' : 'prev'] : fields
    const y = p.years[r.year] || (p.years[r.year] = { incomes: 0, invoices: 0, vat: 0, hoursCost: 0 })
    for (const k of Object.keys(y)) y[k] += num(r[from[k]])
  }
  return [...byId.values()]
}

const any = f => !!(f.incomes || f.invoices || f.vat || f.people)

/**
 * A row per year with something, undated amounts last:
 * { year, incomes, people, invoices, vat, expenses, result }.
 */
export function reportYears (projects, payrollsByYear, cost) {
  const years = new Map()
  const of = y => {
    if (!years.has(y)) years.set(y, { year: y, incomes: 0, invoices: 0, vat: 0, people: 0 })
    return years.get(y)
  }
  for (const p of projects) {
    for (const [y, f] of Object.entries(p.years)) {
      const t = of(y)
      t.incomes += f.incomes
      t.invoices += f.invoices
      t.vat += f.vat
      if (cost === 'hours') t.people += f.hoursCost
    }
  }
  if (cost === 'payroll') {
    for (const [y, amount] of Object.entries(payrollsByYear || {})) of(y).people -= num(amount)
  }
  return [...years.values()]
    .filter(any)
    .sort((a, b) => a.year.localeCompare(b.year))
    .map(withResult)
}

export function withResult (t) {
  const expenses = t.invoices + t.vat + t.people
  return { ...t, expenses, result: t.incomes + expenses }
}

export function reportTotal (yearRows) {
  const sum = k => yearRows.reduce((acc, y) => acc + y[k], 0)
  return withResult({ incomes: sum('incomes'), invoices: sum('invoices'), vat: sum('vat'), people: sum('people') })
}

/** The amounts of a row of «Resum per projectes» (ForecastGroupTable). */
export function reportFigures (cost) {
  return (p, years) => {
    const sum = k => years.reduce((acc, y) => acc + num((p.years[y] || {})[k]), 0)
    const f = { incomes: sum('incomes'), invoices: sum('invoices'), vat: sum('vat') }
    if (cost === 'hours') return { ...f, hoursCost: sum('hoursCost') }
    // what it can pay of the payrolls, as in Previsió econòmica
    return { ...f, payrollCover: Math.max(0, f.incomes + f.invoices + f.vat) }
  }
}

/** The rows of «Gràfiques», as EconomicDetailCharts takes them. */
export function chartRows (projects, rows, year) {
  const names = new Map(projects.map(p => [p.id, p.name]))
  return (rows || [])
    .filter(r => names.has(r.id) && (year === 'Tots' || String(r.year) === String(year)))
    .map(r => ({ ...r, project_name: names.get(r.id) }))
}
