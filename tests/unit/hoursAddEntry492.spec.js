// issues/492 — «Afegeix hores» on Setmana / Dia too, as on Mes: a new slot of
// an hour in the panel, saved only with «Desa».
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'
import { newEntrySlot, DAY_END } from '@/domain/hoursCalendar.js'

const WEEK = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']

describe('newEntrySlot (issues/492)', () => {
  it('today, from now rounded down to the quarter, for an hour', () => {
    expect(newEntrySlot({ dates: WEEK, today: '2026-12-16', nowMinutes: 10 * 60 + 37 })).toEqual({ date: '2026-12-16', start: 630, end: 690 })
  })

  it('another week: its first day at 09:00', () => {
    expect(newEntrySlot({ dates: WEEK, today: '2026-12-22', nowMinutes: 600 })).toEqual({ date: '2026-12-14', start: 540, end: 600 })
  })

  it('after the slots with a project it would overlap; free time does not count', () => {
    const blocks = [
      { date: '2026-12-16', start: 600, end: 660, project: { id: 3 } },
      { date: '2026-12-16', start: 660, end: 700, open: true },
      { date: '2026-12-16', start: 480, end: 900 }
    ]
    expect(newEntrySlot({ dates: WEEK, today: '2026-12-16', nowMinutes: 615, blocks })).toEqual({ date: '2026-12-16', start: 705, end: 765 })
  })

  it('never past 23:59', () => {
    expect(newEntrySlot({ dates: WEEK, today: '2026-12-16', nowMinutes: 23 * 60 + 40 })).toEqual({ date: '2026-12-16', start: DAY_END - 60, end: DAY_END })
  })
})

const post = vi.fn(async (url, data) => ({ data: { ...data, id: 900 } }))
vi.mock('@/service/index', () => ({
  default: () => ({
    get: vi.fn(async url => ({ data: url.startsWith('users') ? [{ id: 5, username: 'Anna' }] : url.startsWith('projects/basic') ? [{ id: 3, name: 'Web' }] : [] })),
    post, put: vi.fn(async (u, d) => ({ data: d })), delete: vi.fn()
  })
}))
import HoresCalendari from '@/views/HoresCalendari.vue'

describe('«Afegeix hores» on Setmana (issues/492)', () => {
  it('opens a new slot in the panel, nothing saved until «Desa»', async () => {
    localStorage.setItem('user', JSON.stringify({ id: 5 }))
    const w = mount(HoresCalendari, {
      props: { mode: 'setmana' },
      global: {
        plugins: [createPinia(), Buefy],
        mocks: { $route: { path: '/hores/setmana', query: { data: '2026-07-20' } } },
        stubs: { 'router-link': { template: '<a><slot /></a>' } }
      }
    })
    await flushPromises(); await flushPromises()
    const button = w.findAll('button').find(b => b.text().includes('Afegeix hores'))
    expect(button).toBeTruthy()
    await button.trigger('click')
    await flushPromises()
    expect(w.vm.selected).toMatchObject({ draft: true, date: '2026-07-20', start: 540, end: 600 })
    expect(w.text()).toContain('Nova franja')
    expect(post).not.toHaveBeenCalled()
    await w.vm.saveForm({ hour_in: '09:00', hour_out: '10:00', project: 3 })
    expect(post).toHaveBeenCalledWith('workday-logs', expect.objectContaining({ date: '2026-07-20', hour_in: '09:00:00.000', hour_out: '10:00:00.000' }))
  })
})
