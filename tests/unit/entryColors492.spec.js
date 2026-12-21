// issues/492 — a project has the same colour in the month calendar and on the
// week / day grid, every month (it went by the order of that month's entries);
// light, and made from the id so it never runs out.
import { describe, it, expect } from 'vitest'
import { entryColor, entryTint } from '@/domain/entryColors.js'

const hue = c => Number(/hsl\((\d+)/.exec(c)[1])

describe('entry colours', () => {
  it('fixed by the id, and the light look shares its hue', () => {
    expect(entryColor(12)).toBe(entryColor(12))
    expect(entryTint(12)['--c']).toBe(entryColor(12))
    expect(hue(entryTint(12).background)).toBe(hue(entryColor(12)))
    expect(entryTint(12).background).toMatch(/92%\)$/)
  })

  it('neighbouring ids get far-apart hues, and many ids all differ', () => {
    const d = Math.abs(hue(entryColor(41)) - hue(entryColor(42)))
    expect(Math.min(d, 360 - d)).toBeGreaterThan(60)
    const hues = new Set(Array.from({ length: 200 }, (_, i) => hue(entryColor(i + 1))))
    expect(hues.size).toBeGreaterThan(150)
  })

  it('grey without a project', () => {
    expect(entryColor(null)).toBe('hsl(60, 3%, 53%)')
  })
})
