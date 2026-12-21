// issues/492 — the person picked on one view of Hores stays when switching to
// another (Mes → Setmana gave back the person logged in).
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Buefy from 'buefy'
import { hoursPerson, rememberHoursPerson } from '@/domain/currentUser'

const USERS = [{ id: 5, username: 'Jordi' }, { id: 7, username: 'Damià' }, { id: 9, username: 'Amagada', hidden: true }]

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.setItem('user', JSON.stringify({ id: 5 }))
  sessionStorage.clear()
})

describe('hoursPerson (issues/492)', () => {
  it('nothing picked yet: the person logged in', () => {
    expect(hoursPerson(USERS).id).toBe(5)
  })

  it('the person picked on another view', () => {
    rememberHoursPerson(7)
    expect(hoursPerson(USERS).username).toBe('Damià')
  })

  it('«Totes» only where the view can show everybody (Mes)', () => {
    rememberHoursPerson(0)
    expect(hoursPerson(USERS, { allowAll: true })).toEqual({ id: 0, username: '' })
    expect(hoursPerson(USERS).id).toBe(5)
  })

  it('an emptied field (null) keeps the last pick', () => {
    rememberHoursPerson(7)
    rememberHoursPerson(null)
    expect(hoursPerson(USERS).id).toBe(7)
  })

  it('someone else logging in on the same browser tab does not get it', () => {
    rememberHoursPerson(7)
    localStorage.setItem('user', JSON.stringify({ id: 9 }))
    expect(hoursPerson(USERS).id).toBe(9)
  })

  it('a person no longer in the list: the person logged in', () => {
    rememberHoursPerson(42)
    expect(hoursPerson(USERS).id).toBe(5)
  })
})

vi.mock('@/service/index', () => ({
  default: () => ({ get: vi.fn(async url => ({ data: url.startsWith('users') ? USERS : [] })), post: vi.fn(), put: vi.fn(), delete: vi.fn() })
}))
import HoresCalendari from '@/views/HoresCalendari.vue'

describe('Setmana opens on the person picked on Mes (issues/492)', () => {
  it('Damià picked → Setmana shows Damià, and a new pick is remembered', async () => {
    rememberHoursPerson(7)
    const w = mount(HoresCalendari, {
      props: { mode: 'setmana' },
      global: { plugins: [Buefy], mocks: { $route: { path: '/hores/setmana', query: {} } }, stubs: { 'router-link': { template: '<a><slot /></a>' } } }
    })
    await flushPromises()
    expect(w.vm.user).toBe(7)
    expect(w.vm.userNameSearch).toBe('Damià')
    w.vm.pickPerson(USERS[0])
    expect(hoursPerson(USERS).id).toBe(5)
    w.unmount()
  })
})
