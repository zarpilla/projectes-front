// issues/475 (2026-12-04, Eduxarxa): not everyone's full-time day is 8 h. The
// entity sets its default in Configuració general and, mixed, other schedules
// in Taules auxiliars › «Hores de jornada laboral»; each jornada period keeps
// its full-time hours (8 h for those saved before). The year's hours («Anys»)
// are those of the default day (the user's choice, 2026-12-04).
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/service/index', () => ({ default: () => ({ get: vi.fn() }) }))
import { periodMonthlySalary } from '@/domain/payrollSalary'
import { agreementYear } from '@/domain/agreementHours'
import { fullTimeSettings, yearHoursFor, periodFullTime } from '@/domain/fullTimeHours'
import ModalBoxWorkingDay from '@/components/ModalBoxWorkingDay.vue'
import { ADMIN_TABLE_GROUPS } from '@/service/adminTables'
import { entitySlug } from '@/router/paths'

const weekdays = '7,7,7,7,7,0,0'

describe('full-time hours (issues/475)', () => {
  it('a period saved before is on 8 h; the default comes from Configuració general', () => {
    expect(periodFullTime({ hours: 7 })).toBe(8)
    expect(periodFullTime({ full_time_hours: '7.00' })).toBe(7)
    expect(fullTimeSettings(null)).toEqual({ defaultHours: 8, mixed: false })
    expect(fullTimeSettings({ options: { full_time_hours: 7, full_time_mixed: true } })).toEqual({ defaultHours: 7, mixed: true })
    expect(yearHoursFor(1760, { full_time_hours: 7 }, 8)).toBe(1540)
  })

  it('Bestretes: 7 h a day on a 7 h full-time day is the whole salary', () => {
    expect(periodMonthlySalary({ hours: 7, monthly_salary: 2000, full_time_hours: 7 })).toBe(2000)
    // as before for the periods on 8 h
    expect(periodMonthlySalary({ hours: 7, monthly_salary: 2000 })).toBe(1750)
  })

  it('Hores anuals: 100 % of her own day, the year hours in proportion to the default', () => {
    const periods = [{ from: '2026-01-01', to: '2026-12-31', hours: 7, hoursperday: weekdays, full_time_hours: 7 }]
    const r = agreementYear({ year: 2026, periods, workingHours: 1760, defaultFullTime: 8 })
    expect(r.calc.ratio).toBeCloseTo(1, 10)
    // 1760 × 7/8
    expect(r.agreement.hours).toBeCloseTo(1540, 6)

    // the same person before issues/475 (no full-time hours): 87,5 %, the same conveni hours
    const before = agreementYear({ year: 2026, periods: [{ ...periods[0], full_time_hours: null }], workingHours: 1760 })
    expect(before.calc.ratio).toBeCloseTo(0.875, 10)
    expect(before.agreement.hours).toBeCloseTo(1540, 6)
  })

  it('an entity whose default is 7 h: its Anys hours are those of 7 h', () => {
    const periods = [{ from: '2026-01-01', to: '2026-12-31', hours: 7, hoursperday: weekdays, full_time_hours: 7 }]
    const r = agreementYear({ year: 2026, periods, workingHours: 1540, defaultFullTime: 7 })
    expect(r.agreement.hours).toBeCloseTo(1540, 6)
  })
})

describe('Persones › jornada period (issues/475)', () => {
  const modal = (props) => {
    const c = {
      fullTime: { defaultHours: 8, mixed: true, schedules: [{ id: 3, name: 'Jornada reduïda', hours: '7.00' }] },
      years: [{ year: 2026, working_hours: 1760 }],
      form: { from: new Date(2026, 0, 1), monthly_salary: 2000, quota: 0, pct_quota: 0, full_time_hours: 8, work_schedule: null },
      ...props
    }
    for (const [k, def] of Object.entries(ModalBoxWorkingDay.computed)) {
      if (typeof def === 'function') Object.defineProperty(c, k, { get: () => def.call(c) })
      else Object.defineProperty(c, k, { get: () => def.get.call(c), set: v => def.set.call(c, v) })
    }
    c.calcCostByHour = () => ModalBoxWorkingDay.methods.calcCostByHour.call(c)
    return c
  }

  it('picking a schedule keeps its hours and prices the hour on its share of the year', () => {
    const c = modal()
    expect(c.calcCostByHour()).toBeCloseTo(2000 * 12 / 1760, 6)
    c.scheduleChoice = 3
    expect(c.form.work_schedule).toBe(3)
    expect(c.form.full_time_hours).toBe(7)
    expect(c.form.costByHour).toBeCloseTo(2000 * 12 / 1540, 6)
    c.scheduleChoice = null
    expect(c.form.work_schedule).toBe(null)
    expect(c.form.full_time_hours).toBe(8)
  })

  it('the table is in Taules auxiliars › Calendari at /administracio/jornades-laborals', () => {
    const calendari = ADMIN_TABLE_GROUPS.find(g => g.title === 'Calendari').items.map(t => t.entity)
    expect(calendari).toContain('work-schedule')
    expect(entitySlug('work-schedule')).toBe('jornades-laborals')
  })
})
