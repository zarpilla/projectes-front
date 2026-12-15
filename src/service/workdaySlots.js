// Saving a slot of the workday register from the hours calendar (issues/492).
// One slot = one activity: a slot with a project has its activity (date,
// hours = exit − entry, project, description); without a project it has none.
// The same rule as JornadaDiaria.projectChanged, for the calendar's drags.
// `api` is service({ requiresAuth: true }), passed in for the tests
// (tests/unit/workdaySlots.spec.js).
import { slotActivityHours } from '@/domain/workdayLog.js'
import { minutesToTime, planCarve, planMerge, clockOutMinutes, DAY_END } from '@/domain/hoursCalendar.js'

/**
 * slot: { id?, date, start, end (minutes), user, project (id|null),
 *         description, activityId (id|null), dedication_type?, activity_type?, task? }
 * Returns { id, activityId }.
 */
export async function saveSlot (api, slot) {
  const hourIn = minutesToTime(slot.start)
  const hourOut = slot.end === null || slot.end === undefined ? null : minutesToTime(slot.end)
  let activityId = slot.activityId || null

  if (slot.project) {
    const hours = slotActivityHours(hourIn, hourOut)
    if (hours === null) throw new Error("La sortida és abans de l'entrada")
    const activity = {
      hours,
      date: slot.date,
      users_permissions_user: slot.user,
      project: slot.project,
      description: slot.description || ''
    }
    // Tipus dedicació, Funció and Tasca, as in the month view's form; left out
    // (unchanged) when a drag moves the slot
    for (const key of ['dedication_type', 'activity_type', 'task']) {
      if (slot[key] !== undefined) activity[key] = slot[key] || null
    }
    if (activityId) {
      await api.put(`activities/${activityId}`, activity)
    } else {
      activityId = (await api.post('activities', activity)).data.id
    }
  } else if (activityId) {
    await api.delete(`activities/${activityId}`)
    activityId = null
  }

  const log = {
    date: slot.date,
    hour_in: hourIn,
    hour_out: hourOut,
    users_permissions_user: slot.user,
    activity: activityId
  }
  let id = slot.id
  if (id) {
    await api.put(`workday-logs/${id}`, log)
  } else {
    id = (await api.post('workday-logs', log)).data.id
  }
  return { id, activityId }
}

/**
 * Makes room for a slot in the clocked time without a project of its day
 * (planCarve). free: [{ id, start, end }], the slot itself left out.
 */
export async function carveFreeSlots (api, free, { date, start, end, user }) {
  const plan = planCarve(free, start, end)
  for (const u of plan.updates) {
    await api.put(`workday-logs/${u.id}`, { date, hour_in: minutesToTime(u.start), hour_out: minutesToTime(u.end) })
  }
  for (const c of plan.creates) {
    await api.post('workday-logs', { date, hour_in: minutesToTime(c.start), hour_out: minutesToTime(c.end), users_permissions_user: user, activity: null })
  }
  for (const id of plan.deletes) {
    await api.delete(`workday-logs/${id}`)
  }
  return plan
}

/** The slot and its activity, as «Elimina» in the workday register does. */
export async function deleteSlot (api, slot) {
  if (slot.activityId) await api.delete(`activities/${slot.activityId}`)
  if (slot.id) await api.delete(`workday-logs/${slot.id}`)
}

/**
 * Hours entered without a time (an activity with no slot), dropped on the
 * grid: a slot from `start` as long as its hours, linked to it. The activity
 * moves to that day if it was on another one.
 */
export async function placeActivity (api, activity, { date, start, user }) {
  const minutes = Math.max(15, Math.round((Number(activity.hours) || 0) * 60))
  const end = Math.min(DAY_END, start + minutes)
  if (activity.date !== date) await api.put(`activities/${activity.id}`, { date })
  const log = {
    date,
    hour_in: minutesToTime(start),
    hour_out: minutesToTime(end),
    users_permissions_user: user,
    activity: activity.id
  }
  return (await api.post('workday-logs', log)).data.id
}

/**
 * «Fitxa l'entrada» (issues/492): a slot from `start` with no exit yet. With a
 * project its activity starts at 0 h, as in the register.
 */
export function clockIn (api, { date, start, user, project = null, description = '' }) {
  return saveSlot(api, { date, start, end: null, user, project, description, activityId: null })
}

/**
 * «Fitxa la sortida»: closes the open slot at `now` (minutes), or at 23:59 if
 * it was left open on an earlier day than `today`; its project, if any, gets
 * the hours of the slot.
 */
export function clockOut (api, slot, now, today = slot.date) {
  return saveSlot(api, { ...slot, end: clockOutMinutes(slot.start, now, slot.date === today) })
}

/** Merges the free slots of a day that overlap, or touch the `touched` ones (planMerge). */
export async function mergeFreeSlots (api, free, { date, touched = [] }) {
  const plan = planMerge(free, touched)
  for (const u of plan.updates) {
    await api.put(`workday-logs/${u.id}`, { date, hour_in: minutesToTime(u.start), hour_out: minutesToTime(u.end) })
  }
  for (const id of plan.deletes) {
    await api.delete(`workday-logs/${id}`)
  }
  return plan
}

/** The pieces of a free slot left without a project (remainderPieces), as new free slots. */
export async function createFreeSlots (api, pieces, { date, user }) {
  for (const p of pieces) {
    await api.post('workday-logs', { date, hour_in: minutesToTime(p.start), hour_out: minutesToTime(p.end), users_permissions_user: user, activity: null })
  }
}
