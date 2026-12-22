// issues/352: a delivery point has an alternative point (a neighbour who takes
// the boxes when it is closed). The block opens by itself for a «Particular»,
// can be added for any other point, warns that it must be very close, and its
// fields go with the point when it is saved.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import Buefy from 'buefy'
import { ALTERNATIVE_POINT_WARNING, hasAlternativePoint } from '@/domain/deliveryPointForm.js'

let point = null
const put = vi.fn(async () => ({ data: {} }))
const get = vi.fn(async url => {
  if (url === 'users/me') return { data: { id: 3, permissions: [{ permission: 'orders' }] } }
  if (url === 'sectors') return { data: [{ id: 2, name: 'Restauració' }, { id: 5, name: 'Particular' }] }
  if (url.startsWith('cities?')) return { data: [{ id: 1, name: 'Vic' }] }
  if (point && url === `contacts/${point.id}`) return { data: { ...point } }
  return { data: [] }
})
vi.mock('@/service/index', () => ({ default: () => ({ get, put, post: vi.fn(), delete: vi.fn() }) }))
import ContactsUserForm from '@/components/ContactsUserForm.vue'

const mountForm = async (props = {}) => {
  const wrapper = mount(ContactsUserForm, {
    props: { modal: true, ...props },
    global: { plugins: [Buefy, createPinia()], stubs: { 'router-link': true }, mocks: { $route: { params: {}, query: {} } } }
  })
  await flushPromises()
  return wrapper
}
const field = (wrapper, name) => {
  const el = wrapper.find(`[data-test="${name}"]`)
  return el.element.tagName === 'INPUT' ? el : el.find('input')
}
const button = (wrapper, name) => wrapper.findAll('button').find(b => b.text() === name)

beforeEach(() => {
  point = null
  put.mockClear()
})

describe('alternative delivery point (issues/352)', () => {
  it('knows when a point has one', () => {
    expect(hasAlternativePoint({ alt_address: 'C/ Major 3' })).toBe(true)
    expect(hasAlternativePoint({ alt_address: '  ', alt_name: null })).toBe(false)
    expect(hasAlternativePoint(null)).toBe(false)
  })

  it('opens by itself for a Particular, with the warning', async () => {
    const wrapper = await mountForm()
    expect(wrapper.find('[data-test="alternative-point"]').exists()).toBe(false)
    await button(wrapper, 'Particular').trigger('click')
    expect(wrapper.find('[data-test="alternative-point"]').exists()).toBe(true)
    expect(wrapper.text()).toContain(ALTERNATIVE_POINT_WARNING)
  })

  it('is added on request for another sector, and taken away', async () => {
    const wrapper = await mountForm()
    await button(wrapper, 'Restauració').trigger('click')
    await wrapper.find('[data-test="alt-add"]').trigger('click')
    await field(wrapper, 'alt-address').setValue('C/ Major 3, 2n')
    expect(wrapper.vm.form.alt_address).toBe('C/ Major 3, 2n')
    await wrapper.find('[data-test="alt-remove"]').trigger('click')
    expect(wrapper.vm.form.alt_address).toBeNull()
    expect(wrapper.find('[data-test="alternative-point"]').exists()).toBe(false)
  })

  it('shows the one a point has and saves it with the point', async () => {
    point = {
      id: 40, trade_name: 'Bar', name: 'Bar', nif: 'B1', address: 'C/ Nou 1', city: 'Vic', postcode: '08500',
      phone: '600000000', sector: { id: 2 }, owner: { id: 3 }, contact_types: [{ id: 4 }], time_slot_1_ini: 9, time_slot_1_end: 13,
      alt_name: 'Maria', alt_address: 'C/ Nou 3', alt_schedule: 'De 9 a 21 h', alt_phone: '611'
    }
    const wrapper = await mountForm({ id: 40 })
    expect(wrapper.find('[data-test="alternative-point"]').exists()).toBe(true)
    await field(wrapper, 'alt-phone').setValue('622 333 444')
    await wrapper.vm.submit()
    expect(put).toHaveBeenCalled()
    const [url, body] = put.mock.calls[0]
    expect(url).toBe('contacts/40')
    expect(body).toMatchObject({ alt_name: 'Maria', alt_address: 'C/ Nou 3', alt_schedule: 'De 9 a 21 h', alt_phone: '622 333 444' })
  })
})
