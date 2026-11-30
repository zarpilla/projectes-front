// 2026-11-30: a person's Saldo d'hores had 63,49 h without a project (18 entries,
// nearly all repeated) that Dedicació doesn't show, and nothing said so. And a
// Registre jornades slot without a project gives no hours, silently.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'
import { slotWithoutProject, slotsWithoutProject, hoursWithoutProject } from '@/domain/workdayLog.js'

let logs = []
let days = []
const get = vi.fn(async url => {
  if (url.startsWith('workday-logs')) return { data: logs.map(l => ({ ...l })) }
  if (url.startsWith('activities/total-by-day')) return { data: days }
  if (url.startsWith('projects/basic')) return { data: [{ id: 3, name: 'Hort', mother: null, project_state: { can_assign_activities: true } }] }
  if (url === 'me') return { data: {} }
  return { data: [] }
})
const post = vi.fn(async (url, data) => ({ data: { ...data, id: 900 } }))
const put = vi.fn(async (url, data) => ({ data }))
vi.mock('@/service/index', () => ({ default: () => ({ get, post, put }) }))
vi.mock('@/helpers/html2pdf', () => ({ default: () => ({}) }))
import JornadaDiaria from '@/components/JornadaDiaria.vue'
import DedicationSaldo from '@/components/DedicationSaldo.vue'

const log = (id, date, hourIn, hourOut, project) => ({
  id, date, hour_in: hourIn, hour_out: hourOut, activity: project ? { id: id + 100, project: { id: project } } : null
})
const plugins = { plugins: [createPinia(), Buefy], stubs: { 'b-loading': true, 'router-link': { template: '<a><slot /></a>' } } }
const settle = async () => { for (let i = 0; i < 4; i++) await flushPromises() }

beforeEach(() => {
  logs = []
  days = []
  vi.useFakeTimers({ now: new Date('2026-10-17T10:00:00+02:00'), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

describe('slots without a project', () => {
  const done = { id: 1, hour_in: '09:00:00', hour_out: '11:00:00', project: null }
  it('are the saved, finished ones with no project', () => {
    expect(slotWithoutProject(done)).toBe(true)
    expect(slotWithoutProject({ ...done, project: 3 })).toBe(false)
    expect(slotWithoutProject({ ...done, hour_out: null })).toBe(false)
    expect(slotWithoutProject({ ...done, id: -1 })).toBe(false)
    expect(slotWithoutProject({ ...done, hour_out: '08:00:00' })).toBe(false)
  })
  it('say nothing to whoever only clocks in and out', () => {
    expect(slotsWithoutProject([done])).toEqual([])
    expect(slotsWithoutProject([done, { ...done, id: 2, project: 3 }])).toEqual([done])
    expect(slotsWithoutProject(undefined)).toEqual([])
  })
})

describe('Registre jornades', () => {
  const open = async () => {
    const wrapper = mount(JornadaDiaria, {
      props: { user: 5, year: 2026, month: 10, months: [{ month: 10, name: 'octubre' }] },
      global: plugins
    })
    await settle()
    return wrapper
  }
  it('warns about them and marks each one, until a project is picked', async () => {
    logs = [log(1, '2026-10-15', '09:00:00.000', '11:00:00.000', 3), log(2, '2026-10-14', '09:00:00.000', '10:30:00.000', null)]
    const wrapper = await open()
    const text = wrapper.find('.wl-unassigned').text().replace(/\s+/g, ' ')
    expect(text).toContain('1 tram (1 h 30) sense projecte')
    expect(text).toContain('14/10')
    expect(wrapper.findAll('.wl-no-project')).toHaveLength(1)
    expect(wrapper.find('.wl-day[data-date="2026-10-14"] .wl-no-project').exists()).toBe(true)

    const slot = wrapper.vm.activities.find(a => a.id === 2)
    wrapper.vm.selectProject({ id: 3 }, slot, 0)
    await settle()
    expect(post).toHaveBeenCalledWith('activities', expect.objectContaining({ project: 3, hours: 1.5 }))
    expect(wrapper.find('.wl-unassigned').exists()).toBe(false)
    expect(wrapper.find('.wl-no-project').exists()).toBe(false)
  })
  it('shows no warning when no slot has a project', async () => {
    logs = [log(2, '2026-10-14', '09:00:00.000', '10:30:00.000', null)]
    const wrapper = await open()
    expect(wrapper.find('.wl-day[data-date="2026-10-14"] .wl-slot').exists()).toBe(true)
    expect(wrapper.find('.wl-unassigned').exists()).toBe(false)
    expect(wrapper.find('.wl-no-project').exists()).toBe(false)
  })
})

describe("Saldo d'hores", () => {
  const open = async () => {
    const wrapper = mount(DedicationSaldo, { props: { user: 5, year: 2026 }, global: plugins })
    await settle()
    return wrapper
  }
  it('adds up the days until the balance date, future ones out', () => {
    const r = hoursWithoutProject([
      { date: '2026-05-01', hours: 4 },
      { date: '2026-04-21', hours: 20, no_project_hours: 19, no_project_count: 3 },
      { date: '2026-04-10', hours: 10, no_project_hours: 9.25, no_project_count: 1 },
      { date: '2026-12-01', hours: 1, no_project_hours: 1, no_project_count: 1 }
    ], '2026-11-27')
    expect(r).toEqual({ hours: 28.25, count: 4, days: [{ date: '2026-04-10', hours: 9.25 }, { date: '2026-04-21', hours: 19 }] })
  })
  it('warns about the hours without a project it counts', async () => {
    days = [{ date: '2026-04-10', hours: 10.52, no_project_hours: 9.25, no_project_count: 1 }]
    const text = (await open()).find('.saldo-no-project').text().replace(/\s+/g, ' ')
    expect(text).toContain('Inclou 9,25 h sense projecte')
    expect(text).toContain('1 entrada: 10/04')
  })
  it('says nothing when every hour has a project (or with an older backend)', async () => {
    days = [{ date: '2026-04-10', hours: 10.52 }]
    const wrapper = await open()
    expect(wrapper.find('.saldo-report').exists()).toBe(true)
    expect(wrapper.find('.saldo-no-project').exists()).toBe(false)
  })
})
