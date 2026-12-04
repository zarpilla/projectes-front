// issues/478 (Eduxarxa, 2026-12-04): in Hores dedicades, next to «Per persona /
// Per projecte», a «Tipus» group (Festius, Absències, Projectes), all on by
// default, each toggled on its own, to see e.g. everyone's vacations at a
// glance. Only the entries are hidden; the choice is kept in the browser.
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/service/index', () => ({ default: () => ({ get: vi.fn() }) }))
import { entryType, isShown, loadTypeFilter, saveTypeFilter, ALL_TYPES, TYPE_FILTER_KEY } from '@/domain/hoursTypeFilter'

const TYPES = [
  { id: 1, name: 'Festiu estatal', personal: false, kind: 'festive' },
  { id: 4, name: 'Vacances', personal: true, kind: 'absence' }
]
const activity = { key: 1, customData: { type: 'activity', a: { id: 10 }, hours: 3 }, dates: '2026-12-01' }
const holiday = { key: 2, customData: { type: 'festive', a: { id: 20, festive_type: { id: 1 } }, hours: 0 }, dates: '2026-12-08' }
const vacation = { key: 3, customData: { type: 'festive', a: { id: 21, festive_type: { id: 4 } }, hours: 0 }, dates: '2026-12-09' }
const ical = { key: 4, customData: { type: 'ical', hours: 1, pending: true }, dates: '2026-12-02' }
const today = { key: 'today', highlight: 'red', dates: new Date() }
const ALL = [activity, holiday, vacation, ical, today]

const memory = () => {
  const m = new Map()
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }
}

describe('«Tipus» filter of Hores dedicades (issues/478)', () => {
  it('tells holidays, absences and hours apart', () => {
    expect(entryType(activity, TYPES)).toBe('projects')
    expect(entryType(ical, TYPES)).toBe('projects')
    expect(entryType(holiday, TYPES)).toBe('festive')
    expect(entryType(vacation, TYPES)).toBe('absence')
    expect(entryType(today, TYPES)).toBe(null)
  })

  it('shows everything by default', () => {
    expect(ALL.filter(a => isShown(a, ALL_TYPES(), TYPES))).toEqual(ALL)
    expect(loadTypeFilter(memory())).toEqual({ festive: true, absence: true, projects: true })
  })

  it('only the absences: the vacations at a glance', () => {
    const filter = { festive: false, absence: true, projects: false }
    expect(ALL.filter(a => isShown(a, filter, TYPES))).toEqual([vacation, today])
  })

  it('none: only today stays', () => {
    const filter = { festive: false, absence: false, projects: false }
    expect(ALL.filter(a => isShown(a, filter, TYPES))).toEqual([today])
  })

  it('is kept between visits', () => {
    const storage = memory()
    saveTypeFilter({ festive: true, absence: true, projects: false }, storage)
    expect(loadTypeFilter(storage)).toEqual({ festive: true, absence: true, projects: false })
    storage.setItem(TYPE_FILTER_KEY, '{broken')
    expect(loadTypeFilter(storage)).toEqual(ALL_TYPES())
  })

  it('the buttons toggle each type and remember it; «Taula» hides the hours with «Projectes» off', async () => {
    const { default: DedicationInput } = await import('@/components/DedicationInput.vue')
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const c = { typeFilter: ALL_TYPES(), festiveTypes: TYPES }
    DedicationInput.methods.toggleType.call(c, 'projects')
    DedicationInput.methods.toggleType.call(c, 'festive')
    expect(c.typeFilter).toEqual({ festive: false, absence: true, projects: false })
    expect(setItem).toHaveBeenLastCalledWith(TYPE_FILTER_KEY, JSON.stringify(c.typeFilter))
    expect(DedicationInput.methods.shown.call(c, vacation)).toBe(true)
    expect(DedicationInput.methods.shown.call(c, activity)).toBe(false)
    expect(DedicationInput.methods.festiveLabel.call(c, vacation)).toBe('Absència')

    const days = DedicationInput.computed.tableDays.call({
      ...c,
      distinctDaysObj: [{ day: '2026-12-01', hours: 3, activities: [{ id: 10, hours: 3 }] }],
      entryColor: () => '#000'
    })
    expect(days).toEqual([{ day: '2026-12-01', hours: 3, entries: [] }])
    setItem.mockRestore()
  })
})

// review of issues/478: with the browser blocking storage, reading
// `localStorage` itself throws; the filter then shows everything and isn't kept
describe('«Tipus» with the storage blocked (review of issues/478)', () => {
  it('shows everything and saves nothing, without failing', () => {
    const blocked = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get () { throw new DOMException('The operation is insecure.', 'SecurityError') }
    })
    try {
      expect(loadTypeFilter()).toEqual(ALL_TYPES())
      expect(() => saveTypeFilter({ festive: false, absence: true, projects: true })).not.toThrow()
    } finally {
      if (blocked) Object.defineProperty(globalThis, 'localStorage', blocked)
      else delete globalThis.localStorage
    }
  })
})
