// issues/462 (Joel, la Diligència): a red counter next to the side menu entry,
// per person, of what she hasn't seen: incidences, the answers to her delivery
// point requests, her new invoices, the inbox invoices assigned to her, and
// the tasks given to her or commented (a dot on the card). Opening the
// element, or changing it, takes it off.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

const get = vi.fn()
const post = vi.fn().mockResolvedValue({ data: {} })
const put = vi.fn().mockResolvedValue({ data: {} })
vi.mock('@/service/index', () => ({ default: () => ({ get, post, put }) }))

import { useNotifications } from '@/stores/notifications'
import { menuItemMark } from '@/domain/menuMarks'
import { usePointRequestAlerts } from '@/stores/pointRequestAlerts'
import IncidencesTable from '@/components/IncidencesTable.vue'
import InvoiceInbox from '@/views/InvoiceInbox.vue'
import DeliveryPointRequest from '@/views/DeliveryPointRequest.vue'
import menu from '@/service/menu'

beforeEach(() => {
  setActivePinia(createPinia())
  get.mockReset()
  post.mockClear()
  put.mockClear()
})

const flatMenu = () => menu.filter(Array.isArray).flat()

describe('the notifications store', () => {
  it('reads her counts', async () => {
    get.mockResolvedValue({ data: { incidence: 2, invoice: 1, task: '3' } })
    const n = useNotifications()
    await n.refresh()
    expect(get).toHaveBeenCalledWith('notifications/counts')
    expect(n.counts).toEqual({ incidence: 2, point_request: 0, invoice: 1, inbox: 0, task: 3 })
  })

  // (the incidences' counter is the server's, issues/496: notificationsOpen496.spec.js)
  it('loads the elements of a kind and marks one as read', async () => {
    get.mockResolvedValue({ data: [{ item: 5, event: 'reply', text: 'Comanda #3: ok' }, { item: 6, event: 'created' }] })
    const n = useNotifications()
    await n.load('invoice')
    expect(n.isNew('invoice', 5)).toBe(true)
    expect(n.countOf('invoice')).toBe(2)
    expect(n.noteOf('invoice', 5).text).toBe('Comanda #3: ok')
    await n.markRead('invoice', 5)
    expect(post).toHaveBeenCalledWith('notifications/read', { kind: 'invoice', ids: [5] })
    expect(n.isNew('invoice', 5)).toBe(false)
    expect(n.countOf('invoice')).toBe(1)
    // one that came after the list was loaded: the server is told all the
    // same, and the counter is read again when it cleared it (review)
    post.mockClear()
    post.mockResolvedValueOnce({ data: { cleared: 1 } })
    get.mockResolvedValue({ data: { invoice: 0 } })
    await n.markRead('invoice', 99)
    expect(post).toHaveBeenCalledWith('notifications/read', { kind: 'invoice', ids: [99] })
    expect(get).toHaveBeenCalledWith('notifications/counts')
  })

  it('forgets what her own change took away, without asking', async () => {
    get.mockResolvedValue({ data: [{ item: 3 }] })
    const n = useNotifications()
    await n.load('inbox')
    n.forget('inbox', 3)
    expect(n.countOf('inbox')).toBe(0)
    expect(post).not.toHaveBeenCalled()
  })

  it('no counters when the server cannot tell', async () => {
    get.mockRejectedValue(new Error('500'))
    const n = useNotifications()
    await n.refresh()
    expect(n.countOf('incidence')).toBe(0)
  })
})

describe('the side menu', () => {
  it('Incidències, Factures (members) and Despeses carry their counter', () => {
    const badgeOf = to => (flatMenu().find(i => i.to === to) || {}).badge
    expect(badgeOf('/incidencies')).toBe('incidences')
    expect(badgeOf('/factures-proveidor')).toBe('invoices')
    expect(badgeOf('/factures-rebudes')).toBe('inbox')
  })

  it('a red number with what it stands for', () => {
    const n = useNotifications()
    expect(menuItemMark({ badge: 'incidences' })).toBe(null)
    n.counts.incidence = 2
    n.counts.invoice = 1
    n.counts.inbox = 1
    expect(menuItemMark({ badge: 'incidences' })).toEqual({ count: 2, late: true, title: '2 incidències obertes o amb novetats' })
    expect(menuItemMark({ badge: 'invoices' }).title).toBe('1 factura nova')
    expect(menuItemMark({ badge: 'inbox' }).title).toBe('1 factura de la safata assignada a tu')
  })

  it('Poblacions i rutes: the office\'s requests to decide plus the answers to hers', () => {
    usePointRequestAlerts().count = 2
    useNotifications().counts.point_request = 1
    const mark = menuItemMark({ badge: 'pointRequests' })
    expect(mark.count).toBe(3)
    expect(mark.title).toContain("1 resposta a una consulta de punt d'entrega")
  })
})

describe('Incidències', () => {
  const view = () => {
    const notes = useNotifications()
    return {
      ...IncidencesTable.data.call({}),
      notes,
      newIds: [4, 9],
      isAdmin: true,
      currentUserId: 1
    }
  }

  it('«Amb novetats» lists the ones with news, whatever their state', () => {
    const c = view()
    c.onlyNew = true
    expect(IncidencesTable.methods.filterParams.call(c)).toEqual({ id_in: [4, 9] })
    c.onlyNew = false
    expect(IncidencesTable.methods.filterParams.call(c)).toEqual({ state_in: ['open', 'wip'] })
  })

  it('opening one is seeing it', async () => {
    const c = view()
    c.incidences = []
    c.responseText = {}
    c.notes = { markRead: vi.fn() }
    get.mockResolvedValue({ data: { id: 4, order: null } })
    await IncidencesTable.methods.select.call(c, 4)
    expect(c.notes.markRead).toHaveBeenCalledWith('incidence', 4)
  })
})

describe('Safata de factures: assigned to a person', () => {
  const view = () => ({
    ...InvoiceInbox.data.call({}),
    $buefy: { snackbar: { open: vi.fn() } },
    notes: { forget: vi.fn(), markRead: vi.fn(), isNew: id => id === 1 },
    personName: InvoiceInbox.methods.personName,
    userById (id) { return InvoiceInbox.methods.userById.call(this, id) }
  })

  it('assigning saves the person and says to whom', async () => {
    const c = view()
    c.users = [{ id: 4, username: 'anna', display_name: 'Anna' }]
    c.items = [{ id: 1, state: 'pending', assigned_user_id: null }]
    await InvoiceInbox.methods.assign.call(c, c.items[0], 4)
    expect(put).toHaveBeenCalledWith('invoice-inboxes/1', { assigned_user_id: 4 })
    expect(c.items[0].assigned_user_id).toBe(4)
    expect(c.$buefy.snackbar.open.mock.calls[0][0].message).toBe('Assignada a Anna')
    // the same person again: nothing
    put.mockClear()
    await InvoiceInbox.methods.assign.call(c, c.items[0], 4)
    expect(put).not.toHaveBeenCalled()
  })

  it('only the active full-access people can be picked', () => {
    const c = {
      personName: InvoiceInbox.methods.personName,
      users: [
        { id: 1, username: 'b', permissions: [{ permission: 'projects' }] },
        { id: 2, username: 'a', permissions: [{ permission: 'orders' }] },
        { id: 3, username: 'c', blocked: true, permissions: [{ permission: 'admin' }] },
        { id: 4, username: 'd', permissions: [{ permission: 'admin' }] }
      ]
    }
    expect(InvoiceInbox.computed.assignable.call(c).map(u => u.id)).toEqual([1, 4])
  })

  it('«Només les assignades a mi»', () => {
    const c = { onlyMine: true, me: 4, items: [{ id: 1, assigned_user_id: 4 }, { id: 2, assigned_user_id: 5 }, { id: 3 }] }
    expect(InvoiceInbox.computed.shownItems.call(c).map(i => i.id)).toEqual([1])
    expect(InvoiceInbox.computed.mineCount.call(c)).toBe(1)
  })
})

describe('Consulta de nou punt d\'entrega: the answers to hers', () => {
  it('marks the answered ones for this visit and sees them', async () => {
    get.mockResolvedValue({ data: [{ item: 7 }, { item: 8 }] })
    const c = { requests: [{ id: 7 }, { id: 9 }], freshIds: [] }
    await DeliveryPointRequest.methods.showAnswers.call(c)
    expect(c.freshIds).toEqual([7])
    expect(post).toHaveBeenCalledWith('notifications/read', { kind: 'point_request', ids: [7, 8] })
  })
})

describe('Incidències with news', () => {
  // review of 2026-12-21 (e2e orders.spec): opening on «Amb novetats» by
  // itself hid the incidence she had just created from the order
  it('opens as always: the button stands out, the list is not filtered by itself', async () => {
    const notes = useNotifications()
    get.mockImplementation(url => Promise.resolve({
      data: url === 'users/me' ? { id: 1, permissions: [{ permission: 'orders' }] }
        : url === 'notifications/mine?kind=incidence' ? [{ item: 4 }]
        : []
    }))
    const c = {
      ...IncidencesTable.data.call({}),
      $route: { query: {} },
      notes,
      get newCount () { return Object.keys(notes.items.incidence || {}).length },
      loadData: vi.fn(),
      select: vi.fn()
    }
    await IncidencesTable.mounted.call(c)
    expect(c.onlyNew).toBe(false)
    expect(c.loadData).toHaveBeenCalled()
  })
})

describe('review of 2026-12-21', () => {
  it('with «Amb novetats» the state tabs and the average still count every incidence', async () => {
    get.mockResolvedValue({ data: 0 })
    const c = { ...IncidencesTable.data.call({}), onlyNew: true, newIds: [4], isAdmin: true, currentUserId: 1 }
    c.filterParams = IncidencesTable.methods.filterParams.bind(c)
    c.createdOf = IncidencesTable.methods.createdOf
    await IncidencesTable.methods.loadStateCounts.call(c)
    await IncidencesTable.methods.loadAvgClose.call(c)
    for (const [, opts] of get.mock.calls) expect(opts.params).not.toHaveProperty('id_in')
  })

  it('a failed assignment puts the inbox select back', async () => {
    put.mockRejectedValueOnce({ data: { error: { message: 'Aquesta persona no pot revisar la safata de factures' } } })
    const c = {
      ...InvoiceInbox.data.call({}),
      $buefy: { snackbar: { open: vi.fn() } },
      notes: { forget: vi.fn() },
      personName: InvoiceInbox.methods.personName,
      userById (id) { return InvoiceInbox.methods.userById.call(this, id) }
    }
    c.items = [{ id: 1, state: 'pending', assigned_user_id: null }]
    const before = c.items[0]
    await InvoiceInbox.methods.assign.call(c, c.items[0], 6)
    expect(c.items[0].assigned_user_id).toBe(null)
    expect(c.items[0]).not.toBe(before)
    expect(c.assignTick).toBe(1)
    expect(c.$buefy.snackbar.open.mock.calls[0][0].message).toBe('Aquesta persona no pot revisar la safata de factures')
  })
})
