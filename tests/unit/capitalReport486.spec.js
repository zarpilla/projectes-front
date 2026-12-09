// Informes › Aportacions de capital (issues/486): the total of the cooperative's
// capital and, per person, her movements (date and amount).
import { describe, it, expect } from 'vitest'
import { capitalReport } from '@/domain/capitalReport'

const rows = [
  { contact_id: 7, name: 'Pau Serra', id: 3, date: '2026-02-17', amount: 300, comment: null },
  { contact_id: 4, name: 'Anna Puig', id: 1, date: '2025-01-01', amount: 300, comment: null },
  { contact_id: 4, name: 'Anna Puig', id: 2, date: '2026-06-30', amount: -100.5, comment: 'Retorn parcial' },
  { contact_id: 4, name: 'Anna Puig', id: 4, date: '2024-03-01', amount: 150, comment: null },
  { contact_id: 9, name: 'Èlia Roca', id: 5, date: null, amount: 50, comment: 'Sense data' },
  { contact_id: 9, name: 'Èlia Roca', id: 6, date: '2026-01-10', amount: null, comment: 'Sense import' }
]

describe('capital contributions report (issues/486)', () => {
  it('adds up everything and per person, the people by name and their movements oldest first', () => {
    const r = capitalReport(rows)
    expect(r.total).toBe(699.5)
    expect(r.count).toBe(6)
    expect(r.people.map(p => [p.name, p.total, p.last_date])).toEqual([
      ['Anna Puig', 349.5, '2026-06-30'],
      ['Èlia Roca', 50, '2026-01-10'],
      ['Pau Serra', 300, '2026-02-17']
    ])
    expect(r.people[0].movements.map(m => m.id)).toEqual([4, 1, 2])
    expect(r.people[1].movements.map(m => m.id)).toEqual([6, 5])
  })

  it('«Fins a» gives the capital on a date: later and undated movements left out', () => {
    const r = capitalReport(rows, { until: '2025-12-31' })
    expect(r.total).toBe(450)
    expect(r.people.map(p => p.name)).toEqual(['Anna Puig'])
  })

  it('is empty without contributions', () => {
    expect(capitalReport([])).toEqual({ total: 0, count: 0, people: [] })
  })
})
