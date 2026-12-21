// issues/492 — Hores › Mes has the same filters as Setmana / Dia and Registre:
// «Persona», and a ‹ month › navigation with «Avui», «Mes» and «Interval»
// (the two dates it had before); «Any sencer» went, Interval covers it.
import { describe, it, expect, vi } from 'vitest'
import moment from 'moment'
import { periodRange, shiftPeriod, periodLabel, isCurrentPeriod, PERIOD_SCOPES } from '@/domain/hoursPeriod.js'
vi.mock('@/service/index', () => ({ default: () => ({ get: vi.fn(async () => ({ data: [] })) }) }))
import Dedicacio from '@/views/Dedicacio.vue'

const iso = d => moment(d).format('YYYY-MM-DD')
const range = r => [iso(r.date1), iso(r.date2)]

describe('the period of Mes (issues/492)', () => {
  it('a month or a whole year around a date', () => {
    expect(range(periodRange(new Date(2026, 11, 16), 'month'))).toEqual(['2026-12-01', '2026-12-31'])
    expect(range(periodRange(new Date(2026, 1, 10), 'month'))).toEqual(['2026-02-01', '2026-02-28'])
    expect(range(periodRange(new Date(2026, 11, 16), 'year'))).toEqual(['2026-01-01', '2026-12-31'])
  })

  it('‹ › move a month or a year, across the new year', () => {
    expect(range(shiftPeriod(new Date(2026, 11, 1), 'month', 1))).toEqual(['2027-01-01', '2027-01-31'])
    expect(range(shiftPeriod(new Date(2026, 0, 1), 'month', -1))).toEqual(['2025-12-01', '2025-12-31'])
    expect(range(shiftPeriod(new Date(2026, 0, 1), 'year', -1))).toEqual(['2025-01-01', '2025-12-31'])
  })

  it('labels and «Avui»', () => {
    moment.locale('ca')
    expect(periodLabel(new Date(2026, 11, 1), 'month')).toBe('desembre 2026')
    expect(periodLabel(new Date(2026, 0, 1), 'year')).toBe('2026')
    expect(isCurrentPeriod(new Date(2026, 11, 1), 'month', new Date(2026, 11, 16))).toBe(true)
    expect(isCurrentPeriod(new Date(2026, 10, 1), 'month', new Date(2026, 11, 16))).toBe(false)
    expect(isCurrentPeriod(new Date(2026, 0, 1), 'year', new Date(2026, 11, 16))).toBe(true)
    expect(PERIOD_SCOPES.map(s => s.label)).toEqual(['Mes', 'Interval'])
  })

  it('Mes › Any sencer › Interval: the year of the month shown; Interval keeps the dates', () => {
    const vm = { scope: 'month', filters: { date1: new Date(2026, 4, 1), date2: new Date(2026, 4, 31) } }
    for (const k of Object.keys(Dedicacio.methods)) vm[k] = Dedicacio.methods[k].bind(vm)
    const call = (name, ...args) => vm[name](...args)
    call('setScope', 'year')
    expect(vm.scope).toBe('year')
    expect(range(vm.filters)).toEqual(['2026-01-01', '2026-12-31'])
    call('setScope', 'range')
    expect(range(vm.filters)).toEqual(['2026-01-01', '2026-12-31'])
    vm.filters.date1 = new Date(2026, 3, 1); vm.filters.date2 = new Date(2026, 5, 30)
    call('setScope', 'month')
    expect(range(vm.filters)).toEqual(['2026-04-01', '2026-04-30'])
  })

  it('the calendar\'s own arrows bring Mes back to its month', () => {
    const vm = { scope: 'year', filters: { date1: new Date(2026, 0, 1), date2: new Date(2026, 11, 31) } }
    Dedicacio.methods.calendarChanged.call(vm, { year: 2026, month: 3 })
    expect(vm.scope).toBe('month')
    expect(range(vm.filters)).toEqual(['2026-03-01', '2026-03-31'])
  })
})
