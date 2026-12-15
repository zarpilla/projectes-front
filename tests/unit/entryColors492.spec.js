// issues/492 — a project has the same colour in the month calendar and on the
// week / day grid, every month (it went by the order of that month's entries).
import { describe, it, expect } from 'vitest'
import { entryColor, ENTRY_COLORS } from '@/domain/entryColors.js'
import { chartDataColors } from '@/components/Charts/chart.config.js'

describe('entry colours', () => {
  it('fixed by the id, from the month view palette, all full #rrggbb', () => {
    expect(entryColor(12)).toBe(entryColor(12))
    expect(entryColor(12)).not.toBe(entryColor(13))
    expect(ENTRY_COLORS.length).toBeGreaterThan(20)
    for (const c of ENTRY_COLORS) {
      expect(c).toMatch(/^#[0-9a-f]{6}$/i)
      expect(chartDataColors).toContain(c)
    }
  })

  it('grey without a project', () => {
    expect(entryColor(null)).toBe('#8A8A84')
  })
})
