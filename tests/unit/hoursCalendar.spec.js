// issues/492 — hours calendar: month drag and drop, week / day time grid over
// the workday register, one «Hores» menu entry that opens the view used last.
import { describe, it, expect, beforeEach } from 'vitest'
import {
  HOURS_VIEW_KEY, rememberHoursView, rememberedHoursPath, hoursViewOfPath, isHoursScreenPath,
  timeToMinutes, minutesToTime, snap, gridRange, viewDates, slotBlocks, layoutDay,
  unslottedActivities, dragTimes, repeatDates, dropAction, copyActivityPayload,
  planMerge, remainderPieces, openSlotOf, clockSlotOf, clockOutMinutes, DAY_END
} from '@/domain/hoursCalendar.js'

describe('the remembered hours view', () => {
  beforeEach(() => localStorage.clear())

  it('opens the month when nothing was used yet', () => {
    expect(rememberedHoursPath()).toBe('/dedicacio')
  })

  it('opens the view used last', () => {
    rememberHoursView('setmana')
    expect(rememberedHoursPath()).toBe('/hores/setmana')
    rememberHoursView('registre')
    expect(rememberedHoursPath()).toBe('/registre-jornades')
  })

  it('ignores an unknown value', () => {
    rememberHoursView('nope')
    expect(localStorage.getItem(HOURS_VIEW_KEY)).toBe(null)
    localStorage.setItem(HOURS_VIEW_KEY, 'garbage')
    expect(rememberedHoursPath()).toBe('/dedicacio')
  })

  it('knows the screens behind «Hores»', () => {
    expect(hoursViewOfPath('/hores/dia')).toBe('dia')
    expect(isHoursScreenPath('/dedicacio')).toBe(true)
    expect(isHoursScreenPath('/registre-jornades')).toBe(true)
    expect(isHoursScreenPath('/hores/setmana')).toBe(true)
    expect(isHoursScreenPath('/dedicacio-saldo')).toBe(false)
  })
})

describe('times and grid', () => {
  it('converts and snaps times', () => {
    expect(timeToMinutes('09:30:00.000')).toBe(570)
    expect(timeToMinutes(null)).toBe(null)
    expect(minutesToTime(570)).toBe('09:30:00.000')
    expect(snap(578)).toBe(585)
    expect(snap(576)).toBe(570)
  })

  it('shows 7–20 h, widened to whole hours around the blocks', () => {
    expect(gridRange([])).toEqual({ start: 420, end: 1200 })
    expect(gridRange([{ start: 390, end: 1230 }])).toEqual({ start: 360, end: 1260 })
  })

  it('lists the week from Monday, or the day', () => {
    expect(viewDates('2026-12-16', 'setmana')).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'])
    expect(viewDates('2026-12-20', 'setmana', 7)[6]).toBe('2026-12-20')
    expect(viewDates('2026-12-16', 'dia')).toEqual(['2026-12-16'])
  })

  it('draws open slots until now today, half an hour on another day', () => {
    const logs = [
      { id: 1, date: '2026-12-15', hour_in: '09:00:00.000', hour_out: null, activity: null },
      { id: 2, date: '2026-12-14', hour_in: '09:00:00.000', hour_out: null, activity: null },
      { id: 3, date: '2026-12-14', hour_in: '10:00:00.000', hour_out: '12:00:00.000', activity: { id: 9, project: { id: 4, name: 'Web' } } },
      { id: 4, date: '2026-12-14', hour_in: null, hour_out: null }
    ]
    const blocks = slotBlocks(logs, { today: '2026-12-15', nowMinutes: 11 * 60 })
    expect(blocks.map(b => [b.id, b.start, b.end, b.open])).toEqual([[1, 540, 660, true], [2, 540, 570, true], [3, 600, 720, false]])
    expect(blocks[2].project.name).toBe('Web')
  })

  it('puts overlapping blocks side by side', () => {
    const a = { start: 540, end: 660 }
    const b = { start: 600, end: 720 }
    const c = { start: 720, end: 780 }
    const out = layoutDay([a, b, c])
    expect(out.map(x => [x.col, x.cols])).toEqual([[0, 2], [1, 2], [0, 1]])
  })

  it('finds the hours entered without a time', () => {
    const logs = [{ activity: { id: 1 } }, { activity: null }]
    expect(unslottedActivities([{ id: 1 }, { id: 2 }], logs)).toEqual([{ id: 2 }])
  })

  it('moves and resizes in 15-minute steps, never shorter than 15 minutes', () => {
    const block = { start: 540, end: 600 }
    expect(dragTimes(block, 37, 'move')).toEqual({ start: 570, end: 630 })
    expect(dragTimes(block, -1000, 'move')).toEqual({ start: 0, end: 60 })
    expect(dragTimes(block, 100, 'top')).toEqual({ start: 585, end: 600 })
    expect(dragTimes(block, 52, 'bottom')).toEqual({ start: 540, end: 645 })
    expect(dragTimes(block, -100, 'bottom')).toEqual({ start: 540, end: 555 })
  })
})

describe('month view drag and drop', () => {
  const festives = [{ date: '2026-12-25' }]

  it('repeats on the following working days, skipping weekends and holidays', () => {
    expect(repeatDates('2026-12-23', '2026-12-29', festives)).toEqual(['2026-12-24', '2026-12-28', '2026-12-29'])
  })

  it('moves, copies with Alt, repeats with the handle', () => {
    expect(dropAction({ from: '2026-12-14', to: '2026-12-16' })).toEqual({ type: 'move', date: '2026-12-16' })
    expect(dropAction({ from: '2026-12-14', to: '2026-12-16', copy: true })).toEqual({ type: 'copy', dates: ['2026-12-16'] })
    expect(dropAction({ mode: 'repeat', from: '2026-12-14', to: '2026-12-16', festives })).toEqual({ type: 'copy', dates: ['2026-12-15', '2026-12-16'] })
  })

  it('does nothing on the same day, or repeating backwards', () => {
    expect(dropAction({ from: '2026-12-14', to: '2026-12-14' })).toBe(null)
    expect(dropAction({ mode: 'repeat', from: '2026-12-14', to: '2026-12-10' })).toBe(null)
    expect(dropAction({ mode: 'repeat', from: '2026-12-18', to: '2026-12-20' })).toBe(null)
  })

  it('copies the work of an entry, not its id', () => {
    const a = { id: 5, date: '2026-12-14', hours: 2.5, description: 'x', project: { id: 3, name: 'P' }, users_permissions_user: { id: 7 }, task: null, activity_type: 2, dedication_type: { id: 1 }, cost_by_hour: 20 }
    expect(copyActivityPayload(a, '2026-12-15')).toEqual({
      date: '2026-12-15', hours: 2.5, description: 'x', project: 3, users_permissions_user: 7, task: null, activity_type: 2, dedication_type: 1
    })
  })
})

// issues/492: the usual register is one long slot without a project (8–16 h)
// and the project hours apart; placing them must not count those hours twice
describe('a slot placed over clocked time without a project', () => {
  it('splits, trims or removes the free slots it covers', async () => {
    const { planCarve } = await import('@/domain/hoursCalendar.js')
    const day = [{ id: 1, start: 480, end: 960 }]
    expect(planCarve(day, 600, 720)).toEqual({ updates: [{ id: 1, start: 480, end: 600 }], creates: [{ start: 720, end: 960 }], deletes: [] })
    expect(planCarve(day, 420, 540)).toEqual({ updates: [{ id: 1, start: 540, end: 960 }], creates: [], deletes: [] })
    expect(planCarve(day, 900, 1000)).toEqual({ updates: [{ id: 1, start: 480, end: 900 }], creates: [], deletes: [] })
    expect(planCarve(day, 480, 960)).toEqual({ updates: [], creates: [], deletes: [1] })
    expect(planCarve(day, 1000, 1100)).toEqual({ updates: [], creates: [], deletes: [] })
  })
})

describe('free time kept in one piece (dragging it cut it in 15-minute pieces)', () => {
  it('a slot just moved joins the free slots it touches, the whole row of pieces', () => {
    const plan = planMerge([
      { id: 5, start: 13 * 60 + 45, end: 15 * 60 + 30 },
      { id: 1, start: 12 * 60 + 45, end: 13 * 60 },
      { id: 2, start: 13 * 60, end: 13 * 60 + 15 },
      { id: 3, start: 13 * 60 + 15, end: 13 * 60 + 30 },
      { id: 4, start: 13 * 60 + 30, end: 13 * 60 + 45 }
    ], [2])
    expect(plan.updates).toEqual([{ id: 1, start: 12 * 60 + 45, end: 15 * 60 + 30 }])
    expect(plan.deletes.sort()).toEqual([2, 3, 4, 5])
  })

  it('two entries that only touch stay two when neither was touched: the register is left as it was', () => {
    // 8–13 and 13–17, entered so on purpose
    const day = [{ id: 1, start: 480, end: 780 }, { id: 2, start: 780, end: 1020 }]
    expect(planMerge(day)).toEqual({ updates: [], deletes: [] })
    expect(planMerge(day, [9])).toEqual({ updates: [], deletes: [] })
    // a third one moved next to them joins only the one it touches
    expect(planMerge([...day, { id: 3, start: 1020, end: 1080 }], [3])).toEqual({ updates: [{ id: 2, start: 780, end: 1080 }], deletes: [3] })
  })

  it('overlapping free slots are always merged: they count the same minutes twice', () => {
    expect(planMerge([{ id: 1, start: 480, end: 720 }, { id: 2, start: 660, end: 900 }])).toEqual({ updates: [{ id: 1, start: 480, end: 900 }], deletes: [2] })
  })

  it('leaves apart slots with a gap between them, and one inside another just goes', () => {
    expect(planMerge([{ id: 1, start: 480, end: 600 }, { id: 2, start: 660, end: 720 }])).toEqual({ updates: [], deletes: [] })
    expect(planMerge([{ id: 1, start: 480, end: 960 }, { id: 2, start: 600, end: 660 }])).toEqual({ updates: [], deletes: [2] })
  })

  it('gives back the part of a free slot outside the time given to a project', () => {
    expect(remainderPieces({ start: 480, end: 960 }, 600, 720)).toEqual([{ start: 480, end: 600 }, { start: 720, end: 960 }])
    expect(remainderPieces({ start: 480, end: 960 }, 480, 960)).toEqual([])
    expect(remainderPieces({ start: 480, end: 960 }, 420, 600)).toEqual([{ start: 600, end: 960 }])
  })
})

describe('a slot never ends at 24:00 (the backend refuses it)', () => {
  it('writes 23:59 for the end of the day', () => {
    expect(minutesToTime(24 * 60)).toBe('23:59:00.000')
    expect(minutesToTime(DAY_END)).toBe('23:59:00.000')
    expect(minutesToTime(570)).toBe('09:30:00.000')
  })

  it('stretching or moving a slot stops at 23:59', () => {
    expect(dragTimes({ start: 22 * 60, end: 23 * 60 }, 180, 'bottom')).toEqual({ start: 22 * 60, end: DAY_END })
    const moved = dragTimes({ start: 22 * 60, end: 23 * 60 }, 180, 'move')
    expect(moved.end).toBeLessThanOrEqual(DAY_END)
    expect(moved.end - moved.start).toBe(60)
  })
})

describe('the clock (Fitxa l\'entrada / la sortida)', () => {
  it('finds today\'s open slot, the latest one', () => {
    const logs = [
      { id: 1, date: '2026-12-15', hour_in: '08:00:00.000', hour_out: '09:00:00.000' },
      { id: 2, date: '2026-12-15', hour_in: '09:30:00.000', hour_out: null },
      { id: 3, date: '2026-12-14', hour_in: '10:00:00.000', hour_out: null }
    ]
    expect(openSlotOf(logs, '2026-12-15').id).toBe(2)
    expect(openSlotOf(logs, '2026-12-16')).toBeNull()
  })

  it('never clocks out before the entry', () => {
    expect(clockOutMinutes(600, 650)).toBe(650)
    expect(clockOutMinutes(600, 590)).toBe(600)
  })

  it('a slot left open on an earlier day still shows, the latest one; today\'s wins', () => {
    const logs = [
      { id: 3, date: '2026-12-14', hour_in: '10:00:00.000', hour_out: null },
      { id: 4, date: '2026-12-13', hour_in: '09:00:00.000', hour_out: null },
      { id: 5, date: '2026-12-14', hour_in: '08:00:00.000', hour_out: '09:00:00.000' }
    ]
    expect(clockSlotOf(logs, '2026-12-15').id).toBe(3)
    expect(clockSlotOf([...logs, { id: 6, date: '2026-12-15', hour_in: '07:00:00.000', hour_out: null }], '2026-12-15').id).toBe(6)
    expect(clockSlotOf(logs.slice(2), '2026-12-15')).toBeNull()
    expect(clockSlotOf(null, '2026-12-15')).toBeNull()
  })

  it('an earlier day\'s slot closes at 23:59 (Strapi refuses 24:00)', () => {
    expect(clockOutMinutes(600, 30, false)).toBe(DAY_END)
    expect(DAY_END).toBe(23 * 60 + 59)
  })
})
