// Orders selection bar (issues/497): next to the boxes and kg of the checked
// orders, the amount in euros, formatted like the «Import» figure above;
// cancelled orders left out as in the other sums.
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'

const get = vi.fn(async url => {
  if (url === 'users/me') return { data: { id: 1, permissions: [{ permission: 'orders_admin' }] } }
  if (String(url).startsWith('users')) return { data: [{ id: 1, username: 'carla', fullname: 'Carla' }] }
  return { data: [] }
})
vi.mock('@/service/index', () => ({ default: () => ({ get, put: vi.fn(async () => ({ data: {} })), post: vi.fn(async () => ({ data: {} })) }) }))
import OrdersTable from '@/components/OrdersTable.vue'
import { formatMoney } from '@/helpers/format-number'

const mountTable = async () => {
  const wrapper = mount(OrdersTable, {
    global: {
      plugins: [createPinia(), Buefy],
      stubs: { 'router-link': true, 'router-view': true, 'download-excel': true },
      mocks: { $route: { meta: {}, query: {}, params: {} }, $router: { push: vi.fn(), replace: vi.fn() } }
    }
  })
  await flushPromises()
  return wrapper
}

describe('OrdersTable selection amount (issues/497)', () => {
  it('shows the euros of the checked orders next to the kg', async () => {
    const wrapper = await mountTable()
    wrapper.vm.checkedRows = [
      { id: 1, status: 'pending', units: 2, kilograms: 10.5, finalPrice: 12.4 },
      { id: 2, status: 'delivered', units: 1, kilograms: 4, finalPrice: 1000 },
      { id: 3, status: 'cancelled', units: 5, kilograms: 50, finalPrice: 99 }
    ]
    await flushPromises()

    const sums = wrapper.find('.selection-bar .selection-sums').text()
    expect(sums).toContain('3 caixes')
    expect(sums).toContain('kg')
    expect(sums).toContain(formatMoney(1012.4))
    expect(sums).not.toContain(formatMoney(1111.4))
    // after the kg
    expect(sums.indexOf(formatMoney(1012.4))).toBeGreaterThan(sums.indexOf('kg'))
  })
})
