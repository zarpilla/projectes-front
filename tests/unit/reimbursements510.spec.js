// issues/510: a member or worker pays a received invoice or expense of the
// cooperative with her own money. «Pagat per» on the document; Tresoreria ›
// Reemborsaments lists what is owed to each person (her diets too) and marks it
// reimbursed on a date and account, or «dins de la nòmina».
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import Buefy from 'buefy'
import Tresoreria from '@/views/Tresoreria.vue'
import {
  setPaidBy, paidByUserId, reimbursementLabel, payers, peopleFilter, groupByPerson, markPayload, exportRows, EXPORT_FIELDS
} from '@/domain/reimbursements'
import { documentPayload } from '@/domain/documentPayload'

describe('«Pagat per» in the form (issues/510)', () => {
  it('choosing a person: paid, on the payment date or the document date, without partial payments', () => {
    const emitted = new Date(2026, 2, 2)
    const form = setPaidBy({ paid: false, paid_date: null, emitted, partial_payments: [{ id: 'a' }] }, 7)
    expect(form).toMatchObject({ paid_by_user: 7, paid: true, paid_date: emitted, partial_payments: [] })
    const paidOn = new Date(2026, 2, 4)
    expect(setPaidBy({ paid: true, paid_date: paidOn, emitted }, '8').paid_date).toBe(paidOn)
    const today = new Date(2026, 5, 1)
    expect(setPaidBy({}, 7, today).paid_date).toBe(today)
  })

  it('choosing the cooperative leaves the payment as it was', () => {
    expect(setPaidBy({ paid: false, paid_date: null, paid_by_user: 7 }, null)).toEqual({ paid: false, paid_date: null, paid_by_user: null })
  })

  it('reads the API\'s user or an id; labels the reimbursement', () => {
    expect(paidByUserId({ id: 7, username: 'anna' })).toBe(7)
    expect(paidByUserId('')).toBeNull()
    expect(reimbursementLabel({ paid_by_user: null })).toBeNull()
    expect(reimbursementLabel({ paid_by_user: { id: 7 } })).toBe('Pendent de reemborsar')
    expect(reimbursementLabel({ paid_by_user: 7, reimbursed_date: '2026-03-31', reimbursed_in_payroll: true })).toBe('Reemborsat el 31/03/2026 (amb la nòmina)')
  })

  it('offers the users not blocked nor hidden, by name; the one chosen stays', () => {
    const users = [{ id: 2, username: 'pere' }, { id: 1, username: 'Anna' }, { id: 3, username: 'old', blocked: true }, { id: 4, username: 'tech', hidden: true }]
    expect(payers(users)).toEqual([
      { id: 1, name: 'Anna' },
      { id: 2, name: 'pere' }
    ])
    expect(payers(users, 3).map(u => u.id)).toEqual([1, 3, 2])
  })

  it('the people filter keeps anyone owed something, even if she left', () => {
    const users = [{ id: 1, username: 'Anna' }, { id: 3, username: 'old', blocked: true }]
    expect(peopleFilter(users, [{ user: { id: 3, name: 'old' } }, { user: { id: 1, name: 'Anna' } }])).toEqual([
      { id: 1, name: 'Anna' },
      { id: 3, name: 'old' }
    ])
  })

  it('saves the person as an id and never the reimbursement, which is Tresoreria\'s', () => {
    const payload = documentPayload({
      id: 5,
      paid_by_user: { id: 7, username: 'anna', email: 'a@x' },
      reimbursed_date: '2026-03-31',
      reimbursed_bank_account: { id: 9, name: 'Caixa' },
      reimbursed_in_payroll: false
    })
    expect(payload).toEqual({ id: 5, paid_by_user: 7 })
    expect(documentPayload({ id: 6, paid_by_user: null })).toEqual({ id: 6, paid_by_user: null })
  })
})

const rows = [
  { kind: 'received-invoices', id: 1, user: { id: 7, name: 'anna' }, amount: 100, reimbursed: false, code: 'F1', contact: 'Renfe', concept: 'Bitllet', paid_on: '2026-03-04' },
  { kind: 'received-expenses', id: 4, diet: true, user: { id: 7, name: 'anna' }, amount: 20, reimbursed: false, code: 'D4', paid_on: '2026-03-15' },
  { kind: 'received-invoices', id: 2, user: { id: 8, name: 'pere' }, amount: 50.5, reimbursed: true, reimbursed_date: '2026-04-30', reimbursed_in_payroll: true, code: 'F2', paid_on: '2026-04-02' }
]

describe('«Reemborsaments» (issues/510)', () => {
  it('totals per person', () => {
    expect(groupByPerson(rows).map(g => [g.user.name, g.rows.length, g.pending, g.reimbursed])).toEqual([
      ['anna', 2, 120, 0],
      ['pere', 1, 0, 50.5]
    ])
  })

  it('marks the rows ticked on a date and account; in the payroll, without account', () => {
    expect(markPayload(rows.slice(0, 2), { date: new Date(2026, 2, 31), bankAccount: 9 })).toEqual({
      documents: [{ kind: 'received-invoices', id: 1 }, { kind: 'received-expenses', id: 4 }],
      date: '2026-03-31',
      bank_account: 9,
      in_payroll: false
    })
    expect(markPayload(rows.slice(0, 1), { date: '2026-03-31', bankAccount: 9, inPayroll: true })).toMatchObject({ bank_account: null, in_payroll: true })
  })

  it('exports one line per document', () => {
    const out = exportRows(rows)
    expect(out[1]).toMatchObject({ persona: 'anna', tipus: 'Dieta', document: 'D4', import: 20, estat: 'Pendent' })
    expect(out[2]).toMatchObject({ tipus: 'Factura', estat: 'Reemborsat', data_reemborsament: '2026-04-30', amb_la_nomina: 'Sí' })
    expect(Object.values(EXPORT_FIELDS).every(k => k in out[0])).toBe(true)
  })

  it('is a tab of Tresoreria (?pestanya=reemborsaments)', async () => {
    const replace = vi.fn()
    const w = mount(Tresoreria, {
      global: {
        plugins: [Buefy],
        mocks: { $route: { query: { pestanya: 'reemborsaments', persona: '7' } }, $router: { replace } },
        stubs: {
          'title-bar': { props: ['titleStack', 'subtitle'], template: '<h1>{{ titleStack.join(" / ") }}</h1>' },
          'tresoreria-table': { template: '<div class="treasury-stub" />' },
          'bank-reconciliation': { template: '<div class="recon-stub" />' },
          'reimbursements-table': { template: '<div class="reimb-stub" />' }
        }
      }
    })
    await flushPromises()
    expect(w.find('.reimb-stub').exists()).toBe(true)
    expect(w.find('.treasury-stub').exists()).toBe(false)
    expect(w.find('h1').text()).toBe('Diners / Tresoreria / Reemborsaments')
    await w.findAll('.treasury-tabs button')[0].trigger('click')
    expect(replace).toHaveBeenCalledWith({ query: {} })
  })
})
