// Hours calendar (issues/492): the month view of Hores dedicades with drag and
// drop, the week / day time grid over the workday register, and the one «Hores»
// menu entry that opens the view used last. Pure helpers, tested in
// tests/unit/hoursCalendar.spec.js.
import moment from 'moment'
import { festiveOn, slotMinutes } from '@/domain/workdayLog.js'

// ---- the view remembered in this browser ----------------------------------

export const HOURS_VIEW_KEY = 'hours-view'
export const HOURS_PATH = '/hores'
export const HOURS_VIEWS = [
  { id: 'mes', label: 'Mes', path: '/dedicacio' },
  { id: 'setmana', label: 'Setmana', path: '/hores/setmana' },
  { id: 'dia', label: 'Dia', path: '/hores/dia' },
  { id: 'registre', label: 'Registre', path: '/registre-jornades' }
]
const DEFAULT_VIEW = 'mes'

const storage = () => {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
  } catch {
    return null
  }
}

export const hoursViewOfPath = path => {
  const view = HOURS_VIEWS.find(v => v.path === path)
  return view ? view.id : null
}

export function rememberHoursView (id) {
  const s = storage()
  if (s && HOURS_VIEWS.some(v => v.id === id)) s.setItem(HOURS_VIEW_KEY, id)
}

/** Where «Hores» opens: the view used last in this browser, else the month. */
export function rememberedHoursPath () {
  const s = storage()
  const id = s ? s.getItem(HOURS_VIEW_KEY) : null
  const view = HOURS_VIEWS.find(v => v.id === id) || HOURS_VIEWS.find(v => v.id === DEFAULT_VIEW)
  return view.path
}

// the screens «Hores» stands for in the menu (active state, pinned entries)
export const isHoursScreenPath = path => /^\/(dedicacio|registre-jornades|hores)(\/|$)/.test(path || '')

// ---- times ------------------------------------------------------------------

export const SNAP = 15

/** '09:30:00.000' or '09:30' → 570; null when empty. */
export const timeToMinutes = time => {
  if (!time) return null
  const [h, m] = String(time).split(':')
  const minutes = Number(h) * 60 + Number(m)
  return Number.isNaN(minutes) ? null : minutes
}

// The last minute a slot can reach: the backend refuses «24:00» (Strapi's time
// is 00:00–23:59), so a slot stretched to midnight ends at 23:59.
export const DAY_END = 24 * 60 - 1

/** 570 → '09:30:00.000', the format the workday log stores; never past 23:59. */
export const minutesToTime = minutes => {
  const m = Math.min(Math.max(0, Math.round(minutes)), DAY_END)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00.000`
}

export const minutesLabel = minutes =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`

export const snap = (minutes, step = SNAP) => Math.round(minutes / step) * step

// ---- the grid -----------------------------------------------------------------

export const DEFAULT_RANGE = { start: 7 * 60, end: 20 * 60 }

/** The hours the grid shows: 7–20 h, widened to whole hours around every block. */
export function gridRange (blocks) {
  let { start, end } = DEFAULT_RANGE
  for (const b of blocks) {
    start = Math.min(start, Math.floor(b.start / 60) * 60)
    end = Math.max(end, Math.ceil(b.end / 60) * 60)
  }
  return { start: Math.max(0, start), end: Math.min(24 * 60, end) }
}

/** Monday-first dates of the week of `date` (5 or 7 days), or just that day. */
export function viewDates (date, mode, days = 5) {
  const d = moment(date, 'YYYY-MM-DD')
  if (mode === 'dia') return [d.format('YYYY-MM-DD')]
  const monday = d.clone().isoWeekday(1)
  return Array.from({ length: days }, (_, i) => monday.clone().add(i, 'day').format('YYYY-MM-DD'))
}

/**
 * The slots of the workday register as blocks. A slot still open (entry but
 * no exit) runs until now when it is today, else shows half an hour.
 */
export function slotBlocks (logs, { today, nowMinutes }) {
  return logs
    .filter(l => l.hour_in)
    .map(l => {
      const start = timeToMinutes(l.hour_in)
      let end = timeToMinutes(l.hour_out)
      const open = end === null
      if (open) end = l.date === today ? Math.max(nowMinutes, start + SNAP) : start + 30
      const activity = l.activity && l.activity.id ? l.activity : null
      const project = activity && activity.project ? activity.project : null
      return { id: l.id, date: l.date, start, end: Math.max(end, start + 1), open, activity, project, log: l }
    })
}

/**
 * Side by side when they overlap: each block gets its column and the number
 * of columns of its group.
 */
export function layoutDay (blocks) {
  const sorted = [...blocks].sort((a, b) => a.start - b.start || b.end - a.end)
  const out = new Map()
  let group = []
  let groupEnd = -1
  const close = () => {
    const cols = []
    for (const b of group) {
      let col = cols.findIndex(end => end <= b.start)
      if (col === -1) { col = cols.length; cols.push(b.end) } else cols[col] = b.end
      out.set(b, col)
    }
    for (const b of group) out.set(b, { col: out.get(b), cols: cols.length })
    group = []
  }
  for (const b of sorted) {
    if (group.length && b.start >= groupEnd) close()
    group.push(b)
    groupEnd = Math.max(groupEnd, b.end)
  }
  if (group.length) close()
  return blocks.map(b => ({ ...b, ...out.get(b) }))
}

/** Hours entered without a time: activities that no slot points to. */
export function unslottedActivities (activities, logs) {
  const linked = new Set(logs.map(l => l.activity && l.activity.id).filter(Boolean))
  return activities.filter(a => a.id && !linked.has(a.id))
}

/**
 * Where a block goes while dragged: moved (both ends) or resized from its top
 * or bottom, snapped to 15 minutes, at least 15 minutes long and inside the day.
 */
export function dragTimes ({ start, end }, delta, mode) {
  const length = end - start
  if (mode === 'move') {
    const s = Math.min(Math.max(0, snap(start + delta)), DAY_END - length)
    return { start: s, end: s + length }
  }
  if (mode === 'top') {
    return { start: Math.min(Math.max(0, snap(start + delta)), end - SNAP), end }
  }
  return { start, end: Math.min(DAY_END, Math.max(snap(end + delta), start + SNAP)) }
}

/**
 * A slot with a project placed over clocked time without one takes that time:
 * the free slots it covers are trimmed, split around it or removed, so the
 * clocked total does not count those minutes twice. Open slots are left alone.
 * free: [{ id, start, end }] of the same day. Returns what to change.
 */
export function planCarve (free, start, end) {
  const plan = { updates: [], creates: [], deletes: [] }
  for (const f of free) {
    if (f.end <= start || f.start >= end) continue
    const before = f.start < start ? { start: f.start, end: start } : null
    const after = f.end > end ? { start: end, end: f.end } : null
    if (!before && !after) plan.deletes.push(f.id)
    else {
      const keep = before || after
      plan.updates.push({ id: f.id, ...keep })
      if (before && after) plan.creates.push(after)
    }
  }
  return plan
}

/**
 * Clocked time without a project kept in one piece. Free slots of a day that
 * overlap count the same minutes twice: they are always merged. Slots that only
 * touch (8–13 and 13–17) are two entries of the workday register someone may
 * have meant, so they are merged only when one of them is the slot just moved
 * or saved (`touched` ids): dragging pieces together joins them, the register
 * left alone stays as it was. Merged into the first one.
 * free: [{ id, start, end }] of the same day.
 * Returns { updates: [{ id, start, end }], deletes: [id] }.
 */
export function planMerge (free, touched = []) {
  const plan = { updates: [], deletes: [] }
  const wanted = new Set(touched)
  const sorted = [...free].sort((a, b) => a.start - b.start || a.end - b.end)
  let cur = null
  for (const f of sorted) {
    const overlaps = cur && f.start < cur.end
    const joins = cur && f.start === cur.end && (wanted.has(f.id) || cur.ids.some(id => wanted.has(id)))
    if (overlaps || joins) {
      plan.deletes.push(f.id)
      cur.ids.push(f.id)
      if (f.end > cur.end) {
        cur.end = f.end
        cur.changed = true
      }
      continue
    }
    if (cur && cur.changed) plan.updates.push({ id: cur.id, start: cur.start, end: cur.end })
    cur = { ...f, changed: false, ids: [f.id] }
  }
  if (cur && cur.changed) plan.updates.push({ id: cur.id, start: cur.start, end: cur.end })
  return plan
}

/**
 * A slot without a project given a project for only part of its time (its
 * entry / exit narrowed in the panel): the rest stays clocked without one.
 * Returns the pieces of [old.start, old.end] outside [start, end].
 */
export function remainderPieces (old, start, end) {
  const pieces = []
  if (old.end === null || old.end === undefined) return pieces
  if (start > old.start) pieces.push({ start: old.start, end: Math.min(start, old.end) })
  if (end !== null && end < old.end) pieces.push({ start: Math.max(end, old.start), end: old.end })
  return pieces.filter(p => p.end > p.start)
}

// ---- month view: drag and drop ------------------------------------------------

const isWorkingDay = (date, festives) =>
  moment(date, 'YYYY-MM-DD').isoWeekday() <= 5 && !festiveOn(date, festives)

/** The days after `from` up to `to` (included) that are working days. */
export function repeatDates (from, to, festives = []) {
  const dates = []
  const end = moment(to, 'YYYY-MM-DD')
  for (const d = moment(from, 'YYYY-MM-DD').add(1, 'day'); d.isSameOrBefore(end, 'day'); d.add(1, 'day')) {
    const date = d.format('YYYY-MM-DD')
    if (isWorkingDay(date, festives)) dates.push(date)
  }
  return dates
}

/**
 * What dropping an entry on a day does: move it (plain drag), copy it (with
 * Alt / Ctrl) or repeat it on the following working days (dragged by its
 * handle). Nothing when it lands where it was.
 */
export function dropAction ({ mode, copy, from, to, festives }) {
  if (!from || !to || from === to) return null
  if (mode === 'repeat') {
    if (to < from) return null
    const dates = repeatDates(from, to, festives)
    return dates.length ? { type: 'copy', dates } : null
  }
  return copy ? { type: 'copy', dates: [to] } : { type: 'move', date: to }
}

const relId = rel => (rel && typeof rel === 'object' ? rel.id || null : rel || null)

/** A new activity with the same work as `a`, on `date`. */
export function copyActivityPayload (a, date) {
  const payload = {
    date,
    hours: a.hours,
    description: a.description || '',
    project: relId(a.project),
    users_permissions_user: relId(a.users_permissions_user),
    task: relId(a.task),
    activity_type: relId(a.activity_type),
    dedication_type: relId(a.dedication_type)
  }
  if (a.invoice_hours_price !== undefined && a.invoice_hours_price !== null) payload.invoice_hours_price = a.invoice_hours_price
  return payload
}

// ---- the clock: «Fitxa l'entrada» / «Fitxa la sortida» ------------------------
// One button on the four views (components/HoursClock.vue) for the person
// logged in. It replaces «Comptador» (month view) and «Fitxa l'entrada»
// (register): the running slot of the register is the counter, and a project
// chosen for it makes its time hours dedicated to that project.

// sent on window when the clock opens or closes a slot, so the view reloads
export const HOURS_CLOCK_EVENT = 'hours-clock-changed'

/** The slot of `date` still open (an entry, no exit), the latest one; or null. */
export function openSlotOf (logs, date) {
  const open = (logs || []).filter(l => l.date === date && l.hour_in && !l.hour_out)
  if (!open.length) return null
  return open.reduce((a, b) => (timeToMinutes(b.hour_in) >= timeToMinutes(a.hour_in) ? b : a))
}

/**
 * The slot the clock shows: today's open one, else one left open on an earlier
 * day of `logs` (someone forgot «Fitxa la sortida»), the latest; or null.
 */
export function clockSlotOf (logs, today) {
  const todays = openSlotOf(logs, today)
  if (todays) return todays
  const earlier = (logs || []).filter(l => l.date < today && l.hour_in && !l.hour_out)
  if (!earlier.length) return null
  const last = earlier.map(l => l.date).sort().pop()
  return openSlotOf(earlier, last)
}

/**
 * The exit for a slot clocked out at `now` (minutes): never before its entry.
 * A slot of an earlier day closes at the end of its day (23:59): a slot of the
 * register does not run past midnight; the person corrects it in Registre.
 */
export const clockOutMinutes = (start, now, sameDay = true) => (sameDay ? Math.max(start, now) : DAY_END)

// The exact minutes of a block's slot: its stored times may carry seconds
// (older clock-outs), which the register counts as a fraction of a minute
// (issues/069); the grid draws whole minutes, the totals must not drop them.
export const blockMinutes = b => {
  if (!b || b.open) return 0
  const exact = b.log && b.log.hour_in && b.log.hour_out ? slotMinutes(b.log.hour_in, b.log.hour_out) : null
  return exact !== null && exact >= 0 ? exact : b.end - b.start
}

/**
 * The totals above the grid (issues/492): clocked time, the part of it with a
 * project, and hours to projects. Hours of an activity with a closed slot are
 * the slot's own minutes: its stored hours have two decimals (3,01 h for
 * 3 h 00 min 46 s, 0,33 h for 20 min), so «Fitxat» and «A projectes» differed by
 * a minute with every slot on a project. Hours without a slot count as stored.
 */
export function hoursTotals (blocks, activities) {
  const closed = (blocks || []).filter(b => !b.open)
  const slotOf = new Map(closed.filter(b => b.activity && b.activity.id).map(b => [b.activity.id, b]))
  const clock = closed.reduce((acc, b) => acc + blockMinutes(b), 0)
  const unassigned = closed.filter(b => !b.project).reduce((acc, b) => acc + blockMinutes(b), 0)
  const project = (activities || []).reduce((acc, a) => {
    if (!a.project || !a.project.id) return acc
    const slot = slotOf.get(a.id)
    return acc + (slot ? blockMinutes(slot) : (Number(a.hours) || 0) * 60)
  }, 0)
  return { clock, unassigned, project }
}

/**
 * «Afegeix hores» of Setmana / Dia (issues/492): a new slot of an hour, not
 * saved until «Desa». Today if it is shown (from now, rounded down to the
 * quarter), otherwise the first day shown at 09:00; after any slot with a
 * project (or open) it would overlap, and never past 23:59.
 */
export function newEntrySlot ({ dates, today, nowMinutes, blocks = [] }) {
  const date = dates.includes(today) ? today : dates[0]
  let start = date === today ? Math.floor(nowMinutes / SNAP) * SNAP : 9 * 60
  const busy = blocks.filter(b => b.date === date && (b.project || b.open)).sort((a, b) => a.start - b.start)
  for (const b of busy) {
    if (b.start < start + 60 && b.end > start) start = Math.ceil(b.end / SNAP) * SNAP
  }
  start = Math.min(start, DAY_END - 60)
  return { date, start, end: Math.min(DAY_END, start + 60) }
}

// Hours entered from a calendar event get their slot in the workday register
// from this day on (issues/492): the event's start, as long as the hours
// entered. Older entries stay «Sense hora».
export const EVENT_SLOTS_FROM = '2026-12-01'

/**
 * The slot of hours entered from a calendar event: { date, start, end }
 * (minutes, local time), or null for an all-day event, one before
 * EVENT_SLOTS_FROM or one without a length. `hours` are the hours entered
 * (someone may have changed them); without them, the event's length.
 */
export function eventSlot (event, hours = null) {
  if (!event || !event.start || event.allDay || event.datetype === 'date') return null
  const start = moment(event.start)
  if (!start.isValid()) return null
  const date = start.format('YYYY-MM-DD')
  if (date < EVENT_SLOTS_FROM) return null
  const from = start.hours() * 60 + start.minutes()
  const entered = hours === null || hours === undefined || hours === '' ? NaN : Number(hours)
  const minutes = Number.isNaN(entered) ? moment(event.end).diff(start, 'minutes') : Math.round(entered * 60)
  if (!(minutes > 0)) return null
  return { date, start: from, end: Math.min(DAY_END, from + minutes) }
}

/**
 * Where the floating panel of Mes goes for a day (issues/492): at the right,
 * over Saturday and Sunday, unless the day is one of them; then at the left.
 */
export function panelSide (date) {
  const weekday = date ? moment(date, 'YYYY-MM-DD').isoWeekday() : 1
  return weekday >= 6 ? 'left' : 'right'
}

/**
 * Setmana / Dia: the panel floats at the right of the grid unless it would
 * cover the day it shows; then at the left (issues/492). Rects as from
 * getBoundingClientRect; one day alone (Dia) keeps it at the right.
 */
export function panelSideFor (column, body, panelWidth, alone = false) {
  if (alone || !column || !body) return 'right'
  return column.right > body.right - panelWidth ? 'left' : 'right'
}
