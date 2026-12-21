// issues/492 — Setmana/Dia: «Fitxat» 12 h 45 and «A projectes» 12 h 46 with
// every slot on a project. A slot ended at 21:40:46 (an older clock-out) was
// counted as 180 min by the grid, while its activity had 3,01 h (180,6 min).
// The totals now count seconds as the register does, and the hours of a slot
// on a project are the slot's own minutes.
import { describe, it, expect } from 'vitest'
import { slotBlocks, hoursTotals, blockMinutes } from '@/domain/hoursCalendar.js'
import { formatDuration } from '@/domain/workdayLog.js'

const log = (id, date, hourIn, hourOut, activity) => ({ id, date, hour_in: hourIn, hour_out: hourOut, activity })
const act = (id, hours, project = 1) => ({ id, hours, project: project ? { id: project } : null })

describe('hours totals of Setmana / Dia (issues/492)', () => {
  const activities = [act(1, 2.5), act(2, 3), act(3, 1), act(4, 3.01), act(5, 3.25)]
  const logs = [
    log(11, '2026-12-14', '13:30:00.000', '16:00:00.000', activities[0]),
    log(12, '2026-12-15', '08:00:00.000', '11:00:00.000', activities[1]),
    log(13, '2026-12-15', '12:30:00.000', '13:30:00.000', activities[2]),
    log(14, '2026-12-15', '18:40:00.000', '21:40:46.000', activities[3]),
    log(15, '2026-12-16', '09:15:00.000', '12:30:00.000', activities[4])
  ]
  const blocks = slotBlocks(logs, { today: '2026-12-20', nowMinutes: 600 })

  it('all clocked time on projects: both totals say the same', () => {
    const t = hoursTotals(blocks, activities)
    expect(formatDuration(t.clock)).toBe('12 h 46')
    expect(formatDuration(t.project)).toBe('12 h 46')
    expect(t.unassigned).toBe(0)
  })

  it('counts the seconds of a slot, as Registre does', () => {
    expect(blockMinutes(blocks[3])).toBeCloseTo(180 + 46 / 60)
  })

  it('20-minute slots: 0,33 h each would lose minutes, the slots do not', () => {
    const as = [act(1, 0.33), act(2, 0.33), act(3, 0.33)]
    const bs = slotBlocks([
      log(1, '2026-12-15', '09:00:00.000', '09:20:00.000', as[0]),
      log(2, '2026-12-15', '09:20:00.000', '09:40:00.000', as[1]),
      log(3, '2026-12-15', '09:40:00.000', '10:00:00.000', as[2])
    ], { today: '2026-12-20', nowMinutes: 600 })
    expect(hoursTotals(bs, as)).toEqual({ clock: 60, project: 60, unassigned: 0 })
  })

  it('hours without a slot count as stored; time without a project only in Fitxat; open slots not at all', () => {
    const as = [act(1, 1.5), act(2, 2, null)]
    const bs = slotBlocks([
      log(1, '2026-12-15', '08:00:00.000', '10:00:00.000', null),
      log(2, '2026-12-15', '10:00:00.000', null, null)
    ], { today: '2026-12-15', nowMinutes: 700 })
    expect(hoursTotals(bs, as)).toEqual({ clock: 120, project: 90, unassigned: 120 })
  })
})
