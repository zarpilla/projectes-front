import { defineStore } from 'pinia'
import { storedPermissions } from '@/domain/routeAccess'
import { visibleChangelog } from '@/service/changelog'

// The red dot on «Registre de canvis» (and on «Altres» when it is folded): the
// changelog has an entry for this user's permissions newer than the last one
// she saw at /novetats. Remembered in this browser; with nothing stored, the
// latest entry counts as new.
export const CHANGELOG_SEEN_KEY = 'changelogSeen'

export const latestChangelogDate = (permissions = storedPermissions()) => {
  const entries = visibleChangelog(permissions)
  return entries.length ? entries[0].date : null
}

const readSeen = () => {
  try {
    return localStorage.getItem(CHANGELOG_SEEN_KEY)
  } catch {
    return null
  }
}

export const useChangelogNews = defineStore('changelogNews', {
  state: () => ({ seen: readSeen(), latest: latestChangelogDate() }),
  getters: {
    // dates are "YYYY.MM.DD", so they compare as text
    hasNews: state => !!state.latest && (!state.seen || state.latest > state.seen)
  },
  actions: {
    // the permissions are known only after logging in
    refresh () {
      this.latest = latestChangelogDate()
      this.seen = readSeen()
    },
    markSeen () {
      this.latest = latestChangelogDate()
      if (!this.latest) return
      this.seen = this.latest
      try {
        localStorage.setItem(CHANGELOG_SEEN_KEY, this.latest)
      } catch {
        // private mode: the dot comes back next time
      }
    }
  }
})
