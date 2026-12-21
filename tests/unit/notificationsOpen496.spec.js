// issues/496 (Joel, la Diligència, 2026-12-21): the red number next to
// «Incidències» counts the incidences «Oberta» (plus those with a novelty she
// hasn't seen). The server works it out: the screen never takes it from its
// list nor subtracts from it, it asks again after a change; and it is asked
// every minute, not every five.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

const get = vi.fn()
const post = vi.fn().mockResolvedValue({ data: {} })
vi.mock('@/service/index', () => ({ default: () => ({ get, post }) }))

import { useNotifications, SERVER_COUNTED } from '@/stores/notifications'
import { menuItemMark } from '@/domain/menuMarks'

beforeEach(() => {
  setActivePinia(createPinia())
  get.mockReset()
  post.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('issues/496 — the incidences counter is the server’s', () => {
  it('is one of the server-counted kinds', () => {
    expect(SERVER_COUNTED).toContain('incidence')
  })

  it('loading the list with novelties does not replace the open count', async () => {
    const n = useNotifications()
    get.mockResolvedValueOnce({ data: { incidence: 4 } })
    await n.refresh()
    get.mockResolvedValueOnce({ data: [{ item: 5, event: 'reply' }] })
    await n.load('incidence')
    expect(n.isNew('incidence', 5)).toBe(true)
    expect(n.countOf('incidence')).toBe(4)
  })

  it('opening one is not subtracted: the counter is asked again', async () => {
    const n = useNotifications()
    get.mockResolvedValueOnce({ data: { incidence: 4 } })
    await n.refresh()
    get.mockResolvedValueOnce({ data: [{ item: 5 }] })
    await n.load('incidence')
    get.mockResolvedValueOnce({ data: { incidence: 4 } }) // still open
    await n.markRead('incidence', 5)
    expect(n.isNew('incidence', 5)).toBe(false)
    expect(get).toHaveBeenLastCalledWith('notifications/counts')
    expect(n.countOf('incidence')).toBe(4)
  })

  it('a change of hers (e.g. «En procés») asks the counter again', async () => {
    vi.useFakeTimers()
    const n = useNotifications()
    n.counts.incidence = 3
    get.mockResolvedValue({ data: { incidence: 2 } })
    n.forget('incidence', 7)
    expect(n.countOf('incidence')).toBe(3)
    await vi.advanceTimersByTimeAsync(400)
    expect(get).toHaveBeenCalledWith('notifications/counts')
    expect(n.countOf('incidence')).toBe(2)
  })

  it('the menu shows the number with its meaning', () => {
    const n = useNotifications()
    n.counts.incidence = 1
    expect(menuItemMark({ badge: 'incidences' })).toEqual({ count: 1, late: true, title: '1 incidència oberta o amb novetats' })
  })
})
