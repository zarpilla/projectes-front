// Informes › Aportacions de capital (issues/486): the contributions to the
// cooperative's capital recorded on the contacts (GET contacts/capital, one row
// per contribution with its contact), added up per person.

const round2 = n => Math.round(n * 100) / 100
const amountOf = r => (r && Number.isFinite(Number(r.amount)) && r.amount !== null && r.amount !== '' ? Number(r.amount) : 0)

/**
 * { total, count, people: [{ contact_id, name, total, last_date, movements }] }:
 * the people by name, their movements oldest first (undated last). With
 * `until` ('YYYY-MM-DD', «Fins a»), only the movements up to that day, so the
 * total is the capital on that date; the undated ones are left out then.
 */
export function capitalReport (rows = [], { until = null } = {}) {
  const map = new Map()
  for (const r of rows || []) {
    if (!r) continue
    if (until && (!r.date || r.date > until)) continue
    if (!map.has(r.contact_id)) {
      map.set(r.contact_id, { contact_id: r.contact_id, name: r.name || r.trade_name || '—', total: 0, last_date: null, movements: [] })
    }
    const p = map.get(r.contact_id)
    p.movements.push({ id: r.id, date: r.date || null, amount: r.amount === null || r.amount === undefined ? null : Number(r.amount), comment: r.comment || null })
    p.total += amountOf(r)
    if (r.date && (!p.last_date || r.date > p.last_date)) p.last_date = r.date
  }
  const people = [...map.values()].map(p => ({
    ...p,
    total: round2(p.total),
    movements: p.movements.sort((a, b) => String(a.date || '9999').localeCompare(String(b.date || '9999')))
  }))
  people.sort((a, b) => String(a.name).localeCompare(String(b.name), 'ca'))
  return {
    total: round2(people.reduce((s, p) => s + p.total, 0)),
    count: people.reduce((s, p) => s + p.movements.length, 0),
    people
  }
}
