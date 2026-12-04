// issues/474 (Eduxarxa): some cooperatives pay 14 payments, not 12.
// Configuració general › «Pagues»: 12 (prorated, as before), 14, or chosen on
// each jornada period of Persones; and the months of the two extra payments
// (June and December). A 14-payment period keeps its 12 monthly advances, each
// of them the base salary, and gets two extra ones, accrued over the 6 months
// up to their month. The same rules as the backend's (projectes-v5
// tests/extra-payments-474.test.js).
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

let PERIODS = []
let ME = {}
let PAYROLLS = []
const get = vi.fn(async url => {
  if (url.startsWith('daily-dedications')) return { data: PERIODS }
  if (url.startsWith('months')) return { data: Array.from({ length: 12 }, (_, i) => ({ id: i + 1, month: i + 1 })) }
  if (url.startsWith('years')) return { data: [{ id: 7, year: 2026, working_hours: 1760 }] }
  if (url === 'me') return { data: ME }
  if (url.startsWith('payrolls')) return { data: PAYROLLS }
  return { data: [] }
})
const post = vi.fn(async (url, data) => ({ data }))
vi.mock('@/service/index', () => ({ default: () => ({ get, post, put: vi.fn(), delete: vi.fn() }) }))

import DedicationSalary from '@/components/DedicationSalary.vue'
import ModalBoxWorkingDay from '@/components/ModalBoxWorkingDay.vue'
import { paymentsSettings, periodPayments, newPeriodPayments, accrualMonths } from '@/domain/payments.js'
import MeForm from '@/components/MeForm.vue'
import { extraPay } from '@/domain/payrollSalary.js'
import { extraPaysText, missingPayrollsText } from '@/domain/payrollSummary.js'
import { monthPayrollRows } from '@/domain/monthPayrolls.js'

const period = (from, to, payments, extra = {}) => ({
  id: from, from, to, hours: 40, hoursperday: '8,8,8,8,8,0,0', monthly_salary: 2000, quota: 300, pct_quota: 0, pct_irpf: 15, pct_other: 0, costByHour: 10, payments, ...extra
})

beforeEach(() => {
  post.mockClear()
  PAYROLLS = []
  ME = { options: { payments_mode: 'fourteen' } }
})

describe('settings', () => {
  it('12 by default, June and December; a new period takes 14 only with «14 pagues»', () => {
    expect(paymentsSettings(null)).toEqual({ mode: 'twelve', months: [6, 12] })
    expect(paymentsSettings({ options: { payments_mode: 'mixed', extra_pay_month_1: 12, extra_pay_month_2: 7 } })).toEqual({ mode: 'mixed', months: [7, 12] })
    expect(periodPayments({})).toBe(12)
    expect(periodPayments({ payments: '14' })).toBe(14)
    expect(newPeriodPayments({ mode: 'fourteen' })).toBe(14)
    expect(newPeriodPayments({ mode: 'mixed' })).toBe(12)
  })
})

describe('the extra payment', () => {
  it('a whole 14-payment half-year is one base salary; part of it, by days', () => {
    const whole = [period('2026-01-01', '2026-12-31', 14)]
    expect(extraPay(2026, 6, whole)).toBeCloseTo(2000, 6)
    expect(extraPay(2026, 12, whole)).toBeCloseTo(2000, 6)
    // from March: 122 of the 181 days January–June
    const fromMarch = [period('2026-03-01', '2026-12-31', 14)]
    expect(extraPay(2026, 6, fromMarch)).toBeCloseTo((2000 * 122) / 181, 6)
    // half-time: half
    expect(extraPay(2026, 12, [period('2026-01-01', '2026-12-31', 14, { hours: 20, hoursperday: '4,4,4,4,4,0,0' })])).toBeCloseTo(1000, 6)
  })

  it('none on 12 payments', () => {
    expect(extraPay(2026, 6, [period('2026-01-01', '2026-12-31', 12)])).toBe(0)
    expect(extraPay(2026, 6, [period('2026-01-01', '2026-12-31')])).toBe(0)
  })
})

const mountSalary = async () => {
  const w = mount(DedicationSalary, {
    props: { user: 5, year: 2026 },
    global: { stubs: { 'b-loading': true, 'b-button': true, 'b-icon': true, 'router-link': { template: '<a><slot /></a>' } } }
  })
  await flushPromises()
  await flushPromises()
  return w
}

// review of issues/474: each extra always took the 6 months before it, so with
// July and December July counted twice and January never; the same month twice
// was one extra a year for 14 salaries in the cost per hour
describe('the months an extra accrues over (review of issues/474)', () => {
  const year = (from = '2026-01-01', to = '2026-12-31') => period(from, to, 14)

  it('from the month after the other extra up to its own, as the backend', () => {
    expect(accrualMonths(6, [6, 12])).toBe(6)
    expect(accrualMonths(12, [6, 12])).toBe(6)
    expect(accrualMonths(7, [7, 12])).toBe(7)
    expect(accrualMonths(12, [7, 12])).toBe(5)
  })

  it('July and December cover the year once', () => {
    expect(extraPay(2026, 7, [year('2026-01-01', '2026-01-31')], [7, 12])).toBeCloseTo((2000 * 31) / 212, 6)
    expect(extraPay(2026, 12, [year('2026-07-01')], [7, 12])).toBeCloseTo(2000, 6)
    expect(extraPay(2026, 7, [year()], [7, 12]) + extraPay(2026, 12, [year()], [7, 12])).toBeCloseTo(4000, 6)
  })

  it('the same month twice is June and December, and Configuració refuses it', () => {
    expect(paymentsSettings({ options: { payments_mode: 'fourteen', extra_pay_month_1: 6, extra_pay_month_2: 6 } }).months).toEqual([6, 12])
    const same = MeForm.computed.sameExtraMonths
    expect(same.call({ paymentsMode: 'fourteen', extraMonth1: 6, extraMonth2: 6 })).toBe(true)
    expect(same.call({ paymentsMode: 'mixed', extraMonth1: 7, extraMonth2: 12 })).toBe(false)
    expect(same.call({ paymentsMode: 'twelve', extraMonth1: 6, extraMonth2: 6 })).toBe(false)
  })

  it('Configuració doesn\'t save the same month twice', async () => {
    const c = { form: { name: 'Coop' }, sameExtraMonths: true, $buefy: { toast: { open: vi.fn() } } }
    await MeForm.methods.submit.call(c)
    expect(c.$buefy.toast.open.mock.calls[0][0].message).toMatch(/mesos diferents/)
  })
})

describe('Bestretes (issues/474)', () => {
  it('adds a «Paga extra» row after June and December, and to «Salari total»', async () => {
    PERIODS = [period('2026-03-01', '2026-12-31', 14)]
    const w = await mountSalary()
    const june = Math.round(((2000 * 122) / 181) * 100) / 100
    expect(w.vm.extras).toEqual({ 6: june, 12: 2000 })
    const keys = w.vm.salaryRows.map(r => r.key + (r.extra ? '+' : ''))
    expect(keys.indexOf('6+')).toBe(keys.indexOf('6') + 1)
    expect(keys.indexOf('12+')).toBe(keys.indexOf('12') + 1)
    const months = Object.values(w.vm.months).reduce((a, m) => a + (m.theoricDays ? m.dailySalary / m.theoricDays : 0), 0)
    expect(w.vm.xsalary).toBeCloseTo(months + june + 2000, 6)
    expect(w.vm.accrualText(6)).toBe('gener a juny')
    expect(w.vm.accrualText(12)).toBe('juliol a desembre')
  })

  it('with July and December, each row accrues since the other extra (review of issues/474)', async () => {
    ME = { options: { payments_mode: 'fourteen', extra_pay_month_1: 7, extra_pay_month_2: 12 } }
    PERIODS = [period('2026-07-01', '2026-12-31', 14)]
    const w = await mountSalary()
    expect(w.vm.extras).toEqual({ 7: Math.round(((2000 * 31) / 212) * 100) / 100, 12: 2000 })
    expect(w.vm.accrualText(7)).toBe('gener a juliol')
    expect(w.vm.accrualText(12)).toBe('agost a desembre')
  })

  it('none for a 12-payment person', async () => {
    PERIODS = [period('2026-01-01', '2026-12-31', 12)]
    const w = await mountSalary()
    expect(w.vm.extras).toEqual({})
    expect(w.vm.salaryRows.some(r => r.extra)).toBe(false)
  })

  it('the extra and the advance of June are two payrolls; the extra has no fixed quota', async () => {
    PERIODS = [period('2026-01-01', '2026-12-31', 14)]
    PAYROLLS = [{ id: 1, year: { id: 7 }, month: { id: 6 }, users_permissions_user: { id: 5 }, total_base: 2000, extra: false }]
    const w = await mountSalary()
    expect(w.text()).toContain('Paga extra')
    expect(w.text()).toContain('Meritada de gener a juny')
    expect(w.vm.payrollOf('6', false).id).toBe(1)
    expect(w.vm.payrollOf('6', true)).toBeUndefined()
    await w.vm.createPayroll('6', '2000.00', true)
    const [, payroll] = post.mock.calls.find(c => c[0] === 'payrolls')
    expect(payroll.extra).toBe(true)
    expect(payroll.ss_base).toBe(0)
    expect(payroll.irpf_base).toBeCloseTo(300, 6)
  })
})

describe('the jornada period (Persones)', () => {
  const ctx = (form, payments) => ({
    form: { from: new Date(2026, 0, 1), monthly_salary: 2000, quota: 300, pct_quota: 0, full_time_hours: 8, ...form },
    years: [{ year: 2026, working_hours: 1760 }],
    fullTime: { defaultHours: 8, mixed: false, schedules: [] },
    payments,
    get formFullTime() { return 8 }
  })

  it('the cost per hour counts 14 salaries and 12 fixed quotas', () => {
    const twelve = ModalBoxWorkingDay.methods.calcCostByHour.call(ctx({ payments: 12 }))
    const fourteen = ModalBoxWorkingDay.methods.calcCostByHour.call(ctx({ payments: 14 }))
    expect(twelve).toBeCloseTo((2300 * 12) / 1760, 6)
    expect(fourteen).toBeCloseTo((2000 * 14 + 300 * 12) / 1760, 6)
  })

  it("a new period, from the person's row or dragged on the chart, takes the entity's payments and full-time day", () => {
    const c = {
      ...ctx({}, { mode: 'fourteen', months: [6, 12] }),
      fullTime: { defaultHours: 7, mixed: false, schedules: [] },
      quotes: { id: 0 },
      dedicationObject: { _dedication: { from: '2026-03-01', to: '2026-12-31', users_permissions_user: { id: 5, username: 'Anna' } } },
      setQuotes: () => {},
      calcCostByHour: () => 0
    }
    ModalBoxWorkingDay.methods.show.call(c)
    expect(c.form.payments).toBe(14)
    expect(c.form.full_time_hours).toBe(7)
    // an existing one keeps its own
    c.dedicationObject = { _dedication: { id: 3, from: '2026-01-01', to: '2026-12-31', full_time_hours: 8 } }
    ModalBoxWorkingDay.methods.show.call(c)
    expect(c.form.payments).toBe(12)
    expect(c.form.full_time_hours).toBe(8)
  })

  it('«Pagues» shows with 14 or per person, or on a 14-payment period', () => {
    const show = ModalBoxWorkingDay.computed.showPayments
    expect(show.call(ctx({ payments: 12 }, { mode: 'twelve' }))).toBe(false)
    expect(show.call(ctx({ payments: 14 }, { mode: 'twelve' }))).toBe(true)
    expect(show.call(ctx({ payments: 12 }, { mode: 'mixed' }))).toBe(true)
  })
})

describe('«Crear bestretes» and the month list', () => {
  it('counts the extras apart from the 12 advances', () => {
    const info = { created: 12, existing: 0, extraCreated: 2, extraExisting: 0 }
    expect(missingPayrollsText(info)).toBe('')
    expect(extraPaysText(info)).toBe('+ 2 pagues extres')
    expect(extraPaysText({ created: 12 })).toBe('')
  })

  it('the month list marks the extra, after the advance', () => {
    const p = (id, extra) => ({ id, extra, year: { year: 2026 }, month: { month: 6 }, users_permissions_user: { username: 'Anna' }, total: 1 })
    const rows = monthPayrollRows([p(2, true), p(1, false)], 2026, 6)
    expect(rows.map(r => [r.id, r.extra])).toEqual([[1, false], [2, true]])
  })
})
