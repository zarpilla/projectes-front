// The person's calendar events (activities/import-calendar), read a month at a
// time and kept five minutes, and «Afegeix registre» (issues/500). `api` is
// service({ requiresAuth: true }), passed in for the tests
// (tests/unit/calendarEvents500.spec.js).
import { eventKey, eventTimes, eventDedicationType } from '@/domain/calendarEvents.js'
import { saveEntry, carveDay } from '@/service/workdaySlots.js'

const TTL_MS = 5 * 60 * 1000
const cache = new Map()

export function clearEventsCache () {
  cache.clear()
}

/**
 * The events of a person from `from` to `to` (YYYY-MM-DD, both included).
 * fresh: read the calendar again (the API keeps it a few minutes too).
 */
export async function fetchEvents (api, { user, from, to, fresh = false }, now = Date.now()) {
  const key = `${user}|${from}|${to}`
  const hit = cache.get(key)
  if (!fresh && hit && now - hit.at <= TTL_MS) return hit.events
  // the API reads up to the day before `to`
  const until = new Date(`${to}T00:00:00Z`)
  until.setUTCDate(until.getUTCDate() + 1)
  const end = until.toISOString().slice(0, 10)
  const r = await api.get(`activities/import-calendar/${user}?from=${from}&to=${end}${fresh ? '&fresh=1' : ''}`)
  const events = (r.data && r.data.ical) || []
  cache.set(key, { at: now, events })
  return events
}

/**
 * «Afegeix registre»: the event's hours, now: its hours for the project and
 * their slot at the event's time (description: the event's title), linked to
 * the event (uid_ical). Without a project it refuses: the person picks one
 * first, or uses the form. The clocked time without a project of that day
 * gives way to it.
 * A whole-day event has no time: it needs the form. Returns { id, activityId }.
 */
export async function addEventEntry (api, { event, project = null, user }) {
  const times = eventTimes(event)
  if (!times || times.allDay) throw new Error("Un esdeveniment de tot el dia no té hora: afegeix-lo amb «Edita i afegeix»")
  // hours always go to a project (issues/500): without one, the form
  if (!project) throw new Error('Tria el projecte per afegir el registre')
  const uid = eventKey(event)
  const { date, start, end } = times
  const r = await saveEntry(api, {
    date,
    start,
    end,
    hours: (end - start) / 60,
    user,
    project: project.id,
    description: event.summary || '',
    dedication_type: eventDedicationType(event.summary, project),
    uid_ical: uid
  })
  await carveDay(api, { date, start, end, user, except: r.id })
  return { id: r.id, activityId: r.activityId }
}
