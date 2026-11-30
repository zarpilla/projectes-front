// Bestretes: the net is dated by «Pagament» (issues/466)
import { describe, it, expect } from 'vitest'
import { netDateFollowsPayment } from '@/domain/payrollForm.js'
import { setPaid, setPaidDate } from '@/domain/documentDates.js'

const day = s => new Date(`${s}T00:00:00`)

describe('netDateFollowsPayment', () => {
  it('takes the date of «Pagament» when it is ticked or changed', () => {
    const form = { paid: false, paid_date: null, net_date: day('2026-03-31') }
    expect(netDateFollowsPayment(setPaid(form, true, day('2026-04-02'))).net_date).toEqual(day('2026-04-02'))
    expect(netDateFollowsPayment(setPaidDate(form, day('2026-04-07'))).net_date).toEqual(day('2026-04-07'))
  })
  it('keeps it when unticked or paid in several goes', () => {
    const form = { paid: true, paid_date: day('2026-04-07'), net_date: day('2026-04-07') }
    expect(netDateFollowsPayment(setPaid(form, false)).net_date).toEqual(day('2026-04-07'))
    const parts = { paid: true, paid_date: day('2026-04-07'), net_date: day('2026-03-31'), partial_payments: [{ date: day('2026-04-07'), amount: 1 }] }
    expect(netDateFollowsPayment(parts).net_date).toEqual(day('2026-03-31'))
  })
})
