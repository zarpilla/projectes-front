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
    await w.vm.saveForm({ hour_in: '10:00', hour_out: '12:00', project: 4, description: '', dedication_type: 2 })
    expect(post).toHaveBeenCalledWith('activities', expect.objectContaining({ hours: 2, project: 4, date: '2026-07-20', users_permissions_user: 5, dedication_type: 2 }))
    expect(put).toHaveBeenCalledWith('workday-logs/1', expect.objectContaining({ hour_in: '10:00:00.000', hour_out: '12:00:00.000', activity: 900 }))
  })

  it('a project for part of the free time leaves the rest clocked without one', async () => {
    const w = await open()
    w.vm.select(w.vm.allBlocks.find(b => b.id === 1))
    await w.vm.saveForm({ hour_in: '10:00', hour_out: '12:00', project: 4 })
    const freeCreated = post.mock.calls.filter(([url, data]) => url === 'workday-logs' && data.activity === null).map(([, d]) => [d.hour_in, d.hour_out])
    expect(freeCreated).toEqual([['08:00:00.000', '10:00:00.000'], ['12:00:00.000', '16:00:00.000']])
  })

  it('dragging a slot without a project moves it, it is not cut', async () => {
    const w = await open()
    const free = w.vm.allBlocks.find(b => b.id === 1)
    w.vm.onBlockDown({ button: 0, clientX: 0, clientY: 0, preventDefault () {}, pointerType: 'mouse' }, free, 'move')
    expect(w.vm.drag.kind).toBe('move')
    w.vm.stopDrag()
  })

  it('a slot drawn on the grid is a draft until «Desa»', async () => {
    const w = await open()
    w.vm.drag = { kind: 'create', moved: true, index: 0, current: { date: '2026-07-22', start: 600, end: 660 } }
    await w.vm.onUp()
    expect(post).not.toHaveBeenCalled()
    expect(w.vm.selected.draft).toBe(true)
    expect(w.text()).toContain('Nova franja')
    await w.vm.saveForm({ hour_in: '10:00', hour_out: '11:00', project: 3 })
    expect(post).toHaveBeenCalledWith('workday-logs', expect.objectContaining({ date: '2026-07-22', hour_in: '10:00:00.000', hour_out: '11:00:00.000' }))
  })

  it('a slot opens in the same panel as Mes, with its times and its project', async () => {
    const w = await open()
    w.vm.select(w.vm.allBlocks.find(b => b.id === 2))
    await flushPromises()
    const panel = w.findComponent({ name: 'ModalBoxDedication' })
    expect(panel.props('personFixed')).toBe(true)
    // the rest of the grid steps back while the panel shows a slot (2026-12-16)
    expect(w.find('.hc-grid').classes()).toContain('has-focus')
    expect(panel.props('title')).toBe('Hores')
    expect(panel.vm.form.hour_in).toBe('09:00')
    expect(panel.vm.form.hour_out).toBe('11:00')
    expect(panel.vm.form.project).toBe(3)
    expect(panel.vm.form.description).toBe('Fitxes')
    expect(panel.text()).toContain('Compta 2 h a «Web» aquest dia.')
  })

  it('refuses an exit before the entry', async () => {
    const w = await open()
    const toast = vi.spyOn(w.vm.$buefy.toast, 'open').mockImplementation(() => {})
    w.vm.select(w.vm.allBlocks[1])
    await w.vm.saveForm({ hour_in: '09:00', hour_out: '08:00', project: 3 })
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ type: 'is-danger' }))
    expect(put).not.toHaveBeenCalled()
  })
})

describe('Hores, a click on an empty spot (issues/492)', () => {
  it('closes the slot open in the panel', async () => {
    const w = await open()
    await w.vm.pick(w.vm.allBlocks.find(b => b.id === 2))
    expect(w.vm.selected.id).toBe(2)
    // pointer down and up on the grid without moving
    w.vm.drag = { kind: 'create', moved: false, index: 0, current: { date: '2026-07-20', start: 1200, end: 1215 } }
    await w.vm.onUp()
    expect(w.vm.selected).toBeNull()
  })

  it('so does a click on the empty part of «Sense hora» or a day name, not on hours there', async () => {
    const w = await open()
    await w.vm.pick(w.vm.allBlocks.find(b => b.id === 2))
    await w.find('.hc-chip').trigger('click')
    expect(w.vm.selected).not.toBeNull()
    await w.findAll('.hc-tray')[3].trigger('click')
    await flushPromises()
    expect(w.vm.selected).toBeNull()
    await w.vm.pick(w.vm.allBlocks.find(b => b.id === 2))
    await w.findAll('.hc-head')[4].trigger('click')
    await flushPromises()
    expect(w.vm.selected).toBeNull()
  })
})

describe('Hores, changes not saved in the panel (issues/492)', () => {
  const typeInPanel = async w => {
    w.vm.select(w.vm.allBlocks.find(b => b.id === 2))
    await flushPromises()
    await flushPromises()
    const panel = w.vm.$refs.panel
    expect(panel.isDirty()).toBe(false)
    panel.form.description = 'a mig escriure'
    expect(panel.isDirty()).toBe(true)
    return panel
  }

  it('a reload (the clock, a save elsewhere) keeps what is being typed', async () => {
    const w = await open()
    const panel = await typeInPanel(w)
    const shown = w.vm.selected
    // the API answers with new objects, as it does
    const same = get.getMockImplementation()
    get.mockImplementation(async url => ({ data: JSON.parse(JSON.stringify((await same(url)).data)) }))
    try {
      w.vm.clockChanged({ detail: {} })
      await flushPromises()
      await flushPromises()
    } finally {
      get.mockImplementation(same)
    }
    // the same entry, not a new copy of it (a new one fills the form again)
    expect(w.vm.selected).toBe(shown)
    expect(panel.form.description).toBe('a mig escriure')
  })

  it('a reload keeps new hours not saved yet open', async () => {
    const w = await open()
    w.vm.select({ id: null, draft: true, date: '2026-07-20', start: 600, end: 660, open: false, project: null, activity: null })
    w.vm.clockChanged({ detail: {} })
    await flushPromises()
    expect(w.vm.selected && w.vm.selected.draft).toBe(true)
  })

  it('leaving the view, or Setmana ↔ Dia, asks first; a new day does not', async () => {
    const w = await open()
    await typeInPanel(w)
    let answer = false
    const confirm = vi.spyOn(w.vm.$buefy.dialog, 'confirm').mockImplementation(o => (answer ? o.onConfirm() : o.onCancel()))
    expect(await HoresCalendari.beforeRouteLeave.call(w.vm)).toBe(false)
    expect(await HoresCalendari.beforeRouteUpdate.call(w.vm, { path: '/hores/dia' }, { path: '/hores/setmana' })).toBe(false)
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(await HoresCalendari.beforeRouteUpdate.call(w.vm, { path: '/hores/setmana' }, { path: '/hores/setmana' })).toBe(true)
    expect(confirm).toHaveBeenCalledTimes(2)
    answer = true
    expect(await HoresCalendari.beforeRouteLeave.call(w.vm)).toBe(true)
  })

  it('nothing typed: it leaves without asking', async () => {
    const w = await open()
    const confirm = vi.spyOn(w.vm.$buefy.dialog, 'confirm')
    expect(await HoresCalendari.beforeRouteLeave.call(w.vm)).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
  })
})

describe('Hores, the whole day (issues/492)', () => {
  const scroller = w => w.find('.hc-scroll').element

  it('draws 0:00 to 24:00 and opens at 7:00, then keeps the scroll on a reload', async () => {
    const w = await open()
    const marks = w.findAll('.hc-gutter span').map(s => s.text())
    expect(marks[0]).toBe('0:00')
    expect(marks[marks.length - 1]).toBe('23:00')
    expect(w.find('.hc-col').attributes('style')).toContain(`height: ${24 * 48}px`)
    await flushPromises()
    expect(scroller(w).scrollTop).toBe(7 * 48 - 12)
    // a save loads again: the scroll the person chose stays
    scroller(w).scrollTop = 100
    await w.vm.load()
    await flushPromises()
    expect(scroller(w).scrollTop).toBe(100)
  })

  it('opens earlier when a slot starts earlier', async () => {
    LOGS.push({ id: 3, date: '2026-07-22', hour_in: '05:30:00.000', hour_out: '06:00:00.000', activity: null })
    try {
      const w = await open()
      await flushPromises()
      expect(scroller(w).scrollTop).toBe(5 * 48 - 12)
    } finally {
      LOGS.pop()
    }
  })
})

describe('the hours view switch (issues/492)', () => {
  it('remembers the view shown, for «Hores» in the menu', () => {
    mount(HoursViewSwitch, {
      global: { plugins: [createPinia(), Buefy], mocks: { $route: { path: '/hores/dia' } }, stubs: { 'router-link': { template: '<a><slot /></a>' } } }
    })
    expect(localStorage.getItem('hours-view')).toBe('dia')
  })

  it('carries one «Fitxa l\'entrada» for the person logged in, which opens a slot now', async () => {
    const w = mount(HoursViewSwitch, {
      global: { plugins: [createPinia(), Buefy], mocks: { $route: { path: '/dedicacio' } }, stubs: { 'router-link': { template: '<a><slot /></a>' } } }
    })
    await flushPromises()
    const button = w.findAll('button').find(b => b.text().includes("Fitxa l'entrada"))
    expect(button).toBeTruthy()
    await button.trigger('click')
    await flushPromises()
    expect(post).toHaveBeenCalledWith('workday-logs', expect.objectContaining({ users_permissions_user: 5, hour_out: null, activity: null }))
  })
})
