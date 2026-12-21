// Guided tours (issues/508): the first time a person opens a screen that has
// one, an overlay walks them through it, one highlighted part at a time.
// Seen tours are kept on the person's user (GET/PUT users/me/tours) with a
// copy in this browser, one key per person, so the check is instant and a
// tour isn't shown twice when the API can't be reached.

// Hores after issues/492: one menu entry, four views. A new key shows the
// tour again to everyone (for a later big change).
export const HOURS_TOUR = 'hores-2026'

/**
 * The steps of the Hores tour. Each one: { title, text } and, optionally,
 * `target` (CSS selectors, the first visible one is highlighted; none: a
 * centred note), `route` (the view to show behind it) and `optional`
 * (skipped when its target isn't on the page, e.g. «Calendari» without one).
 * `home`: the view the person was on, where the tour ends.
 */
export function hoursTourSteps (home) {
  return [
    {
      title: 'Hores, ara tot en un sol lloc',
      text: 'Abans hi havia «Hores dedicades» i «Registre de jornada» per separat. Ara són una sola entrada del menú, Hores, amb quatre vistes de les mateixes dades: el que apuntes en una vista surt a totes. Et fem un tomb ràpid.'
    },
    {
      target: '.hours-views',
      title: 'Les quatre vistes',
      text: 'Aquí, a dalt a la dreta, tries com vols veure les hores: Mes, Setmana, Dia o Registre. Hores s\'obre sempre a l\'última vista que has fet servir.'
    },
    {
      route: '/dedicacio',
      target: '.custom-calendar',
      title: 'Mes',
      text: 'El calendari de sempre: cada dia amb les hores dedicades a cada projecte. Clica una entrada per veure-la o canviar-la, o el número del dia per afegir-hi hores. Les pots arrossegar a un altre dia. També hi ha les vistes Taula i Tot, com abans.'
    },
    {
      route: '/hores/setmana',
      target: '.hc-scroll',
      title: 'Setmana (nova)',
      text: 'Les hores en un horari, amb l\'hora d\'entrada i de sortida. Arrossega en un espai buit per crear una franja, i mou-la o estira-la per canviar-ne l\'hora. A la fila «Sense hora» hi ha les hores apuntades sense hora: arrossega-les a l\'horari. El ratllat és temps fitxat encara sense projecte.'
    },
    {
      route: '/hores/dia',
      target: '.hc-scroll',
      title: 'Dia (nova)',
      text: 'El mateix horari que Setmana, d\'un sol dia i amb més espai. Va bé per repassar o completar la jornada d\'avui.'
    },
    {
      route: '/registre-jornades',
      target: '.wl-table, .table-view',
      title: 'Registre',
      text: 'El registre de jornada, com abans: les entrades i sortides de cada dia, el total fitxat i el PDF del registre. Les franges de Setmana i Dia són les mateixes entrades d\'aquest registre.'
    },
    {
      route: home,
      target: '.hours-clock',
      title: 'Fitxa l\'entrada',
      text: 'Un sol botó a les quatre vistes, en lloc de «Fitxa l\'entrada» i «Comptador». Mentre corre hi pots triar el projecte; en fitxar la sortida, si té projecte, aquell temps compta com a hores dedicades.'
    },
    {
      // the same button on the four views (Mes keeps its title for the e2e)
      target: '.filter-end.is-primary, button[title="Afegir dedicació"]',
      title: 'Afegeix hores',
      text: 'Per apuntar hores a mà, en qualsevol vista. El formulari és el mateix a totes: data, hores, entrada i sortida (si les saps), projecte, descripció i tipus de dedicació.'
    },
    {
      target: '.events-toggle, .events-switch',
      optional: true,
      title: 'El teu calendari',
      text: 'Si tens el calendari connectat, amb «Calendari» els esdeveniments que encara no tenen hores surten al costat de cada dia. Hi fas clic i «Afegeix registre» les apunta amb el projecte que diu el títol.'
    },
    {
      target: '.hours-tour-help',
      title: 'Això és tot',
      text: 'Pots tornar a veure aquesta ajuda quan vulguis amb aquest botó. I al Manual, el capítol «Imputar hores» ho explica amb més detall.'
    }
  ]
}

export const toursKey = me => `tours:${me}`

/** The tours seen in this browser by `me`: { key: ISO date }. */
export function readSeen (me) {
  if (!me) return {}
  try {
    const data = JSON.parse(localStorage.getItem(toursKey(me)) || '{}')
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
  } catch {
    return {}
  }
}

export function writeSeen (me, seen) {
  if (!me) return
  try {
    localStorage.setItem(toursKey(me), JSON.stringify(seen))
  } catch {
    // private window: shown again next visit
  }
}

/**
 * Where the bubble goes for a highlighted rect (viewport pixels): below it,
 * else above, else (a target as big as the screen) at the bottom right corner.
 * Horizontally lined up with the target, kept on screen. No rect: centred.
 */
export function placeBubble (rect, bubble, viewport, gap = 12, margin = 16) {
  const { width: vw, height: vh } = viewport
  if (!rect) return { left: Math.max(margin, (vw - bubble.width) / 2), top: Math.max(margin, (vh - bubble.height) / 2) }
  const left = Math.min(Math.max(margin, rect.left), Math.max(margin, vw - bubble.width - margin))
  if (rect.bottom + gap + bubble.height + margin <= vh) return { left, top: rect.bottom + gap }
  if (rect.top - gap - bubble.height - margin >= 0) return { left, top: rect.top - gap - bubble.height }
  return { left: Math.max(margin, vw - bubble.width - margin), top: Math.max(margin, vh - bubble.height - margin) }
}
