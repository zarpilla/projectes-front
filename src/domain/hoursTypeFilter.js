// «Tipus» in Hores dedicades (issues/478): show or hide the holidays, the
// absences and the hours on projects, to see e.g. everyone's vacations at a
// glance. Only the entries are hidden: the hour figures (Total, day and week
// sums) stay those of all the hours. The choice is kept in the browser.
import { kindOfFestive, ABSENCE } from './festiveKinds'

export const TYPE_FILTER_KEY = 'DedicationInput.typeFilter'

export const TYPE_OPTIONS = [
  { key: 'festive', label: 'Festius' },
  { key: 'absence', label: 'Absències' },
  { key: 'projects', label: 'Projectes' }
]

export const ALL_TYPES = () => ({ festive: true, absence: true, projects: true })

// the type of a calendar entry (v-calendar attribute): an imported iCal
// event goes with the hours, as it becomes hours; «today» has no type
export const entryType = (attr, festiveTypes = []) => {
  const data = attr && attr.customData
  if (!data) return null
  if (data.type === 'festive') return kindOfFestive(data.a, festiveTypes) === ABSENCE ? 'absence' : 'festive'
  return 'projects'
}

export const isShown = (attr, filter, festiveTypes = []) => {
  const type = entryType(attr, festiveTypes)
  return !type || !filter || filter[type] !== false
}

// Reading `localStorage` itself throws when the browser blocks it (cookies
// off, some private modes): then nothing is kept (review of issues/478)
const browserStorage = () => globalThis.localStorage

export const loadTypeFilter = (given) => {
  try {
    const storage = given === undefined ? browserStorage() : given
    const saved = JSON.parse((storage && storage.getItem(TYPE_FILTER_KEY)) || 'null')
    if (saved && typeof saved === 'object') {
      const all = ALL_TYPES()
      for (const k of Object.keys(all)) if (typeof saved[k] === 'boolean') all[k] = saved[k]
      return all
    }
  } catch (e) {
    // a broken value: everything shown
  }
  return ALL_TYPES()
}

export const saveTypeFilter = (filter, given) => {
  try {
    const storage = given === undefined ? browserStorage() : given
    if (storage) storage.setItem(TYPE_FILTER_KEY, JSON.stringify(filter))
  } catch (e) {
    // private mode: not kept
  }
}
