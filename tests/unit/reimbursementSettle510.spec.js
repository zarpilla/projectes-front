// issues/510: ticking a pending «Reemborsament a <persona>» line in Tresoreria
// reimburses its documents: the settle request carries them.
import { describe, it, expect, vi } from 'vitest'

const post = vi.fn()
vi.mock('@/service/index', () => ({ default: () => ({ post }) }))
import { settleRow, validationAction } from '@/domain/treasuryValidation'

describe('settling a reimbursement line (issues/510)', () => {
  it('sends the documents of the line; a document line as before', async () => {
    post.mockResolvedValue({ data: { paid: true } })
    const settle = { kind: 'reimbursement', id: 'received-invoices.1', documents: [{ kind: 'received-invoices', id: 1 }, { kind: 'received-expenses', id: 3 }] }
    expect(validationAction({ settle, is_validated: false })).toBe('settle')
    await settleRow({ settle }, '2026-04-02')
    expect(post).toHaveBeenLastCalledWith('treasury-validations/settle', {
      entity_type: 'reimbursement',
      entity_id: 'received-invoices.1',
      date: '2026-04-02',
      documents: settle.documents
    })
    await settleRow({ settle: { kind: 'received-invoices', id: 7 } }, '2026-04-02')
    expect(post).toHaveBeenLastCalledWith('treasury-validations/settle', { entity_type: 'received-invoices', entity_id: 7, date: '2026-04-02' })
  })
})
