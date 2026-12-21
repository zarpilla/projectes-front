import { useMainStore } from '@/stores/main.js'

// The logged-in person, for the screens that preselect them (Hores, Registre
// jornades, Persones…). Those matched `userName` from the store, which is still
// null while App.vue waits for /users/me after a reload, so the Persona filter
// started empty (or the match threw); hidden people were never found either
// (issues/061). The id is read from the store or, until it is set, from the
// session saved at login.
export function currentUserId () {
  const store = useMainStore()
  if (store.user && store.user.id) return store.user.id
  try {
    const saved = JSON.parse(localStorage.getItem('user') || 'null')
    return saved && saved.id ? saved.id : null
  } catch {
    return null
  }
}

/** The current person in a list of users (hidden ones too), or undefined. */
export function findCurrentUser (users) {
  const id = currentUserId()
  return id ? (users || []).find(u => u.id === id) : undefined
}

// The person picked on Hores (issues/492), kept while switching between Mes,
// Setmana, Dia and Registre: each view used to start again on the person
// logged in. Kept for this browser tab only, and only for whoever picked it.
const HOURS_PERSON_KEY = 'hours-person'

/** Remembers the person picked (0 = «Totes», Mes only); null forgets nothing. */
export function rememberHoursPerson (id) {
  if (id === null || id === undefined) return
  try {
    sessionStorage.setItem(HOURS_PERSON_KEY, JSON.stringify({ by: currentUserId(), id }))
  } catch {
    // no storage: each view starts on the person logged in, as before
  }
}

/**
 * The person a view of Hores opens on: the one picked on another view, if this
 * view can show her (`allowAll`: «Totes» too), else the person logged in.
 * Returns the user, `{ id: 0, username: '' }` for «Totes», or undefined.
 */
export function hoursPerson (users, { allowAll = false } = {}) {
  let saved = null
  try {
    saved = JSON.parse(sessionStorage.getItem(HOURS_PERSON_KEY) || 'null')
  } catch {
    saved = null
  }
  if (saved && saved.by === currentUserId()) {
    if (saved.id === 0 && allowAll) return { id: 0, username: '' }
    const found = (users || []).find(u => u.id === saved.id)
    if (found) return found
  }
  return findCurrentUser(users)
}
