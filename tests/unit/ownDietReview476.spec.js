// Review of issues/476: a worker's own diet. The API now keeps it only hers to
// read once the office has paid it, even in part (issues/412), or locked it
// («Modificable» off), and puts a new diet in the series of its year. The form
// says so: a «Dieta tancada» notice without the save bar, and the series as
// the API sets it.
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/service/index', () => ({ default: () => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }) }))
import DocumentForm from '@/components/DocumentForm.vue'
import { isDietClosed, dietSerialId } from '@/domain/ownDiet'

const SERIES = [
  { id: 7, name: '2026', rectificative: false },
  { id: 8, name: '2025', rectificative: false },
  { id: 13, name: 'R2026', rectificative: true },
  { id: 14, name: 'Dietes', rectificative: false }
]

describe('her diet once the office has it (review of issues/476)', () => {
  it('is closed when paid, paid in part or locked', () => {
    expect(isDietClosed({ paid: false, updatable: true, partial_payments: [] })).toBe(false)
    expect(isDietClosed({})).toBe(false)
    expect(isDietClosed({ paid: true })).toBe(true)
    expect(isDietClosed({ paid_date: '2026-03-20' })).toBe(true)
    expect(isDietClosed({ partial_payments: [{ id: 'a', date: '2026-03-20', amount: 10 }] })).toBe(true)
    expect(isDietClosed({ partial_payments: '[{"id":"a","date":"2026-03-20","amount":10}]' })).toBe(true)
    expect(isDietClosed({ partial_payments: 'junk' })).toBe(false)
    expect(isDietClosed({ updatable: false })).toBe(true)
  })

  const form = (props) => {
    const c = { type: 'received-expenses', worker: true, ...props }
    for (const k of ['dietWorker', 'dietClosed', 'canSave']) {
      Object.defineProperty(c, k, { get: () => DocumentForm.computed[k].call(c) })
    }
    return c
  }

  it('hides the save bar of her closed diet', () => {
    expect(form({ form: { id: 5, paid: false } }).canSave).toBe(true)
    const partly = form({ form: { id: 5, partial_payments: [{ id: 'a', date: '2026-03-20', amount: 10 }] } })
    expect(partly.dietClosed).toBe(true)
    expect(partly.canSave).toBe(false)
    expect(form({ form: { id: 5, updatable: false } }).canSave).toBe(false)
    // a new diet, and the office's own form, as before
    expect(form({ form: { id: 0, updatable: false } }).canSave).toBe(true)
    expect(form({ worker: false, form: { id: 5, paid: true, projects: [{ id: 9 }] } }).canSave).toBe(true)
  })

  it('shows the «Dieta tancada» notice', () => {
    const source = DocumentForm.render ? String(DocumentForm.render) : ''
    expect(source).toContain('Dieta tancada')
  })
})

describe('the series of her new diet (review of issues/476)', () => {
  it('is the one of its year, as the API sets it', () => {
    expect(dietSerialId(SERIES, new Date(2026, 1, 1), 13)).toBe(7)
    expect(dietSerialId(SERIES, '2025-12-30', 7)).toBe(8)
    expect(dietSerialId(SERIES, '2024-05-01', { id: 14 })).toBe(14)
    expect(dietSerialId(SERIES, '2024-05-01', 13)).toBe(null)
    expect(dietSerialId([], '2024-05-01', 7)).toBe(null)
  })

  it('is set on saving a new diet of hers', async () => {
    const c = {
      type: 'received-expenses',
      dietWorker: true,
      series: SERIES,
      user: { id: 1 },
      form: { id: 0, emitted: new Date(2025, 11, 30), serial: 7, projects: [], lines: [] },
      $buefy: { snackbar: { open: vi.fn() } }
    }
    await DocumentForm.methods.submit.call(c)
    // stopped for the missing project, with the series of 2025
    expect(c.$buefy.snackbar.open).toHaveBeenCalled()
    expect(c.form.serial).toBe(8)
  })
})
