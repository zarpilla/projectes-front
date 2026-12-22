// issues/471: «Informe de comandes» gets a «Sòcia» filter. The office picks
// any member (or all) in a searchable list; a member opens the report from her
// menu with the filter locked to herself (the API narrows it too).
import { describe, it, expect, vi, beforeEach } from 'vitest'

const api = { get: vi.fn() }
vi.mock('@/service/index', () => ({ default: () => api }))
import StatsOrders from '@/views/StatsOrders.vue'
import OrdersPivot from '@/components/OrdersPivot.vue'
import menu from '@/service/menu'
import { ROUTE_PERMISSIONS } from '@/domain/routeAccess'
import { reportOwnerLocked, ownerQuery, matchOwners } from '@/domain/ordersReport'

const flush = () => new Promise(resolve => setTimeout(resolve, 0))
const perms = list => list.map(permission => ({ permission }))
const USERS = [
  { id: 5, fullname: 'Verdures Pagès', permissions: perms(['orders']) },
  { id: 3, fullname: 'Arròs del Delta', permissions: perms(['orders']) },
  { id: 9, fullname: 'Oficina', permissions: perms(['orders_admin']) }
]

function answer (me) {
  api.get.mockImplementation(url => {
    if (url.startsWith('years')) return Promise.resolve({ data: [{ id: 1, year: 2026 }] })
    if (url === 'months') return Promise.resolve({ data: Array.from({ length: 12 }, (_, i) => ({ id: i + 1, month: i + 1 })) })
    if (url === 'users/me') return Promise.resolve({ data: me })
    if (url.startsWith('users')) return Promise.resolve({ data: USERS })
    return Promise.reject(new Error(url))
  })
}

describe('the rules', () => {
  it.each([
    [['orders'], true],
    [['orders', 'orders_delivery'], true],
    [['orders_admin'], false],
    [['admin'], false],
    [['projects'], false]
  ])('%j locked: %s', (permissions, locked) => {
    expect(reportOwnerLocked(permissions)).toBe(locked)
  })

  it('asks the API for one member or for all', () => {
    expect(ownerQuery({ id: 5 })).toBe('&owner.id=5')
    expect(ownerQuery(null)).toBe('')
  })

  it('searches the members by name, without accents', () => {
    expect(matchOwners(USERS, 'arros').map(u => u.id)).toEqual([3])
    expect(matchOwners(USERS, '').length).toBe(3)
  })
})

describe('StatsOrders', () => {
  beforeEach(() => { api.get.mockReset() })

  it('locks the filter to the member herself and does not list the others', async () => {
    answer({ id: 5, fullname: 'Verdures Pagès', permissions: perms(['orders']) })
    const vm = { ...StatsOrders.data(), ...StatsOrders.methods, isLoading: true }
    await StatsOrders.methods.getData.call(vm)
    await flush()
    expect(vm.ownerLocked).toBe(true)
    expect(vm.filters.owner).toEqual({ id: 5, label: 'Verdures Pagès' })
    expect(api.get).not.toHaveBeenCalledWith('users?_limit=-1')
    expect(vm.isLoading).toBe(false)
  })

  it('gives the office every member, sorted, and starts with all of them', async () => {
    answer({ id: 9, fullname: 'Oficina', permissions: perms(['orders_admin']) })
    const vm = { ...StatsOrders.data(), ...StatsOrders.methods, isLoading: true }
    await StatsOrders.methods.getData.call(vm)
    await flush()
    expect(vm.ownerLocked).toBe(false)
    expect(vm.filters.owner).toBe(null)
    expect(vm.owners.map(o => o.label)).toEqual(['Arròs del Delta', 'Verdures Pagès'])
  })
})

describe('OrdersPivot', () => {
  beforeEach(() => { api.get.mockReset() })

  it('sends the member of the filter', async () => {
    api.get.mockResolvedValue({ data: [] })
    const vm = {
      ...OrdersPivot.data.call({}),
      year: { id: 1, year: 2026 },
      month: { id: 10, month: 10 },
      owner: { id: 5 },
      $nextTick: () => Promise.resolve(),
      $emit: vi.fn(),
      initializePivotWithViews: vi.fn()
    }
    await OrdersPivot.methods.getData.call(vm)
    expect(api.get).toHaveBeenCalledWith('orders/infoall?_limit=-1&year=2026&month=10&owner.id=5')
  })
})

describe('members reach the report', () => {
  it('opens for orders and orders_admin', () => {
    expect(ROUTE_PERMISSIONS['/estadistiques-comandes']).toEqual(expect.arrayContaining(['orders', 'orders_admin']))
    // the incidences report stays the office's
    expect(ROUTE_PERMISSIONS['/estadistiques-incidencies']).not.toContain('orders')
  })

  it('is in the members menu', () => {
    const item = menu.flat().find(i => i && i.to === '/estadistiques-comandes')
    expect(item.permission).toEqual(expect.arrayContaining(['orders', 'orders_admin']))
  })
})
