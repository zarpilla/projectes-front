// issues/492 — Hores, Mes: on a wide screen an entry opens in the side panel
// (the one of Setmana / Dia) and its box is outlined; on a narrow one, or for
// an old running counter, in the dialog. A drop the API refuses keeps its
// error on screen: «Hores mogudes» no longer hides it.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'
import VCalendar from 'v-calendar'

globalThis.ResizeObserver ??= class { observe () {} unobserve () {} disconnect () {} }

const get = vi.fn(async () => ({ data: [] }))
const put = vi.fn(async (url, data) => ({ data }))
const post = vi.fn(async () => ({ data: { id: 50 } }))
vi.mock('@/service/index', () => ({ default: () => ({ get, put, post, delete: vi.fn() }) }))
import DedicationInput from '@/components/DedicationInput.vue'

const realMatchMedia = window.matchMedia
const screen = width => {
  window.matchMedia = query => {
    const min = /min-width:\s*(\d+)px/.exec(query)
    const max = /max-width:\s*(\d+)px/.exec(query)
    const matches = min ? width >= +min[1] : max ? width <= +max[1] : false
    return { matches, addEventListener () {}, removeEventListener () {}, addListener () {}, removeListener () {} }
  }
}

async function mountInput () {
  const w = mount(DedicationInput, {
    props: { date1: new Date(2026, 11, 1), date2: new Date(2026, 11, 31), user: 5, users: [], projects: [{ id: 1, name: 'Web' }] },
    global: {
      plugins: [createPinia(), Buefy, [VCalendar, { componentPrefix: 'v' }]],
      stubs: { 'download-excel': true, 'kk-progress': true, 'b-modal': true, 'modal-box-dedication': true }
    }
  })
  await flushPromises()
  vi.spyOn(w.vm.$buefy.snackbar, 'open').mockImplementation(() => {})
  return w
}

const entry = { id: 7, date: '2026-12-22', hours: 2, description: 'x', project: { id: 1, name: 'Web' }, users_permissions_user: { id: 5 } }
const attrOf = a => ({ customData: { type: 'activity', a } })
// [dialog, panel]: the two instances of the form, in the order of the template
const activeOf = w => w.findAll('modal-box-dedication-stub').filter(c => c.attributes('panel') !== undefined).map(c => ({ panel: c.attributes('panel') === 'true', active: c.attributes('isactive') === 'true' }))

beforeEach(() => { put.mockClear(); post.mockClear() })
afterEach(() => { window.matchMedia = realMatchMedia })

describe('the entry of Mes: panel or dialog (issues/492)', () => {
  it('on a wide screen opens in the panel and outlines its box', async () => {
    screen(1440)
    const w = await mountInput()
    w.vm.showModal({ ...entry })
    await flushPromises()
    expect(w.vm.usePanel).toBe(true)
    expect(activeOf(w)).toEqual([{ panel: false, active: false }, { panel: true, active: true }])
    expect(w.vm.isOpenEntry(attrOf(entry))).toBe(true)
    expect(w.vm.isOpenEntry(attrOf({ ...entry, id: 8 }))).toBe(false)
    // the panel's own Cancel·la closes it
    w.vm.panelCancel()
    expect(w.vm.isModalEditActive).toBe(false)
    expect(w.vm.isOpenEntry(attrOf(entry))).toBe(false)
  })

  it('on a narrow screen opens in the dialog, no box outlined', async () => {
    screen(900)
    const w = await mountInput()
    w.vm.showModal({ ...entry })
    await flushPromises()
    expect(w.vm.usePanel).toBe(false)
    expect(activeOf(w)).toEqual([{ panel: false, active: true }, { panel: true, active: false }])
    expect(w.vm.isOpenEntry(attrOf(entry))).toBe(false)
    // a close of the (inactive) panel does not close the dialog
    w.vm.panelCancel()
    expect(w.vm.isModalEditActive).toBe(true)
  })

  it('follows the window when it is resized', async () => {
    screen(1440)
    const w = await mountInput()
    expect(w.vm.usePanel).toBe(true)
    screen(900)
    window.dispatchEvent(new Event('resize'))
    expect(w.vm.usePanel).toBe(false)
  })

  it('an old running counter opens in the dialog, even on a wide screen', async () => {
    screen(1440)
    const w = await mountInput()
    w.vm.counter = { id: 3, start: '2026-12-15 09:00:00' }
    await w.vm.showModalCounter()
    await flushPromises()
    expect(w.vm.usePanel).toBe(false)
    expect(activeOf(w)[0]).toEqual({ panel: false, active: true })
    expect(post).not.toHaveBeenCalled()
  })
})

// 2026-12-16: the panel is beside the calendar, not over it: the entry open
// in it is framed and the rest of the month dimmed, as clear as the dialog was
describe('the entry open in the panel stands out (issues/492)', () => {
  it('the calendar dims the rest and frames the day while the panel is open', async () => {
    screen(1440)
    const w = await mountInput()
    expect(w.find('.custom-calendar').classes()).not.toContain('has-focus')
    await w.vm.showModal({ ...entry })
    await flushPromises()
    expect(w.vm.panelFocus).toEqual({ id: 7, date: '2026-12-22' })
    expect(w.find('.custom-calendar').classes()).toContain('has-focus')
    w.vm.panelCancel()
    await flushPromises()
    expect(w.vm.panelFocus).toBe(null)
    expect(w.find('.custom-calendar').classes()).not.toContain('has-focus')
  })

  it('a day opened for new hours is the one framed', async () => {
    screen(1440)
    const w = await mountInput()
    await w.vm.showModal({ date: '2026-12-09' })
    expect(w.vm.panelFocus).toEqual({ id: null, date: '2026-12-09' })
  })

  it('not in the dialog, which covers the month already', async () => {
    screen(900)
    const w = await mountInput()
    await w.vm.showModal({ ...entry })
    expect(w.vm.panelFocus).toBe(null)
  })
})

// 2026-12-16: a second click on the entry open in the panel closes it; changes
// not saved are asked about before another click drops them
describe('clicks while the panel shows hours (issues/492)', () => {
  const other = { ...entry, id: 8, description: 'y' }
  const openWith = async (dirty) => {
    screen(1440)
    const w = await mountInput()
    await w.vm.showModal({ ...entry })
    await flushPromises()
    w.vm.$refs.entryPanel.isDirty = () => dirty
    return w
  }
  const answer = (w, yes) => vi.spyOn(w.vm.$buefy.dialog, 'confirm').mockImplementation(o => (yes ? o.onConfirm() : o.onCancel()))

  it('the same entry again: the panel closes', async () => {
    const w = await openWith(false)
    await w.vm.showModal({ ...entry })
    expect(w.vm.isModalEditActive).toBe(false)
  })

  it('another entry: the panel shows it', async () => {
    const w = await openWith(false)
    await w.vm.showModal({ ...other })
    expect(w.vm.isModalEditActive).toBe(true)
    expect(w.vm.dedicationObject.id).toBe(8)
  })

  it('with changes, «Continua editant» keeps the entry open as it was', async () => {
    const w = await openWith(true)
    const confirm = answer(w, false)
    await w.vm.showModal({ ...other })
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ confirmText: 'Descarta els canvis', cancelText: 'Continua editant' }))
    expect(w.vm.dedicationObject.id).toBe(7)
    await w.vm.showModal({ ...entry })
    expect(w.vm.isModalEditActive).toBe(true)
  })

  it('with changes, «Descarta els canvis» goes on: closes, or shows the other one', async () => {
    const w = await openWith(true)
    answer(w, true)
    await w.vm.showModal({ ...other })
    expect(w.vm.dedicationObject.id).toBe(8)
    await w.vm.showModal({ ...other })
    expect(w.vm.isModalEditActive).toBe(false)
  })

  it('no question without changes', async () => {
    const w = await openWith(false)
    const confirm = answer(w, true)
    await w.vm.showModal({ ...other })
    expect(confirm).not.toHaveBeenCalled()
  })
})

describe('a drop the API refuses (issues/492)', () => {
  it('shows the error and not «Hores mogudes»', async () => {
    screen(1440)
    const w = await mountInput()
    put.mockRejectedValueOnce({ response: { data: { error: { message: 'Tancat' } } } })
    const dragEvent = { dataTransfer: { setData () {}, effectAllowed: '' }, preventDefault () {} }
    w.vm.dragStartEntry(dragEvent, attrOf(entry))
    await w.vm.dropOnDay(dragEvent, { date: new Date('2026-12-23T12:00:00') })
    const messages = w.vm.$buefy.snackbar.open.mock.calls.map(c => c[0].message)
    expect(messages).toEqual(["No s'han pogut desar les hores: Tancat"])
  })
})
