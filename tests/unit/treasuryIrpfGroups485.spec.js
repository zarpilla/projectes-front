// Tresoreria (issues/485): the IRPF of the invoices of one model 111
// declaration comes as one line from the API, with the part of each project
// (`project_amounts`). Filtering by projects (issues/416) keeps the line with
// the part of the chosen projects only.
import { describe, it, expect } from 'vitest'
import { projectTreasuryRows } from '@/domain/projectTreasury'

const irpf = {
  type: 'IRPF Factura',
  concept: 'IRPF factures 2026 T3 (3 factures)',
  project_id: 0,
  project_amounts: { 7: -10, 8: -15.25, 0: -2 },
  total_amount: -27.25,
  to: '/irpf?any=2026&trimestre=3'
}
const rows = () => [{ type: 'Inici Any' }, { type: 'Factura', project_id: 7, concept: 'p7', total_amount: 100 }, irpf]

describe('Tresoreria, grouped invoice IRPF and the project filter (issues/485)', () => {
  it('keeps the part of the chosen projects', () => {
    const out = projectTreasuryRows(rows(), new Set([7, 8]))
    expect(out.map(r => r.concept || r.type)).toEqual(['Inici Any', 'p7', 'IRPF factures 2026 T3 (3 factures)'])
    expect(out[2].total_amount).toBe(-25.25)
    expect(out[2].to).toBe('/irpf?any=2026&trimestre=3')
    // the loaded row is not changed
    expect(irpf.total_amount).toBe(-27.25)
  })
  it('leaves it out when none of its projects is chosen', () => {
    expect(projectTreasuryRows(rows(), [9]).map(r => r.type)).toEqual(['Inici Any'])
  })
  it('a line of one project is kept whole, as before', () => {
    const one = { ...irpf, project_id: 8, project_amounts: { 8: -27.25 } }
    expect(projectTreasuryRows([one], 8)[0].total_amount).toBe(-27.25)
  })
})
