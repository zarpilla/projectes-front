// issues/479: Hores anuals shows the whole year as a calendar (a row per month,
// the days lined up by weekday), each day coloured by the holiday or absence
// of Hores dedicades, with the hours registered and the hours worked against
// those of the jornada. It replaces the «Dies de vacances i lliure elecció» table.
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import Buefy from 'buefy'
import { annualCalendar, festiveTypeColors } from '@/domain/annualCalendar.js'

globalThis.ResizeObserver ??= class { observe () {} unobserve () {} disconnect () {} }

const JOEL = { id: 15, username: 'joel' }
const ESTATAL = { id: 1, name: 'Festiu estatal', kind: 'festive', max: 8 }
const LOCAL = { id: 3, name: 'Festiu local', kind: 'festive', personal: true }
const VACANCES = { id: 4, name: 'Vacances', kind: 'absence', max: 23 }
const LLIURE = { id: 9, name: 'Lliure elecció', kind: 'absence' }
const TYPES = [ESTATAL, LOCAL, VACANCES, LLIURE]
const festive = (date, type, user = null) => ({ id: date + type.name, date, festive_type: type, users_permissions_user: user })
const FESTIVES = [
  festive('2026-01-01', VACANCES, JOEL), festive('2026-01-01', ESTATAL), // everyone's wins
  festive('2026-01-06', ESTATAL),
  festive('2026-01-07', VACANCES, JOEL),
  festive('2026-01-08', VACANCES, JOEL),
  festive('2026-01-09', LLIURE, JOEL),
  festive('2026-08-15', ESTATAL) // a Saturday
]
// from February she works Monday to Thursday, 8 h
const PERIODS = [
  { from: '2026-01-01', to: '2026-01-31', hours: 8 },
  { from: '2026-02-01', to: '2026-12-31', hoursperday: '8,8,8,8,0,0,0' }
]
const ACTIVITIES = [
  { date: '2026-01-02', hours: 7.5 },
  { date: '2026-01-05', hours: 9 },
  { date: '2026-01-10', hours: 2 }, // a Saturday
  { date: '2026-02-02', hours: 8 }
]
const run = today => annualCalendar({ year: 2026, periods: PERIODS, festives: FESTIVES, festiveTypes: TYPES, activities: ACTIVITIES, today })
const day = (cal, date) => cal.months[Number(date.slice(5, 7)) - 1].days[Number(date.slice(8, 10)) - 1]

describe('annualCalendar (issues/479)', () => {
  it('lays out the twelve months by weekday, Monday first', () => {
    const cal = run('2026-12-15')
    expect(cal.months.map(m => m.name)).toEqual(['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre'])
    expect(cal.months.map(m => m.days.length)).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])
    // 1/1/2026 is a Thursday, 1/2 a Sunday, 1/6 a Monday
    expect(cal.months[0].offset).toBe(3)
    expect(cal.months[1].offset).toBe(6)
    expect(cal.months[5].offset).toBe(0)
    // no month overflows the 37 columns
    expect(Math.max(...cal.months.map(m => m.offset + m.days.length))).toBeLessThanOrEqual(37)
  })

  it('colours each day by what it is', () => {
    const cal = run('2026-12-15')
    expect(day(cal, '2026-01-01')).toMatchObject({ kind: 'festive', type: 'Festiu estatal' })
    expect(day(cal, '2026-01-07')).toMatchObject({ kind: 'festive', type: 'Vacances' })
    expect(day(cal, '2026-01-09')).toMatchObject({ kind: 'festive', type: 'Lliure elecció' })
    expect(day(cal, '2026-08-15')).toMatchObject({ kind: 'festive', type: 'Festiu estatal' })
    expect(day(cal, '2026-01-02')).toMatchObject({ kind: 'work', jornada: 8, hours: 7.5 })
    expect(day(cal, '2026-01-10')).toMatchObject({ kind: 'off', hours: 2 })
    // the weekly distribution: Fridays have no jornada from February
    expect(day(cal, '2026-02-06')).toMatchObject({ kind: 'off', jornada: 0 })
    expect(day(cal, '2026-02-05')).toMatchObject({ kind: 'work', jornada: 8 })
    // a type's days share its colour, holidays and absences apart
    expect(day(cal, '2026-01-07').color).toBe(day(cal, '2026-01-08').color)
    expect(day(cal, '2026-01-07').color).not.toBe(day(cal, '2026-01-01').color)
  })

  it('marks the days without a jornada period', () => {
    const cal = annualCalendar({ year: 2026, periods: [PERIODS[0]], festives: [], festiveTypes: TYPES, today: '2026-12-15' })
    expect(day(cal, '2026-01-30').kind).toBe('work')
    expect(day(cal, '2026-02-02').kind).toBe('none')
  })

  it('counts the days of each type for the legend, in the order of the types', () => {
    expect(run('2026-12-15').legend).toEqual([
      expect.objectContaining({ name: 'Festiu estatal', kind: 'festive', days: 3 }),
      expect.objectContaining({ name: 'Vacances', kind: 'absence', days: 2 }),
      expect.objectContaining({ name: 'Lliure elecció', kind: 'absence', days: 1 })
    ])
  })

  it('compares the hours worked with the jornada up to today', () => {
    // 2/1 (8) and 5/1 (8) owed, 7.5 + 9 worked
    expect(run('2026-01-05').totals).toEqual({ until: '2026-01-05', worked: 16.5, expected: 16, difference: 0.5 })
    // the Saturday hours count as worked; holidays and absences (6–9/1) owe nothing
    expect(run('2026-01-10').totals).toMatchObject({ worked: 18.5, expected: 16, difference: 2.5 })
    // a past year: the whole of it
    expect(run('2027-03-01').totals.until).toBe('2026-12-31')
    // a future year: nothing to compare yet
    expect(run('2025-06-01').totals).toEqual({ until: null, worked: 0, expected: 0, difference: 0 })
  })

  it('gives warm colours to holidays and cool ones to absences', () => {
    const colors = festiveTypeColors(TYPES)
    expect(new Set(colors.values()).size).toBe(4)
    expect(colors.get('Festiu estatal')).toBe('#FFE066')
    expect(colors.get('Vacances')).toBe('#74C0FC')
  })
})

const get = vi.fn(async url => {
  if (url.startsWith('years')) return { data: [{ year: 2026, working_hours: 1720 }] }
  if (url.startsWith('festive-types')) return { data: TYPES }
  if (url.startsWith('festives')) return { data: FESTIVES }
  if (url.startsWith('daily-dedications')) return { data: PERIODS }
  if (url.startsWith('activities/total-by-day')) return { data: ACTIVITIES }
  return { data: [] }
})
vi.mock('@/service/index', () => ({ default: () => ({ get }) }))
import DedicationSummary from '@/components/DedicationSummary.vue'

describe('Hores anuals › Calendari de l\'any (issues/479)', () => {
  it('replaces the vacation table with the year\'s calendar', async () => {
    const w = mount(DedicationSummary, {
      props: { user: 15, year: 2026 },
      global: { plugins: [Buefy], stubs: { 'b-icon': true, 'router-link': true } }
    })
    await flushPromises()
    await flushPromises()
    expect(w.text()).not.toContain('Dies de vacances i lliure elecció')
    const grid = w.find('table.calendar-grid')
    expect(grid.exists()).toBe(true)
    const rows = grid.findAll('tbody tr')
    expect(rows).toHaveLength(12)
    // every month row fills the 37 columns, after its name
    rows.forEach(r => expect(r.findAll('td')).toHaveLength(37))
    expect(rows[0].find('th').text()).toBe('Gener')
    const vacation = rows[0].find('td[title*="07/01/2026"]')
    expect(vacation.classes()).toContain('is-festive')
    expect(vacation.attributes('title')).toContain('Vacances')
    expect(rows[0].find('td[title*="02/01/2026"] .day-hours').text()).toBe('7,5')
    const legend = w.find('.calendar-legend').text()
    expect(legend).toContain('Vacances 2 dies')
    expect(legend).toContain('Lliure elecció 1 dia')
    expect(w.find('.calendar-totals').text()).toContain('Hores treballades')
  })
})
