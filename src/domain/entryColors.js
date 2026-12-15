// One colour per project (or person) on every view of «Hores» (issues/492).
// The month calendar picked it by the order the projects came in that month,
// so a project changed colour from one month to the next, and the week / day
// grid had a palette of its own. Now it is made from the id: the hue turns by
// the golden angle from one id to the next (neighbouring ids get far-apart
// hues and it never runs out), shown light: a pale background, dark text and
// a stronger edge.

const NO_HUE = null

const hueOf = id => {
  const n = Number(id)
  if (!id || !Number.isFinite(n)) return NO_HUE
  return Math.round((Math.abs(Math.round(n)) * 137.508) % 360)
}

/** The strong colour (dots, stripes, the edge of a block); grey without an id. */
export const entryColor = id => {
  const h = hueOf(id)
  return h === NO_HUE ? 'hsl(60, 3%, 53%)' : `hsl(${h}, 55%, 45%)`
}

/** The light look of an entry: { background, color, '--c' } ('--c' is its edge). */
export const entryTint = id => {
  const h = hueOf(id)
  if (h === NO_HUE) return { '--c': 'hsl(60, 3%, 53%)', background: 'hsl(60, 5%, 93%)', color: 'hsl(60, 4%, 25%)' }
  return { '--c': `hsl(${h}, 55%, 45%)`, background: `hsl(${h}, 70%, 92%)`, color: `hsl(${h}, 60%, 23%)` }
}
