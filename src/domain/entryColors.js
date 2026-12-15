// One colour per project (or person) on every view of «Hores» (issues/492):
// the month calendar picked it by the order the projects came in that month,
// so a project changed colour from one month to the next, and the week / day
// grid had a palette of its own. Now it is fixed by the id, from the month
// view's palette (chart.config.js), leaving out the colours too pale for
// white text and the entries that are not a full #rrggbb.
import { chartDataColors } from '@/components/Charts/chart.config.js'

const luminance = hex => {
  const c = parseInt(hex.slice(1), 16)
  return (0.299 * (c >> 16) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) / 255
}

export const ENTRY_COLORS = chartDataColors
  .filter(c => /^#[0-9a-f]{6}$/i.test(c) && luminance(c) < 0.62)
  .filter((c, i, all) => all.indexOf(c) === i)

const NO_COLOR = '#8A8A84'

/** The colour of a project or person id; grey without one. */
export const entryColor = id => {
  const n = Number(id)
  if (!id || !Number.isFinite(n)) return NO_COLOR
  return ENTRY_COLORS[Math.abs(Math.round(n)) % ENTRY_COLORS.length]
}
