import moment from 'moment'

// The table under a project's planning Gantt (issues/464): planned hours and
// their cost per person and year. The API prices the rows (the totals' engine:
// each working day at the jornada covering it); here, what is sent to it and
// how its cells ({ user, year, hours, cost }) become the table.

// the form has days as text, a datepicker's as a Date (local day)
const day = v => (v instanceof Date || moment.isMoment(v) ? moment(v).format('YYYY-MM-DD') : String(v).slice(0, 10))

const idOf = v => (v && typeof v === 'object' ? v.id : v)

/** Every planned hours row of the phases, saved or not, as the API takes them. */
export function planningRows (phases) {
  const rows = []
  for (const phase of phases || []) {
    for (const line of (phase && phase.incomes) || []) {
      for (const h of (line && line.estimated_hours) || []) {
        const user = idOf(h.users_permissions_user)
        if (!user || !h.from || !h.to) continue
        rows.push({ user, from: day(h.from), to: day(h.to), quantity: Number(h.quantity) || 0, quantity_type: h.quantity_type || null })
      }
    }
  }
  return rows
}

/** id → username of the people in the phases, for those no longer in the users list. */
export function planningNames (phases, users) {
  const names = {}
  for (const phase of phases || []) {
    for (const line of (phase && phase.incomes) || []) {
      for (const h of (line && line.estimated_hours) || []) {
        const u = h.users_permissions_user
        if (u && typeof u === 'object' && u.username) names[u.id] = u.username
      }
    }
  }
  for (const u of users || []) names[u.id] = u.username
  return names
}

/**
 * @returns { years: ['2026'], people: [{ user, name, years: { '2026': { hours,
 *   cost } }, hours, cost }], totals: { years, hours, cost } }, people A→Z
 */
export function planningTable (cells, names = {}) {
  const years = [...new Set((cells || []).map(c => String(c.year)))].sort()
  const people = new Map()
  const totals = { years: {}, hours: 0, cost: 0 }
  const add = (target, c) => {
    const y = target.years[c.year] || (target.years[c.year] = { hours: 0, cost: 0 })
    y.hours += c.hours
    y.cost += c.cost
    target.hours += c.hours
    target.cost += c.cost
  }
  for (const c of cells || []) {
    if (!people.has(c.user)) people.set(c.user, { user: c.user, name: names[c.user] || '—', years: {}, hours: 0, cost: 0 })
    add(people.get(c.user), c)
    add(totals, c)
  }
  return {
    years,
    people: [...people.values()].sort((a, b) => a.name.localeCompare(b.name, 'ca', { sensitivity: 'base' })),
    totals
  }
}
