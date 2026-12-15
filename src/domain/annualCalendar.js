// Hores anuals › «Calendari de l'any» (issues/479): the whole year of one person
// at a glance, as the Excel calendars people keep — a row per month, the days
// lined up by weekday, each coloured by what it is (a holiday or absence of
// Hores dedicades, a day without jornada, a working day) with the hours
// registered on it, and the hours worked against those of the jornada.
// Same rules as the rest of the page: the festive that counts on a date is the
// one for everyone first (issues/246), the jornada of a day comes from its
// period's weekly distribution (issues/238).
import { yearDates, personOf } from './agreementHours'
import { periodHours } from './workdayLog'

const MONTHS = ['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre']
export const WEEKDAYS = ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg']

// Soft tones that match the app (redesign palette) and keep its dark text
// readable. Holidays take muted ochres, absences the app's soft green and blue
// first, so the two families read apart whatever names a tenant gives its types.
const FESTIVE_COLORS = ['#F2DFA7', '#EAC9A0', '#E3D3B0', '#F1E6C8', '#EDD5C5', '#DCCB9A']
const ABSENCE_COLORS = ['#BFE3DA', '#C9DCF2', '#DAD3EE', '#D3E5C4', '#C6DEE3', '#E9D3DC', '#CBE7D3', '#D9E2E5']

const isAbsence = type => type && type.kind === 'absence'

/** One colour per festive type, in the order of the types: holidays warm, absences cool. */
export function festiveTypeColors (festiveTypes = []) {
  const colors = new Map()
  let festive = 0
  let absence = 0
  for (const ft of festiveTypes) {
    if (!ft || colors.has(ft.name)) continue
    colors.set(ft.name, isAbsence(ft)
      ? ABSENCE_COLORS[absence++ % ABSENCE_COLORS.length]
      : FESTIVE_COLORS[festive++ % FESTIVE_COLORS.length])
  }
  return colors
}

const round2 = n => Math.round(n * 100) / 100

/**
 * - periods: her jornada periods (daily-dedications)
 * - festives: the year's festives for everyone and hers
 * - festiveTypes: [{ name, kind }], their order gives the colours and the legend
 * - activities: hours by day ({ date, hours }, activities/total-by-day)
 * - today: 'YYYY-MM-DD'; the hours worked are compared with the jornada up to
 *   today in the current year, the whole year in a past one, not at all in a
 *   future one
 *
 * Each day has `kind`: 'festive' (a holiday or an absence, `type` is its name),
 * 'off' (no jornada hours: weekends, or a 0 of the weekly distribution),
 * 'work', or 'none' (no jornada period that day).
 */
export function annualCalendar ({ year, periods = [], festives = [], festiveTypes = [], activities = [], today = '' }) {
  const colors = festiveTypeColors(festiveTypes)
  const byDate = new Map()
  for (const f of festives || []) {
    const current = byDate.get(f.date)
    if (!current || (personOf(current) && !personOf(f))) byDate.set(f.date, f)
  }
  const hoursByDate = new Map()
  for (const a of activities || []) {
    hoursByDate.set(a.date, (hoursByDate.get(a.date) || 0) + (Number(a.hours) || 0))
  }

  const end = `${year}-12-31`
  const until = today >= end ? end : today
  const counts = new Map()
  let worked = 0
  let expected = 0
  const months = MONTHS.map((name, i) => ({ month: i + 1, name, offset: 0, days: [] }))

  for (const { date, day } of yearDates(year)) {
    const month = months[Number(date.slice(5, 7)) - 1]
    if (!month.days.length) month.offset = (day + 6) % 7 // Monday first
    const festive = byDate.get(date) || null
    const period = periods.find(p => date >= p.from && date <= p.to) || null
    const jornada = period ? periodHours(period, date, day) : 0
    const hours = round2(hoursByDate.get(date) || 0)
    const type = festive && festive.festive_type ? festive.festive_type.name : null

    let kind = 'work'
    if (festive) kind = 'festive'
    else if (!period) kind = 'none'
    else if (!jornada) kind = 'off'

    if (kind === 'festive') counts.set(type, (counts.get(type) || 0) + 1)
    const owed = kind === 'work' ? jornada : 0
    if (date <= until) {
      worked += hours
      expected += owed
    }

    month.days.push({
      date,
      day: Number(date.slice(8, 10)),
      weekday: (day + 6) % 7,
      kind,
      type,
      color: type ? colors.get(type) || '#E3E8E9' : null,
      hours,
      jornada: owed
    })
  }

  // the types in the legend: those of the tenant, then any other found on a day
  const legend = festiveTypes
    .filter(ft => ft && counts.has(ft.name))
    .map(ft => ({ name: ft.name, kind: isAbsence(ft) ? 'absence' : 'festive', color: colors.get(ft.name), days: counts.get(ft.name) }))
  for (const [name, days] of counts) {
    if (!legend.some(l => l.name === name)) legend.push({ name: name || 'Sense tipus', kind: 'festive', color: '#E3E8E9', days })
  }

  return {
    months,
    legend,
    totals: {
      until: until && until >= `${year}-01-01` ? until : null,
      worked: round2(worked),
      expected: round2(expected),
      difference: round2(worked - expected)
    }
  }
}
