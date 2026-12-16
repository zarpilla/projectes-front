// The person's calendar events beside the hours (issues/500), as Toggl Track
// does: Setmana and Dia show them in a lane at the right of each day, Mes in
// each day. A click shows the event and «Afegeix registre», which makes the
// hours and their slot at the event's time, with the project its title names,
// or a slot without a project, linked to the event (uid_ical) all the same.
import moment from 'moment'
import { DAY_END } from '@/domain/hoursCalendar.js'

export const EVENTS_KEY = 'hours-calendar-events'

/** «Calendari» on or off, remembered in the browser; off by default. */
export function readShowEvents () {
  try {
    return localStorage.getItem(EVENTS_KEY) === '1'
  } catch {
    return false
  }
}

export function writeShowEvents (on) {
  try {
    localStorage.setItem(EVENTS_KEY, on ? '1' : '0')
  } catch { /* private window */ }
}

/**
 * Whether the person's calendar can be read: her own iCal, or the entity
 * reads everyone's Google calendar (me.google_calendar).
 */
export function hasCalendar (person, entity) {
  if (entity && entity.google_calendar) return !!person
  return !!(person && typeof person.ical === 'string' && person.ical.startsWith('http'))
}

/**
 * The months that hold these dates: { from, to } (YYYY-MM-DD), the period
 * asked for, so moving a week inside a month reads nothing new.
 */
export function monthsOf (dates) {
  const sorted = [...dates].sort()
  return {
    from: moment(sorted[0]).startOf('month').format('YYYY-MM-DD'),
    to: moment(sorted[sorted.length - 1]).endOf('month').format('YYYY-MM-DD')
  }
}

/**
 * What links hours to an event. The occurrences of an iCal recurring event
 * share their uid: each one is told apart by its day. Google gives each
 * occurrence an id of its own.
 */
export function eventKey (event) {
  if (event.recurringDate && !event.isGoogleCalendar) return `${event.uid}@${event.recurringDate}`
  return event.uid
}

/**
 * { date, start, end } in minutes of the local day, and allDay. An event that
 * goes on to the next day ends at 23:59. null without a start or a length.
 */
export function eventTimes (event) {
  if (!event || !event.start) return null
  const start = moment(event.start)
  if (!start.isValid()) return null
  const date = start.format('YYYY-MM-DD')
  if (event.allDay || event.datetype === 'date') return { date, start: null, end: null, allDay: true }
  const end = moment(event.end)
  const from = start.hours() * 60 + start.minutes()
  let to = end.isValid() ? (end.format('YYYY-MM-DD') > date ? DAY_END : end.hours() * 60 + end.minutes()) : from
  if (to > DAY_END) to = DAY_END
  if (!(to > from)) return null
  return { date, start: from, end: to, allDay: false }
}

/** An event with hours already: some activity or slot holds its key (or, as the
 *  import used to save, its bare uid on that day). */
export function isTaken (event, date, linked) {
  const key = eventKey(event)
  return linked.some(l => l.uid_ical && (l.uid_ical === key || (l.uid_ical === event.uid && l.date === date)))
}

/** An event as the views and the panel show it, or null without a time or a day. */
export function toPending (event, times = eventTimes(event)) {
  if (!times) return null
  return {
    key: eventKey(event),
    event,
    ...times,
    title: event.summary || '(Sense títol)',
    hours: times.allDay ? null : (times.end - times.start) / 60
  }
}

/**
 * The events to show for these dates, without the ones that have hours:
 * [{ key, event, date, start, end, allDay, title, hours }], by day and time.
 * activities and logs: of the person and dates shown, with uid_ical.
 */
export function pendingEvents (events, { dates, activities = [], logs = [] }) {
  const days = new Set(dates)
  const linked = [...activities, ...logs].map(x => ({ uid_ical: x.uid_ical, date: x.date }))
  const out = []
  const seen = new Set()
  for (const event of events || []) {
    const times = eventTimes(event)
    if (!times || !days.has(times.date)) continue
    const key = eventKey(event)
    if (seen.has(key) || isTaken(event, times.date, linked)) continue
    seen.add(key)
    out.push(toPending(event, times))
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) || (a.allDay ? -1 : b.allDay ? 1 : a.start - b.start))
}

const plain = s => (s || '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/**
 * The project an event names in its title, by the rules of «Importa .ics»
 * (DedicationInput.createICalEvents): its first word is a project's name; or
 * «[a-b] …», a project named a, b or with «a-» / «-b» in its name; or «x-y …»,
 * the only project whose name starts with or holds y. One match, or null.
 */
export function matchEventProject (summary, projects) {
  const word = (summary || '').toString().trim().split(' ')[0]
  if (!word) return null
  const list = projects || []
  const named = name => list.filter(p => plain(p.name) === plain(name))
  if (word.startsWith('[') && word.includes(']')) {
    const inner = word.substring(1, word.indexOf(']'))
    const exact = named(inner)
    if (exact.length) return exact[0]
    let found = null
    for (const part of inner.split('-')) {
      if (!part) continue
      const one = named(part)
      if (one.length === 1) {
        found = one[0]
        continue
      }
      const near = list.filter(p => plain(p.name).includes(plain(part) + '-') || plain(p.name).includes('-' + plain(part)))
      if (near.length === 1) found = near[0]
    }
    return found
  }
  const exact = named(word)
  if (exact.length) return exact[0]
  if (!word.includes('-')) return null
  const rest = word.substring(word.indexOf('-') + 1)
  const near = list.filter(p =>
    rest
      ? plain(p.name).startsWith(plain(rest)) || plain(p.name).includes(plain(rest))
      : plain(p.name).startsWith(plain(word))
  )
  return near.length === 1 ? near[0] : null
}

/** «[h1]»…«[h4]» in the title, else the project's own dedication type. */
export function eventDedicationType (summary, project) {
  const lower = (summary || '').toString().toLowerCase()
  for (const n of [1, 2, 3, 4]) if (lower.includes(`[h${n}]`)) return n
  const own = project && project.default_dedication_type
  return own && typeof own === 'object' ? own.id || null : own || null
}

/** «Dimarts 16 de desembre · 9:00 – 10:30 · 1 h 30 min». */
export function eventWhen (pending) {
  const day = moment(pending.date).format('dddd D MMMM')
  if (pending.allDay) return `${day} · tot el dia`
  const hm = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
  const minutes = pending.end - pending.start
  const length = minutes >= 60 ? `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}` : `${minutes} min`
  return `${day} · ${hm(pending.start)} – ${hm(pending.end)} · ${length}`
}

/** The projects hours can be given to, as the hours form lists them. */
export function assignableProjects (projects) {
  return (projects || []).filter(p => p.project_state && p.project_state.can_assign_activities === true && !p.is_mother)
}

/** A link to the event in its calendar, only an https one. */
export function eventLink (event) {
  const url = event && typeof event.url === 'string' ? event.url : ''
  return /^https:\/\//i.test(url) ? url : ''
}
