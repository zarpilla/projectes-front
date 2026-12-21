import { defineStore } from 'pinia'
import service from '@/service/index'

// issues/462 (Joel): what the logged-in person has not seen yet, per kind —
// the red counters of the side menu (domain/menuMarks.js) and the marks on
// the elements of each screen. The server keeps one row per person and
// element; opening the element (markRead) or changing it takes it away.
export const NOTIFICATION_KINDS = ['incidence', 'point_request', 'invoice', 'inbox', 'task']

// counters the server works out from more than her unseen elements: the
// incidences' one also counts the open ones (issues/496), so it is never
// taken from the list nor subtracted here, only asked again
export const SERVER_COUNTED = ['incidence']
const serverCounted = kind => SERVER_COUNTED.includes(kind)

const emptyCounts = () => Object.fromEntries(NOTIFICATION_KINDS.map(k => [k, 0]))

// after a page load the counters wait for the page's own data (issues/307)
export const NOTIFICATIONS_DELAY_MS = 2500
let soon = null

export const useNotifications = defineStore('notifications', {
  state: () => ({
    counts: emptyCounts(),
    // kind -> { [item id]: { event, text, updatedAt } }
    items: {},
    loadedAt: 0
  }),
  getters: {
    countOf: state => kind => Number(state.counts[kind]) || 0,
    isNew: state => (kind, id) => !!(state.items[kind] && state.items[kind][id]),
    noteOf: state => (kind, id) => (state.items[kind] && state.items[kind][id]) || null
  },
  actions: {
    refreshSoon (delay = NOTIFICATIONS_DELAY_MS) {
      clearTimeout(soon)
      soon = setTimeout(() => {
        soon = null
        this.refresh()
      }, delay)
    },
    async refresh () {
      try {
        const { data } = await service({ requiresAuth: true }).get('notifications/counts')
        const counts = emptyCounts()
        for (const kind of NOTIFICATION_KINDS) counts[kind] = Number(data && data[kind]) || 0
        this.counts = counts
        this.loadedAt = Date.now()
      } catch {
        // no counters when they cannot be worked out
      }
    },
    // the elements of one kind she hasn't seen, to mark them on a screen
    async load (kind) {
      try {
        const { data } = await service({ requiresAuth: true }).get(`notifications/mine?kind=${kind}`)
        const map = {}
        for (const row of Array.isArray(data) ? data : []) {
          map[row.item] = { event: row.event, text: row.text, updatedAt: row.updatedAt }
        }
        this.items = { ...this.items, [kind]: map }
        if (!serverCounted(kind)) this.counts = { ...this.counts, [kind]: Object.keys(map).length }
      } catch {
        // nothing marked
      }
      return this.items[kind] || {}
    },
    // she opened these elements: gone from her counter
    async markRead (kind, ids) {
      const list = (Array.isArray(ids) ? ids : [ids]).map(Number).filter(Boolean)
      if (!list.length) return
      const known = this.items[kind] || {}
      const pending = list.filter(id => known[id])
      // the server is always told: a notice that came after the screen loaded
      // its list is not known here (review of issues/462)
      const next = { ...known }
      for (const id of list) delete next[id]
      this.items = { ...this.items, [kind]: next }
      if (!serverCounted(kind)) this.counts = { ...this.counts, [kind]: Math.max(0, this.countOf(kind) - pending.length) }
      try {
        const { data } = await service({ requiresAuth: true }).post('notifications/read', { kind, ids: list })
        // it cleared one this screen didn't know of: the counter is behind
        if (serverCounted(kind) ? pending.length || (data && Number(data.cleared)) : data && Number(data.cleared) > pending.length) this.refresh()
      } catch {
        // back on the next refresh
      }
    },
    // a change she made: the server already took it away
    forget (kind, ids) {
      const list = (Array.isArray(ids) ? ids : [ids]).map(Number)
      const known = { ...(this.items[kind] || {}) }
      let gone = 0
      for (const id of list) {
        if (known[id]) {
          delete known[id]
          gone += 1
        }
      }
      this.items = { ...this.items, [kind]: known }
      if (serverCounted(kind)) this.refreshSoon(300)
      else if (gone) this.counts = { ...this.counts, [kind]: Math.max(0, this.countOf(kind) - gone) }
    }
  }
})
