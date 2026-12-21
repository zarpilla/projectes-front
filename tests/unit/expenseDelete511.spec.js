// issues/511: received invoices and other expenses (diets included) can be
// deleted until paid, settled (IVA/IRPF «Salda») or locked; one at zero even if
// it was marked paid. The API checks the same and also Tresoreria validations
// and filed VAT returns.
import { describe, it, expect } from 'vitest'
import { deleteBlocker, isZeroDocument, DELETABLE_TYPES } from '@/domain/expenseDelete'

describe('deleting an expense (issues/511)', () => {
  it('offers it on received invoices and other expenses only', () => {
    expect(DELETABLE_TYPES).toEqual(['received-invoices', 'received-expenses'])
  })

  it('allows an unpaid one without VAT/IRPF settled', () => {
    expect(deleteBlocker({ total: 40, paid: false })).toBe('')
  })

  it('allows a diet left at zero even if marked paid', () => {
    expect(isZeroDocument({ total: 0, total_vat: '0.00', total_irpf: null })).toBe(true)
    expect(deleteBlocker({ total: 0, paid: true, paid_date: '2026-03-01' })).toBe('')
  })

  it.each([
    [{ total: 40, paid: true }, 'està pagada o té pagaments'],
    [{ total: 40, partial_payments: [{ id: 'a', amount: 5 }] }, 'està pagada o té pagaments'],
    [{ total: 40, partial_payments: '[{"id":"a","amount":5}]' }, 'està pagada o té pagaments'],
    [{ total: 121, total_vat: 21, vat_paid_date: '2026-04-20' }, "té l'IVA saldat"],
    [{ total: 85, total_irpf: -15, irpf_paid_date: '2026-04-20' }, "té l'IRPF saldat"],
    [{ total: 0, updatable: false }, 'té «Modificable» desactivat'],
  ])('refuses %o', (doc, reason) => {
    expect(deleteBlocker(doc)).toContain(reason)
    expect(deleteBlocker(doc)).toMatch(/^No es pot esborrar: /)
  })

  it('lists every reason', () => {
    expect(deleteBlocker({ total: 40, paid: true, vat_paid_date: '2026-04-20' }))
      .toBe("No es pot esborrar: està pagada o té pagaments, té l'IVA saldat.")
  })
})
