// issues/492 — «Hores», week view: the workday register as a time grid.
// Clocked time without a project shows hatched, hours without a time wait in
// «Sense hora», and a slot with a project saves its activity (one slot = one
// activity). The view used last is remembered for the menu entry.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'

const LOGS = [
  { id: 1, date: '2026-07-20', hour_in: '08:00:00.000', hour_out: '16:00:00.000', activity: null },
  { id: 2, date: '2026-07-21', hour_in: '09:00:00.000', hour_out: '11:00:00.000', activity: { id: 10, hours: 2, project: { id: 3, name: 'Web' } } }
]
const ACTIVITIES = [
  { id: 10, date: '2026-07-21', hours: 2, description: 'Fitxes', project: { id: 3, name: 'Web' } },
  { id: 11, date: '2026-07-20', hours: 1.5, project: { id: 4, name: 'Fira' } }
]
const get = vi.fn(async (url) => {
  if (url.startsWith('users')) return { data: [{ id: 5, username: 'Anna' }] }
  if (url.startsWith('workday-logs')) return { data: LOGS }
  if (url.startsWith('activities/calendar')) return { data: ACTIVITIES }
  if (url.startsWith('projects/basic')) return { data: [{ id: 3, name: 'Web' }, { id: 4, name: 'Fira' }] }
  return { data: [] }
})
const post = vi.fn(async (url, data) => ({ data: { ...data, id: 900 } }))
const put = vi.fn(async (url, data) => ({ data }))
const del = vi.fn(async () => ({ data: {} }))
vi.mock('@/service/index', () => ({ default: () => ({ get, post, put, delete: del }) }))
import HoresCalendari from '@/views/HoresCalendari.vue'
import HoursViewSwitch from '@/components/HoursViewSwitch.vue'

const open = async () => {
  const wrapper = mount(HoresCalendari, {
    props: { mode: 'setmana' },
    global: {
      plugins: [createPinia(), Buefy],
      mocks: { $route: { path: '/hores/setmana', query: { data: '2026-07-20' } } },
      stubs: { 'router-link': { template: '<a><slot /></a>' } }
    }
  })
  await flushPromises()
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('user', JSON.stringify({ id: 5 }))
  post.mockClear(); put.mockClear(); del.mockClear()
})

describe('Hores, week view (issues/492)', () => {
  it('draws the week of ?data with the slots, the free time and the hours without a time', async () => {
    const w = await open()
    expect(w.findAll('.hc-head')).toHaveLength(5)
    expect(w.text()).toContain('Setmana 30')
    const blocks = w.findAll('.hc-block')
    expect(blocks).toHaveLength(2)
    expect(blocks[0].classes()).toContain('is-free')
    expect(blocks[1].text()).toContain('Web')
    const tray = w.findAll('.hc-tray')[0]
    expect(tray.text()).toContain('Fira')
    expect(tray.text()).toContain('1,5 h')
    // 8 h + 2 h clocked, 8 h of them without a project, 3,5 h to projects
    expect(w.find('.hc-bars').text()).toContain('10 h 00')
    expect(w.find('.hc-warn').text()).toContain('8 h 00')
    expect(w.find('.hc-bars').text()).toContain('3 h 30')
  })

  it('saves a slot with its activity, and the free time it covers gives way', async () => {
    const w = await open()
    const free = w.vm.allBlocks.find(b => b.id === 1)
    w.vm.select(free)
    w.vm.form.in = '10:00'
    w.vm.form.out = '12:00'
    w.vm.form.project = 4
    await w.vm.saveForm()
    expect(post).toHaveBeenCalledWith('activities', expect.objectContaining({ hours: 2, project: 4, date: '2026-07-20', users_permissions_user: 5 }))
    expect(put).toHaveBeenCalledWith('workday-logs/1', expect.objectContaining({ hour_in: '10:00:00.000', hour_out: '12:00:00.000', activity: 900 }))
  })

  it('refuses an exit before the entry', async () => {
    const w = await open()
    const toast = vi.spyOn(w.vm.$buefy.toast, 'open').mockImplementation(() => {})
    w.vm.select(w.vm.allBlocks[1])
    w.vm.form.out = '08:00'
    await w.vm.saveForm()
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ type: 'is-danger' }))
    expect(put).not.toHaveBeenCalled()
  })
})

describe('the hours view switch (issues/492)', () => {
  it('remembers the view shown, for «Hores» in the menu', () => {
    mount(HoursViewSwitch, {
      global: { mocks: { $route: { path: '/hores/dia' } }, stubs: { 'router-link': { template: '<a><slot /></a>' } } }
    })
    expect(localStorage.getItem('hours-view')).toBe('dia')
  })
})
