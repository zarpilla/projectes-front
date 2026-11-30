// The table under a project's planning Gantt (issues/464)
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import Buefy from 'buefy'
import { planningRows, planningTable } from '@/domain/planningSummary.js'

const post = vi.fn(async (path, { rows }) => ({
  data: { rows: rows.map(r => ({ user: r.user, year: r.from.slice(0, 4), hours: r.quantity, cost: r.quantity * 20 })) }
}))
vi.mock('@/service/index', () => ({ default: () => ({ post: (...a) => post(...a) }) }))
import ProjectPlanningSummary from '@/components/ProjectPlanningSummary.vue'

const hour = (user, from, to, quantity, extra) => ({ users_permissions_user: user, from, to, quantity, quantity_type: 'total', ...extra })
const anna = { id: 5, username: 'anna' }
const phases = hours => [{ incomes: [{ estimated_hours: hours }] }, { incomes: null }]

describe('planningRows', () => {
  it('every row with a person and dates, saved or not; a Date as its local day', () => {
    const rows = planningRows(phases([
      hour(anna, '2026-03-02', '2026-03-13', '10', { id: 3 }),
      hour(6, new Date(2026, 2, 2), new Date(2026, 2, 3), 4, { _uuid: 'x' }),
      hour(null, '2026-03-02', '2026-03-13', 10),
      hour(anna, null, '2026-03-13', 10)
    ]))
    expect(rows).toEqual([
      { user: 5, from: '2026-03-02', to: '2026-03-13', quantity: 10, quantity_type: 'total' },
      { user: 6, from: '2026-03-02', to: '2026-03-03', quantity: 4, quantity_type: 'total' }
    ])
    expect(planningRows(null)).toEqual([])
  })
})

describe('planningTable', () => {
  it('people A→Z, years and totals', () => {
    const t = planningTable([{ user: 6, year: '2027', hours: 1, cost: 10 }, { user: 5, year: '2026', hours: 2, cost: 40 }, { user: 5, year: '2027', hours: 3, cost: 60 }], { 5: 'anna', 6: 'Zoe' })
    expect(t.years).toEqual(['2026', '2027'])
    expect(t.people.map(p => [p.name, p.cost, p.hours])).toEqual([['anna', 100, 5], ['Zoe', 10, 1]])
    expect(t.totals).toEqual({ years: { 2026: { hours: 2, cost: 40 }, 2027: { hours: 4, cost: 70 } }, hours: 6, cost: 110 })
  })
})

describe('ProjectPlanningSummary', () => {
  it('shows the rows and follows the changes before saving', async () => {
    vi.useFakeTimers()
    const w = mount(ProjectPlanningSummary, { props: { phases: phases([hour(anna, '2026-03-02', '2026-03-13', 10)]), users: [] }, global: { plugins: [Buefy] } })
    await flushPromises()
    expect(w.text()).toContain('anna')
    expect(w.find('tfoot').text()).toContain('200,00 €')
    await w.setProps({ phases: phases([hour(anna, '2026-03-02', '2026-03-13', 10), hour(anna, '2027-03-02', '2027-03-13', 5, { _uuid: 'n' })]) })
    vi.advanceTimersByTime(400)
    await flushPromises()
    expect(w.findAll('thead th').map(th => th.text())).toEqual(['Persona', '2026', '2027', 'Total'])
    expect(w.find('tfoot').text()).toContain('300,00 €')
    vi.useRealTimers()
  })
  it('nothing without dedications', () => {
    const w = mount(ProjectPlanningSummary, { props: { phases: null, users: [] }, global: { plugins: [Buefy] } })
    expect(w.find('section').exists()).toBe(false)
  })
})
