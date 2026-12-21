// issues/508 — the first time a person opens Hores, a guided tour walks them
// through the four views (one entry since issues/492), the clock and
// «Afegeix hores». Shown once per person (saved on the user and in the
// browser); «Salta l'ajuda» counts as seen; the «?» button shows it again.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

let remote = {}
let failGet = false
const get = vi.fn(async url => {
  if (url === 'users/me/tours') {
    if (failGet) throw new Error('down')
    return { data: { tours: remote } }
  }
  return { data: [] }
})
const put = vi.fn(async (url, body) => {
  remote = { ...remote, [body.key]: '2026-12-21T10:00:00.000Z' }
  return { data: { tours: remote } }
})
vi.mock('@/service/index', () => ({ default: () => ({ get, put }) }))

import { HOURS_TOUR, hoursTourSteps, placeBubble, readSeen } from '@/domain/tours'
import { useTours } from '@/stores/tours'
import GuidedTour from '@/components/GuidedTour.vue'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  localStorage.setItem('user', JSON.stringify({ id: 5 }))
  remote = {}
  failGet = false
  get.mockClear(); put.mockClear()
  document.body.innerHTML = ''
})

describe('the Hores tour steps (issues/508)', () => {
  it('shows the switch, then each of the four views on its own page, and ends where the person was', () => {
    const steps = hoursTourSteps('/hores/setmana')
    expect(steps[1].target).toBe('.hours-views')
    expect(steps.filter(s => s.route).map(s => [s.title, s.route])).toEqual([
      ['Mes', '/dedicacio'],
      ['Setmana (nova)', '/hores/setmana'],
      ['Dia (nova)', '/hores/dia'],
      ['Registre', '/registre-jornades'],
      ["Fitxa l'entrada", '/hores/setmana']
    ])
    expect(steps.find(s => s.title === 'El teu calendari').optional).toBe(true)
    expect(steps[steps.length - 1].target).toBe('.hours-tour-help')
  })

  it('puts the bubble below the part, above it, or in a corner when the part fills the screen', () => {
    const vp = { width: 1200, height: 800 }
    const b = { width: 350, height: 200 }
    expect(placeBubble({ top: 50, bottom: 90, left: 900 }, b, vp)).toEqual({ left: 834, top: 102 })
    expect(placeBubble({ top: 700, bottom: 740, left: 100 }, b, vp)).toEqual({ left: 100, top: 488 })
    expect(placeBubble({ top: 100, bottom: 790, left: 300 }, b, vp)).toEqual({ left: 834, top: 584 })
    expect(placeBubble(null, b, vp)).toEqual({ left: 425, top: 300 })
  })
})

describe('shown once per person (issues/508)', () => {
  const steps = [{ title: 'Un' }, { title: 'Dos' }]

  it('starts the first time, and once finished it is seen here and on the user', async () => {
    const tours = useTours()
    expect(await tours.maybeStart(HOURS_TOUR, steps, '/dedicacio')).toBe(true)
    expect(tours.active).toBe(true)
    await tours.finish()
    expect(tours.active).toBe(false)
    expect(put).toHaveBeenCalledWith('users/me/tours', { key: HOURS_TOUR })
    expect(readSeen(5)[HOURS_TOUR]).toBeTruthy()
    // the next visit: not again, and the API isn't even asked
    get.mockClear()
    expect(await tours.maybeStart(HOURS_TOUR, steps, '/dedicacio')).toBe(false)
    expect(get).not.toHaveBeenCalled()
  })

  it('not when it was seen in another browser; this one remembers it', async () => {
    remote = { [HOURS_TOUR]: '2026-12-20T09:00:00.000Z' }
    const tours = useTours()
    expect(await tours.maybeStart(HOURS_TOUR, steps, '/dedicacio')).toBe(false)
    expect(readSeen(5)[HOURS_TOUR]).toBe('2026-12-20T09:00:00.000Z')
  })

  it('without the API it still shows once, kept in this browser', async () => {
    failGet = true
    put.mockRejectedValueOnce(new Error('down'))
    const tours = useTours()
    expect(await tours.maybeStart(HOURS_TOUR, steps, '/dedicacio')).toBe(true)
    await tours.finish()
    expect(await tours.maybeStart(HOURS_TOUR, steps, '/dedicacio')).toBe(false)
  })

  it('another person on the same browser sees it', async () => {
    const tours = useTours()
    await tours.maybeStart(HOURS_TOUR, steps, '/dedicacio')
    await tours.finish()
    localStorage.setItem('user', JSON.stringify({ id: 6 }))
    remote = {} // the API answers for person 6
    expect(await tours.maybeStart(HOURS_TOUR, steps, '/dedicacio')).toBe(true)
  })
})

describe('the tour on screen (issues/508)', () => {
  const replace = vi.fn(async () => {})
  const mountTour = () => mount(GuidedTour, {
    attachTo: document.body,
    global: { mocks: { $route: { path: '/dedicacio' }, $router: { replace } } }
  })
  const bubble = () => document.querySelector('.tour-bubble')
  const click = label => [...document.querySelectorAll('.tour button')].find(b => b.textContent.trim() === label).click()

  it('lights each part in turn; «Següent» / «Enrere»; a missing optional part is skipped; «Fet» marks it seen', async () => {
    document.body.insertAdjacentHTML('beforeend', '<nav class="hours-views">Mes Setmana</nav><button class="hours-tour-help">?</button>')
    for (const el of document.querySelectorAll('.hours-views, .hours-tour-help')) el.getClientRects = () => [{}]
    const w = mountTour()
    useTours().start(HOURS_TOUR, [
      { title: 'Benvinguda', text: 'Hola' },
      { target: '.hours-views', title: 'Les vistes', text: 'Quatre' },
      { target: '.no-calendar', optional: true, title: 'Calendari', text: 'No hi és' },
      { route: '/hores/setmana', target: '.hours-tour-help', title: 'Ajuda', text: 'Aquí' }
    ], '/dedicacio')
    await flushPromises()
    expect(bubble().textContent).toContain('Benvinguda')
    expect(bubble().textContent).toContain('1 de 4')
    expect(document.querySelector('.tour-spot')).toBeNull()

    click('Següent')
    await flushPromises()
    expect(bubble().textContent).toContain('Les vistes')
    expect(document.querySelector('.tour-spot')).not.toBeNull()

    click('Enrere')
    await flushPromises()
    expect(bubble().textContent).toContain('Benvinguda')
    click('Següent')
    await flushPromises()

    // «Calendari» has no target here: straight to the last step, on its view
    vi.useFakeTimers()
    click('Següent')
    await vi.advanceTimersByTimeAsync(4500)
    vi.useRealTimers()
    await flushPromises()
    expect(replace).toHaveBeenCalledWith('/hores/setmana')
    expect(bubble().textContent).toContain('Ajuda')
    expect(bubble().textContent).toContain('3 de 3')

    click('Fet')
    await flushPromises()
    expect(document.querySelector('.tour')).toBeNull()
    expect(put).toHaveBeenCalledWith('users/me/tours', { key: HOURS_TOUR })
    w.unmount()
  })

  it('the number and the text change together; a part on the view shown is found at once', async () => {
    document.body.insertAdjacentHTML('beforeend', '<button class="filter-end is-primary">Afegeix hores</button><div class="hours-clock">Fitxa</div>')
    for (const el of document.querySelectorAll('.filter-end, .hours-clock')) el.getClientRects = () => [{}]
    const w = mountTour()
    useTours().start(HOURS_TOUR, [
      { target: '.hours-clock', title: 'Fitxa', text: 'Un' },
      { target: '.filter-end.is-primary, button[title="Afegir dedicació"]', title: 'Afegeix hores', text: 'Dos' },
      { target: '.events-toggle', optional: true, title: 'Calendari', text: 'Tres' },
      { title: 'Fi', text: 'Quatre' }
    ], '/dedicacio')
    await flushPromises()
    vi.useFakeTimers()
    click('Següent')
    // found on the view shown, without waiting: number and text together
    await vi.advanceTimersByTimeAsync(0)
    expect(bubble().textContent).toContain('2 de 4')
    expect(bubble().textContent).toContain('Afegeix hores')
    expect(bubble().textContent).not.toContain('Fitxa')
    // no calendar on this view: skipped in well under a second
    click('Següent')
    await vi.advanceTimersByTimeAsync(800)
    vi.useRealTimers()
    await flushPromises()
    // the skipped one doesn't count
    expect(bubble().textContent).toContain('3 de 3')
    expect(bubble().textContent).toContain('Fi')
    w.unmount()
  })

  it('«Salta l\'ajuda» or Escape ends it and counts as seen', async () => {
    const w = mountTour()
    useTours().start(HOURS_TOUR, [{ title: 'Un', text: '' }, { title: 'Dos', text: '' }], '/dedicacio')
    await flushPromises()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(document.querySelector('.tour')).toBeNull()
    expect(readSeen(5)[HOURS_TOUR]).toBeTruthy()
    w.unmount()
  })
})

describe('the tour never leaves the person stuck (issues/508)', () => {
  const bubble = () => document.querySelector('.tour-bubble')
  const click = label => [...document.querySelectorAll('.tour button')].find(b => b.textContent.trim() === label).click()

  it('while the next view draws, «Salta l\'ajuda» is there (no Escape on a phone)', async () => {
    const replace = vi.fn(async () => {})
    const w = mount(GuidedTour, { attachTo: document.body, global: { mocks: { $route: { path: '/dedicacio' }, $router: { replace } } } })
    vi.useFakeTimers()
    useTours().start(HOURS_TOUR, [{ route: '/hores/setmana', target: '.hc-scroll', title: 'Setmana', text: '' }], '/dedicacio')
    await vi.advanceTimersByTimeAsync(300)
    expect(bubble().textContent).toContain('Un moment')
    expect(bubble().textContent).not.toContain('Setmana')
    click("Salta l'ajuda")
    await vi.advanceTimersByTimeAsync(5000)
    vi.useRealTimers()
    await flushPromises()
    expect(document.querySelector('.tour')).toBeNull()
    expect(readSeen(5)[HOURS_TOUR]).toBeTruthy()
    w.unmount()
  })

  it('Tab goes round the bubble\'s buttons, never to the page behind', async () => {
    document.body.insertAdjacentHTML('beforeend', '<a href="#/x" class="behind">Menú</a>')
    const w = mount(GuidedTour, { attachTo: document.body, global: { mocks: { $route: { path: '/dedicacio' }, $router: { replace: vi.fn() } } } })
    useTours().start(HOURS_TOUR, [{ title: 'Un', text: '' }, { title: 'Dos', text: '' }], '/dedicacio')
    await flushPromises()
    useTours().go(1)
    await flushPromises()
    const buttons = [...bubble().querySelectorAll('button')]
    expect(buttons.map(b => b.textContent.trim())).toEqual(["Salta l'ajuda", 'Enrere', 'Fet'])
    const tab = shiftKey => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true }))
    expect(document.activeElement.textContent.trim()).toBe('Fet')
    tab(false)
    expect(document.activeElement.textContent.trim()).toBe("Salta l'ajuda")
    tab(true)
    expect(document.activeElement.textContent.trim()).toBe('Fet')
    tab(true)
    expect(document.activeElement.textContent.trim()).toBe('Enrere')
    w.unmount()
  })

  it('skipped on another view, it goes back to the view it started from', async () => {
    const route = { path: '/dedicacio' }
    const replace = vi.fn(async to => { route.path = to })
    document.body.insertAdjacentHTML('beforeend', '<div class="hc-scroll">Setmana</div>')
    document.querySelector('.hc-scroll').getClientRects = () => [{}]
    const w = mount(GuidedTour, { attachTo: document.body, global: { mocks: { $route: route, $router: { replace } } } })
    useTours().start(HOURS_TOUR, [{ title: 'Un', text: '' }, { route: '/hores/setmana', target: '.hc-scroll', title: 'Setmana', text: '' }], '/dedicacio')
    await flushPromises()
    click('Següent')
    await flushPromises()
    expect(route.path).toBe('/hores/setmana')
    expect(bubble().textContent).toContain('Setmana')
    click("Salta l'ajuda")
    await flushPromises()
    expect(replace).toHaveBeenLastCalledWith('/dedicacio')
    expect(route.path).toBe('/dedicacio')
    w.unmount()
  })

  it('when the person stays on the view (changes not saved), the tour ends there', async () => {
    const { createRouter, createMemoryHistory } = await import('vue-router')
    const Empty = { template: '<div />' }
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/dedicacio', component: Empty }, { path: '/hores/setmana', component: Empty }] })
    await router.push('/dedicacio')
    // what «Descartar els canvis?» answered with «No» does
    router.beforeEach(to => to.path === '/dedicacio')
    const w = mount(GuidedTour, { attachTo: document.body, global: { plugins: [router] } })
    useTours().start(HOURS_TOUR, [{ title: 'Un', text: '' }, { route: '/hores/setmana', target: '.hc-scroll', title: 'Setmana', text: '' }], '/dedicacio')
    await flushPromises()
    click('Següent')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/dedicacio')
    expect(document.querySelector('.tour')).toBeNull()
    expect(readSeen(5)[HOURS_TOUR]).toBeTruthy()
    w.unmount()
  })

  it('not started when the person has left Hores before the API answered', async () => {
    let path = '/hores/setmana'
    const started = useTours().maybeStart(HOURS_TOUR, hoursTourSteps(path), path, () => path.startsWith('/hores'))
    path = '/projectes'
    expect(await started).toBe(false)
    expect(useTours().active).toBe(false)
    expect(readSeen(5)[HOURS_TOUR]).toBeFalsy()
  })
})

describe('Hores starts it (issues/508)', () => {
  it('the first time on any view, and again from the «?» button', async () => {
    const { default: HoursViewSwitch } = await import('@/components/HoursViewSwitch.vue')
    const Buefy = (await import('buefy')).default
    const w = mount(HoursViewSwitch, {
      global: {
        plugins: [Buefy],
        mocks: { $route: { path: '/hores/dia' }, $router: { currentRoute: { value: { path: '/hores/dia' } } } },
        stubs: { 'router-link': { template: '<a><slot /></a>' }, 'hours-clock': true }
      }
    })
    await flushPromises()
    const tours = useTours()
    expect(tours.active).toBe(true)
    expect(tours.home).toBe('/hores/dia')
    expect(tours.steps.find(s => s.title === "Fitxa l'entrada").route).toBe('/hores/dia')
    await tours.finish()
    expect(tours.active).toBe(false)

    await w.find('.hours-tour-help').trigger('click')
    expect(tours.active).toBe(true)
    expect(tours.index).toBe(0)
  })
})
