// «Saldo anual» showed +5,58 h in green: it read as hours in the person's
// favour, while above 0 it means more working hours than the agreement
// allows. One card now says it: «Excés de jornada anual» in red, or «Marge de
// jornada anual» in green; the formula is the same (issues/487, eduxarxa).
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import Buefy from 'buefy'

let working = 1760
const get = vi.fn(async url => {
  if (url.startsWith('years')) return { data: [{ year: 2026, working_hours: working }] }
  if (url.startsWith('festive-types')) return { data: [{ name: 'Vacances', max: 22 }] }
  if (url.startsWith('daily-dedications')) return { data: [{ from: '2026-01-01', to: '2026-12-31', hours: 8, hoursperday: null }] }
  return { data: [] }
})
vi.mock('@/service/index', () => ({ default: () => ({ get }) }))
import DedicationSummary from '@/components/DedicationSummary.vue'

const load = async max => {
  working = max
  const w = mount(DedicationSummary, {
    props: { user: 15, year: 2026 },
    global: { plugins: [Buefy], stubs: { 'b-icon': true, 'router-link': true } }
  })
  await flushPromises()
  await flushPromises()
  return w
}
const card = w => w.find('.balance-kpi')
const saldo = w => Number(w.vm.summary["Saldo anual d'hores (Laborables - Conveni)"].hours)

// flat 8 h, 2026: 239 laborables = 1912 h
describe('Hores anuals balance card (issues/487)', () => {
  it('over the agreement: red «Excés de jornada anual», hours to make up', async () => {
    const w = await load(1900)
    expect(saldo(w)).toBeCloseTo(12, 2)
    const c = card(w)
    expect(c.classes()).toContain('is-over')
    expect(c.find('span').text()).toBe('Excés de jornada anual')
    expect(c.find('b').text()).toBe('12,00 h')
    expect(c.find('b').classes()).toContain('has-text-neg')
    expect(c.find('small').text()).toContain('Hores de jornada a compensar')
    expect(w.text()).not.toContain('Saldo anual−')
  })

  it('under the agreement: green «Marge de jornada anual», no minus sign', async () => {
    const w = await load(1920)
    expect(saldo(w)).toBeCloseTo(-8, 2)
    const c = card(w)
    expect(c.classes()).toContain('is-within')
    expect(c.find('span').text()).toBe('Marge de jornada anual')
    expect(c.find('b').text()).toBe('8,00 h')
    expect(c.find('b').classes()).toContain('has-text-pos')
    expect(c.find('small').text()).toBe('Per sota del màxim del conveni (1 dia)')
  })

  it('exactly at the maximum: green margin of 0', async () => {
    const w = await load(1912)
    const c = card(w)
    expect(c.find('span').text()).toBe('Marge de jornada anual')
    expect(c.find('b').text()).toBe('0,00 h')
    expect(c.find('small').text()).toContain('Just al màxim del conveni')
  })
})
