// Persones: «Cost/hora», next to «Bestretes» (issues/469).
//
// The cost/hour of the person's working day (jornada) in the shown year: the
// one covering today in the current year, the last one of a past year, the
// first one of a year to come. A year can have several (a change of hours or
// of salary): `periods` has them all, for the tooltip. A jornada of 0 h or
// without a salary has no cost.

const cost = d => (Number(d.hours) > 0 ? Number(d.costByHour) || 0 : 0)

/**
 * @param dedications the person's jornadas { from, to, hours, costByHour }
 * @param today YYYY-MM-DD
 * @returns { cost, periods: [{ from, to, cost }] }, cost null when there is none
 */
export function yearCostByHour (dedications, year, today) {
  const start = `${year}-01-01`
  const end = `${year}-12-31`
  const periods = (dedications || [])
    .filter(d => d.from && d.from <= end && (!d.to || d.to >= start) && cost(d) > 0)
    .map(d => ({ from: d.from, to: d.to || null, cost: cost(d) }))
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))
  if (!periods.length) return { cost: null, periods }
  const thisYear = String(today).slice(0, 4)
  let period
  if (String(year) === thisYear) period = periods.find(p => p.from <= today && (!p.to || p.to >= today))
  else period = String(year) < thisYear ? periods[periods.length - 1] : periods[0]
  return { cost: period ? period.cost : null, periods }
}
