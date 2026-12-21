// issues/492 — the hours panel floats over the calendar instead of narrowing
// it: at the right, or at the left when it would cover the day it shows
// (Mes: Saturday and Sunday; Setmana: the columns under it; Dia: right).
import { describe, it, expect } from 'vitest'
import { panelSide, panelSideFor } from '@/domain/hoursCalendar.js'

describe('where the floating panel goes (issues/492)', () => {
  it('Mes: at the right from Monday to Friday, at the left for the weekend', () => {
    expect(['2026-12-14', '2026-12-18'].map(panelSide)).toEqual(['right', 'right'])
    expect(['2026-12-19', '2026-12-20'].map(panelSide)).toEqual(['left', 'left'])
    expect(panelSide(null)).toBe('right')
  })

  it('Setmana: at the left only when the day is under it; Dia: always at the right', () => {
    const body = { left: 0, right: 1100 }
    expect(panelSideFor({ left: 64, right: 270 }, body, 336)).toBe('right')
    expect(panelSideFor({ left: 680, right: 890 }, body, 336)).toBe('left')
    expect(panelSideFor({ left: 890, right: 1100 }, body, 336)).toBe('left')
    expect(panelSideFor({ left: 64, right: 1100 }, body, 336, true)).toBe('right')
    expect(panelSideFor(null, body, 336)).toBe('right')
  })
})
