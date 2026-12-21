import { defineStore } from 'pinia'
import service from '@/service/index'
import { currentUserId } from '@/domain/currentUser'
import { readSeen, writeSeen } from '@/domain/tours'

/** The tours the person has seen, from the API: null when it can't be read. */
export async function fetchSeen () {
  try {
    const response = await service({ requiresAuth: true }).get('users/me/tours')
    const tours = response.data && response.data.tours
    return tours && typeof tours === 'object' ? tours : {}
  } catch {
    return null
  }
}

// The guided tour on screen (components/GuidedTour.vue, in App.vue, so it
// stays while it opens one view after another), issues/508.
export const useTours = defineStore('tours', {
  state: () => ({ key: null, steps: [], index: 0, home: null }),
  getters: {
    active: state => !!state.key
  },
  actions: {
    /**
     * Shows `key` unless this person has seen it (here or in another browser).
     * `stillThere`: whether the screen that asked is still shown once the API
     * answers (the person may have gone elsewhere meanwhile).
     */
    async maybeStart (key, steps, home, stillThere = () => true) {
      const me = currentUserId()
      if (!me || this.key) return false
      if (readSeen(me)[key]) return false
      const remote = await fetchSeen()
      if (remote && remote[key]) {
        writeSeen(me, { ...readSeen(me), [key]: remote[key] })
        return false
      }
      if (this.key || currentUserId() !== me || !stillThere()) return false
      this.start(key, steps, home)
      return true
    },
    start (key, steps, home) {
      this.key = key
      this.steps = steps
      this.index = 0
      this.home = home || null
    },
    go (index) {
      this.index = Math.max(0, Math.min(index, this.steps.length - 1))
    },
    /** Done or skipped: seen, here and on the user. */
    async finish () {
      const key = this.key
      if (!key) return
      this.key = null
      this.steps = []
      this.index = 0
      const me = currentUserId()
      writeSeen(me, { ...readSeen(me), [key]: new Date().toISOString() })
      try {
        await service({ requiresAuth: true }).put('users/me/tours', { key })
      } catch {
        // kept in this browser; another one may show it once more
      }
    }
  }
})
