// The «Informes» and «Altres» menu groups remember whether they are folded
// (open when nothing is stored), and the news of the changelog for the user's
// permissions put a red dot on «Registre de canvis», or on «Altres» when it is
// folded.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'

const get = vi.fn(() => Promise.resolve({ data: [] }))
vi.mock('@/service/index', () => ({ default: () => ({ get }) }))
vi.mock('@/service/changelog', async importOriginal => {
  const real = await importOriginal()
  const CHANGELOG = [
    { date: '2026.12.20', items: [{ type: 'Novetats', modules: ['Logística'], text: 'rutes' }] },
    { date: '2026.12.10', items: [{ type: 'Novetats', modules: ['Diners'], text: 'factures' }] }
  ]
  return { ...real, CHANGELOG, visibleChangelog: p => real.visibleChangelog(p, CHANGELOG) }
})

import AsideMenu, { MENU_GROUPS_KEY } from '@/components/AsideMenu.vue'
import { useChangelogNews, CHANGELOG_SEEN_KEY } from '@/stores/changelogNews'

const menu = [
  'Informes', [{ to: '/informe-a', icon: 'chart', label: 'A' }],
  'Altres', [{ to: '/novetats', icon: 'math-log', label: 'Registre de canvis', badge: 'changelog' }]
]

const setUser = permissions => localStorage.setItem('user', JSON.stringify({ id: 1, permissions }))

const mountMenu = async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)', component: { template: '<div />' } }] })
  await router.push('/inici')
  const wrapper = mount(AsideMenu, {
    props: { menu },
    global: { plugins: [router], stubs: { 'b-icon': true, 'brand-logo': true } }
  })
  await flushPromises()
  return wrapper
}
const toggles = w => w.findAll('.menu-group-toggle')
const lists = w => w.findAll('.is-submenu-group')

describe('menu groups and changelog news', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    setUser(['projects', 'hours'])
  })

  it('opens the groups when nothing is stored', async () => {
    const w = await mountMenu()
    expect(toggles(w).map(t => t.attributes('aria-expanded'))).toEqual(['true', 'true'])
    expect(lists(w).every(l => l.isVisible())).toBe(true)
  })

  it('remembers a folded group across reloads', async () => {
    const w = await mountMenu()
    await toggles(w)[0].trigger('click')
    expect(JSON.parse(localStorage.getItem(MENU_GROUPS_KEY))).toEqual({ Informes: false })
    w.unmount()
    const again = await mountMenu()
    expect(toggles(again).map(t => t.attributes('aria-expanded'))).toEqual(['false', 'true'])
  })

  it('takes the newest entry for her permissions as the news', () => {
    // a worker doesn't get the logistics entry of the 20th
    expect(useChangelogNews().latest).toBe('2026.12.10')
    setUser(['orders'])
    const news = useChangelogNews()
    news.refresh()
    expect(news.latest).toBe('2026.12.20')
  })

  it('shows a dot on the entry and on the folded group until she opens Novetats', async () => {
    localStorage.setItem(MENU_GROUPS_KEY, JSON.stringify({ Altres: false }))
    const w = await mountMenu()
    expect(toggles(w)[1].find('.menu-group-mark').exists()).toBe(true)
    expect(toggles(w)[0].find('.menu-group-mark').exists()).toBe(false)

    await toggles(w)[1].trigger('click')
    // open: the dot is on the entry itself, not on the label
    expect(toggles(w)[1].find('.menu-group-mark').exists()).toBe(false)
    expect(w.find('a[href="/novetats"] .has-update-mark').exists()).toBe(true)

    useChangelogNews().markSeen()
    await flushPromises()
    expect(localStorage.getItem(CHANGELOG_SEEN_KEY)).toBe('2026.12.10')
    expect(w.find('a[href="/novetats"] .has-update-mark').exists()).toBe(false)
  })

  it('has no news when she has seen the latest entry', () => {
    localStorage.setItem(CHANGELOG_SEEN_KEY, '2026.12.10')
    expect(useChangelogNews().hasNews).toBe(false)
  })
})
