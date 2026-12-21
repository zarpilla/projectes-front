// issues/492 — «Hores», week view, with the pointer: a slot with a project
// dragged over clocked time without one takes that time; its top and bottom
// resize it (never past 23:59, Strapi refuses 24:00); hours without a time
// dropped on the grid get a slot; «Esborra» deletes the slot and its hours;
// a free slot moved next to others joins only the ones it touches.
// The API is a small in-memory register, so the tests check what is left.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'

let logs = []
let activities = []
let nextId = 500
const NAMES = { 3: 'Web', 4: 'Fira' }
const toLog = data => ({ ...data, activity: data.activity ? activities.find(a => a.id === data.activity) || { id: data.activity } : null })
const get = vi.fn(async url => {
  if (url.startsWith('users')) return { data: [{ id: 5, username: 'Anna' }] }
  if (url.startsWith('workday-logs')) return { data: logs.map(l => ({ ...l })) }
  if (url.startsWith('activities/calendar')) return { data: activities.map(a => ({ ...a })) }
  if (url.startsWith('projects/basic')) return { data: [{ id: 3, name: 'Web' }, { id: 4, name: 'Fira' }] }
  return { data: [] }
})
const post = vi.fn(async (url, data) => {
  const row = { ...data, id: nextId++ }
  if (url === 'workday-logs') logs.push(toLog(row))
  if (url === 'activities') activities.push({ ...row, project: { id: data.project } })
  return { data: row }
})
const put = vi.fn(async (url, data) => {
  const [kind, id] = url.split('/')
  if (kind === 'workday-logs') {
    const i = logs.findIndex(l => l.id === +id)
    logs[i] = { ...logs[i], ...('activity' in data ? toLog(data) : data) }
  } else {
    const a = activities.find(x => x.id === +id)
    Object.assign(a, data, data.project ? { project: { id: data.project, name: NAMES[data.project] } } : {})
  }
  return { data }
})
const del = vi.fn(async url => {
  const [kind, id] = url.split('/')
  if (kind === 'workday-logs') logs = logs.filter(l => l.id !== +id)
  else activities = activities.filter(a => a.id !== +id)
  return { data: {} }
})
vi.mock('@/service/index', () => ({ default: () => ({ get, post, put, delete: del }) }))
import HoresCalendari from '@/views/HoresCalendari.vue'

const PX = 48 // PX_PER_HOUR of the grid
const open = async () => {
  const w = mount(HoresCalendari, {
    props: { mode: 'setmana' },
    global: {
      plugins: [createPinia(), Buefy],
      mocks: { $route: { path: '/hores/setmana', query: { data: '2026-07-20' } } },
      stubs: { 'router-link': { template: '<a><slot /></a>' } }
    }
  })
  await flushPromises()
  await flushPromises()
  vi.spyOn(w.vm.$buefy.snackbar, 'open').mockImplementation(() => {})
  vi.spyOn(w.vm.$buefy.toast, 'open').mockImplementation(() => {})
  return w
}
// jsdom has no layout: every column is at x = 0, so clientX 0 is Monday and
// any other x keeps the day the drag started on
const down = { button: 0, clientX: 7, clientY: 0, preventDefault () {}, pointerType: 'mouse' }
const drag = async (w, block, kind, { dy = 0, monday = false } = {}) => {
  w.vm.onBlockDown(down, block, kind)
  w.vm.onMove({ clientX: monday ? 0 : 7, clientY: dy })
  await w.vm.onUp()
  await flushPromises()
}
const block = (w, id) => w.vm.allBlocks.find(b => b.id === id)
const times = l => `${l.hour_in.slice(0, 5)}–${l.hour_out ? l.hour_out.slice(0, 5) : ''}`
const freeOn = date => logs.filter(l => l.date === date && !l.activity).map(times).sort()

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('user', JSON.stringify({ id: 5 }))
  activities = [
    { id: 10, date: '2026-07-21', hours: 2, description: 'Fitxes', project: { id: 3, name: 'Web' } },
    { id: 11, date: '2026-07-20', hours: 1.5, project: { id: 4, name: 'Fira' } }
  ]
  logs = [
    { id: 1, date: '2026-07-20', hour_in: '08:00:00.000', hour_out: '16:00:00.000', activity: null },
    { id: 2, date: '2026-07-21', hour_in: '09:00:00.000', hour_out: '11:00:00.000', activity: activities[0] }
  ]
  get.mockClear(); post.mockClear(); put.mockClear(); del.mockClear()
})

describe('Hores, week view, with the pointer (issues/492)', () => {
  it('a slot with a project moved onto free time takes it: the free time is cut around it', async () => {
    const w = await open()
    await drag(w, block(w, 2), 'move', { dy: PX, monday: true })
    const moved = logs.find(l => l.id === 2)
    expect([moved.date, times(moved)]).toEqual(['2026-07-20', '10:00–12:00'])
    expect(activities.find(a => a.id === 10)).toMatchObject({ date: '2026-07-20', hours: 2, project: { id: 3 } })
    expect(freeOn('2026-07-20')).toEqual(['08:00–10:00', '12:00–16:00'])
    expect(w.vm.$buefy.toast.open).not.toHaveBeenCalled()
  })

  it('no drag starts while a save is under way: it would carve the slots as they were', async () => {
    const w = await open()
    w.vm.saving = true
    w.vm.onBlockDown(down, block(w, 2), 'move')
    expect(w.vm.drag).toBe(null)
    w.vm.saving = false
    w.vm.dragSaving = true
    w.vm.onBlockDown(down, block(w, 2), 'move')
    expect(w.vm.drag).toBe(null)
    w.vm.dragSaving = false
    // and a drag in progress blocks the next one until it is saved
    w.vm.onBlockDown(down, block(w, 2), 'move')
    w.vm.onMove({ clientX: 0, clientY: PX })
    const saved = w.vm.onUp()
    expect(w.vm.dragSaving).toBe(true)
    await saved
    await flushPromises()
    expect(w.vm.dragSaving).toBe(false)
  })

  it('a click that wobbles is a click: nothing moves, the slot is selected', async () => {
    const w = await open()
    w.vm.onBlockDown(down, block(w, 2), 'move')
    w.vm.onMove({ clientX: 9, clientY: 3 })
    await w.vm.onUp()
    expect(put).not.toHaveBeenCalled()
    expect(w.vm.selected.id).toBe(2)
  })

  it('its top and its bottom resize it, and its hours follow', async () => {
    const w = await open()
    await drag(w, block(w, 2), 'top', { dy: -PX })
    expect(times(logs.find(l => l.id === 2))).toBe('08:00–11:00')
    expect(activities.find(a => a.id === 10).hours).toBe(3)
    await drag(w, block(w, 2), 'bottom', { dy: PX / 2 })
    expect(times(logs.find(l => l.id === 2))).toBe('08:00–11:30')
    expect(activities.find(a => a.id === 10).hours).toBe(3.5)
  })

  it('the bottom stops at 23:59, never 24:00', async () => {
    const w = await open()
    await drag(w, block(w, 2), 'bottom', { dy: 30 * PX })
    expect(times(logs.find(l => l.id === 2))).toBe('09:00–23:59')
    expect(put.mock.calls.flatMap(([, d]) => [d.hour_in, d.hour_out])).not.toContain('24:00:00.000')
  })

  it('hours without a time dropped on the grid get a slot as long as them', async () => {
    const w = await open()
    expect(w.vm.unslotted.map(a => a.id)).toContain(11)
    const start = w.vm.range.start
    w.vm.onTrayDown(down, activities.find(a => a.id === 11))
    // to 10:00 of Monday
    w.vm.onMove({ clientX: 0, clientY: ((600 - start) / 60) * PX })
    await w.vm.onUp()
    await flushPromises()
    const placed = logs.find(l => l.activity && l.activity.id === 11)
    expect([placed.date, times(placed)]).toEqual(['2026-07-20', '10:00–11:30'])
    expect(freeOn('2026-07-20')).toEqual(['08:00–10:00', '11:30–16:00'])
    expect(w.vm.unslotted.map(a => a.id)).not.toContain(11)
  })

  it('«Esborra» deletes the slot and its hours', async () => {
    const w = await open()
    w.vm.select(block(w, 2))
    await w.vm.deleteSelected()
    expect(del).toHaveBeenCalledWith('activities/10')
    expect(del).toHaveBeenCalledWith('workday-logs/2')
    expect(logs.map(l => l.id)).toEqual([1])
    expect(w.vm.selected).toBeNull()
  })

  it('a free slot moved next to others joins the one it touches; the rest stay as they are', async () => {
    logs = [
      { id: 1, date: '2026-07-20', hour_in: '08:00:00.000', hour_out: '10:00:00.000', activity: null },
      { id: 4, date: '2026-07-20', hour_in: '10:00:00.000', hour_out: '12:00:00.000', activity: null },
      { id: 5, date: '2026-07-20', hour_in: '14:00:00.000', hour_out: '15:00:00.000', activity: null }
    ]
    activities = []
    const w = await open()
    await drag(w, block(w, 5), 'move', { dy: -2 * PX })
    // 5 now 12:00–13:00: it joins 4, which it touches; 1 and 4 were two entries and stay two
    expect(freeOn('2026-07-20')).toEqual(['08:00–10:00', '10:00–13:00'])
    expect(logs.map(l => l.id).sort()).toEqual([1, 4])
  })

  it('a refused save tells why and draws the register again', async () => {
    const w = await open()
    put.mockRejectedValueOnce({ response: { data: { error: { message: 'Tancat' } } } })
    get.mockClear()
    await drag(w, block(w, 2), 'move', { dy: PX })
    expect(w.vm.$buefy.toast.open).toHaveBeenCalledWith(expect.objectContaining({ message: "No s'ha pogut desar: Tancat", type: 'is-danger' }))
    expect(get).toHaveBeenCalledWith(expect.stringContaining('workday-logs'))
    expect(w.vm.drag).toBeNull()
  })

  // 2026-12-16: a click on hours «Sense hora» did nothing (only a drag placed
  // them); it shows them in the panel, as in Mes, to read, change or delete
  describe('hours without a time, clicked', () => {
    const click = async (w, a) => {
      w.vm.onTrayDown(down, a)
      await w.vm.onUp()
      await flushPromises()
    }
    const tray = w => w.vm.days.find(d => d.date === '2026-07-20').tray.find(a => a.id === 11)
    const panel = w => w.findComponent({ name: 'ModalBoxDedication' })

    it('open in the same form, Entrada and Sortida empty', async () => {
      const w = await open()
      await click(w, tray(w))
      expect(post).not.toHaveBeenCalled()
      expect(w.vm.selected).toMatchObject({ tray: true, activityId: 11 })
      expect(panel(w).props('dedicationObject')).toMatchObject({ id: 11, hours: 1.5, project: { id: 4, name: 'Fira' } })
      expect(panel(w).props('title')).toBe('Hores')
      expect(panel(w).vm.form.hour_in).toBe('')
      expect(panel(w).vm.form.hour_out).toBe('')
      expect(w.find('.hc-chip.is-selected').exists()).toBe(true)
    })

    // 2026-12-16: one form for both; an entry typed gives the hours their slot
    it('an entry typed: a slot from it as long as the hours, the free time giving way', async () => {
      const w = await open()
      await click(w, tray(w))
      await w.vm.saveForm({ id: 11, date: new Date(2026, 6, 20), hours: '1,5', hour_in: '10:00', hour_out: '', project: 4, description: '' })
      await flushPromises()
      const slot = logs.find(l => l.activity && l.activity.id === 11)
      expect([slot.date, times(slot)]).toEqual(['2026-07-20', '10:00–11:30'])
      expect(freeOn('2026-07-20')).toEqual(['08:00–10:00', '11:30–16:00'])
      expect(activities.find(a => a.id === 11).hours).toBe(1.5)
      expect(w.vm.selected.id).toBe(slot.id)
    })

    it('a slot with its times cleared: its hours go «Sense hora», the slot leaves the register', async () => {
      const w = await open()
      w.vm.select(block(w, 2))
      await w.vm.saveForm({ id: 10, date: new Date(2026, 6, 21), hours: '2', hour_in: '', hour_out: '', project: 3, description: 'Fitxes' })
      await flushPromises()
      expect(logs.find(l => l.id === 2)).toBeUndefined()
      expect(activities.find(a => a.id === 10)).toMatchObject({ hours: 2, date: '2026-07-21', description: 'Fitxes' })
      expect(w.vm.days.find(d => d.date === '2026-07-21').tray.map(a => a.id)).toEqual([10])
      expect(w.vm.selected).toMatchObject({ tray: true, activityId: 10 })
    })

    it('another date in the form moves the slot and its hours', async () => {
      const w = await open()
      w.vm.select(block(w, 2))
      await w.vm.saveForm({ id: 10, date: new Date(2026, 6, 22), hours: '2', hour_in: '09:00', hour_out: '11:00', project: 3, description: 'Fitxes' })
      await flushPromises()
      expect(logs.find(l => l.id === 2).date).toBe('2026-07-22')
      expect(activities.find(a => a.id === 10).date).toBe('2026-07-22')
    })

    it('saved from the panel: the activity changes, no slot is made', async () => {
      const w = await open()
      await click(w, tray(w))
      await w.vm.saveForm({ id: 11, date: new Date(2026, 6, 20), hours: '2,5', project: 4, description: 'Estand', slotId: null, hour_in: '', hour_out: '', counter: null })
      await flushPromises()
      expect(put).toHaveBeenCalledWith('activities/11', expect.objectContaining({ date: '2026-07-20', hours: 2.5, description: 'Estand' }))
      expect(post).not.toHaveBeenCalled()
      expect(logs).toHaveLength(2)
      expect(w.vm.selected).toMatchObject({ tray: true, activityId: 11 })
    })

    it('hours that are not a number are refused', async () => {
      const w = await open()
      await click(w, tray(w))
      await w.vm.saveForm({ id: 11, date: new Date(2026, 6, 20), hours: 'molt', project: 4 })
      expect(put).not.toHaveBeenCalled()
      expect(w.vm.$buefy.toast.open).toHaveBeenCalledWith(expect.objectContaining({ type: 'is-danger' }))
    })

    it('deleted from the panel: the activity goes, the register stays', async () => {
      const w = await open()
      await click(w, tray(w))
      await w.vm.deleteSelected()
      await flushPromises()
      expect(del).toHaveBeenCalledWith('activities/11')
      expect(activities.map(a => a.id)).toEqual([10])
      expect(logs).toHaveLength(2)
      expect(w.vm.selected).toBe(null)
    })

    it('a drag still places them on the grid', async () => {
      const w = await open()
      w.vm.onTrayDown(down, tray(w))
      w.vm.onMove({ clientX: 0, clientY: PX * 3 })
      await w.vm.onUp()
      await flushPromises()
      expect(logs.some(l => l.activity && l.activity.id === 11)).toBe(true)
    })
  })

  // 2026-12-16: a second click on the slot open in the panel closes it;
  // changes not saved are asked about before another click drops them
  describe('clicks while the panel shows a slot', () => {
    const click = async (w, b) => {
      w.vm.onBlockDown(down, b, 'move')
      await w.vm.onUp()
      await flushPromises()
    }
    const answer = (w, yes) => vi.spyOn(w.vm.$buefy.dialog, 'confirm').mockImplementation(o => (yes ? o.onConfirm() : o.onCancel()))

    it('the same slot again: the panel closes', async () => {
      const w = await open()
      await click(w, block(w, 2))
      expect(w.vm.selected.id).toBe(2)
      await click(w, block(w, 2))
      expect(w.vm.selected).toBe(null)
    })

    it('with changes, «Continua editant» keeps it; «Descarta els canvis» shows the other', async () => {
      const w = await open()
      await click(w, block(w, 2))
      w.vm.$refs.panel.isDirty = () => true
      answer(w, false)
      await click(w, block(w, 1))
      expect(w.vm.selected.id).toBe(2)
      w.vm.$buefy.dialog.confirm.mockRestore()
      answer(w, true)
      await click(w, block(w, 1))
      expect(w.vm.selected.id).toBe(1)
    })

    it('«Afegeix hores» asks too before dropping the changes', async () => {
      const w = await open()
      await click(w, block(w, 2))
      w.vm.$refs.panel.isDirty = () => true
      answer(w, false)
      await w.vm.addEntry()
      expect(w.vm.selected.id).toBe(2)
    })
  })
})

