// issues/490 (Joel, la Diligència): the office must not overlook a request for
// a new delivery point. A red counter next to «Poblacions i rutes» (and on
// the tab «Consulta i autorització nou punt d'entrega») counts the requests
// not yet approved or rejected, each one once, until each is decided.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'

const get = vi.fn()
vi.mock('@/service/index', () => ({ default: () => ({ get }) }))

import menuList from '@/service/menu'
import AsideMenuItem from '@/components/AsideMenuItem.vue'
import RoutesTabs from '@/components/RoutesTabs.vue'
import { usePointRequestAlerts } from '@/stores/pointRequestAlerts'

const entry = () => menuList[menuList.indexOf('Rutes i punts') + 1].find(i => i.to === '/poblacions-rutes')

const mountItem = async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)', component: { template: '<div />' } }] })
  await router.push('/inici')
  return mount(AsideMenuItem, { props: { item: entry() }, global: { plugins: [router], stubs: { 'b-icon': true } } })
}

describe('the counter of the requests to decide (issues/490)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    get.mockReset()
  })

  it('asks the API for the pending requests', async () => {
    get.mockResolvedValue({ data: { count: 3 } })
    const alerts = usePointRequestAlerts()
    await alerts.refresh()
    expect(get).toHaveBeenCalledWith('delivery-point-requests/pending')
    expect(alerts.count).toBe(3)
    expect(alerts.title).toBe("3 consultes de punt d'entrega per aprovar o rebutjar")
  })

  it('a red number next to «Poblacions i rutes» while some wait; none when all are decided', async () => {
    expect(entry().badge).toBe('pointRequests')
    const alerts = usePointRequestAlerts()
    alerts.count = 2
    const w = await mountItem()
    const badge = w.find('.menu-badge')
    expect(badge.exists()).toBe(true)
    expect(badge.classes()).toContain('is-late')
    expect(badge.text()).toContain('2')
    alerts.count = 0
    await flushPromises()
    expect(w.find('.menu-badge').exists()).toBe(false)
  })

  it('keeps the last count when the API fails', async () => {
    const alerts = usePointRequestAlerts()
    alerts.count = 1
    get.mockRejectedValue(new Error('500'))
    await alerts.refresh()
    expect(alerts.count).toBe(1)
  })

  it('the tab shows it to the office, not to a member', async () => {
    usePointRequestAlerts().count = 4
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)', component: { template: '<div />' } }] })
    await router.push('/poblacions-rutes')
    const office = mount(RoutesTabs, { props: { isOffice: true, isStaff: true }, global: { plugins: [router] } })
    expect(office.find('[data-test=tab-requests-badge]').text()).toBe('4')
    const member = mount(RoutesTabs, { props: { isOffice: false }, global: { plugins: [router] } })
    expect(member.find('[data-test=tab-requests-badge]').exists()).toBe(false)
  })
})
