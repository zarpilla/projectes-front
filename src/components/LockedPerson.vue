<template>
  <!-- a worker's «Persona» filter: herself, greyed out, not changeable (issues/476) -->
  <label class="filter-select filter-person locked-person" title="Només pots veure les teves dades">
    <span>{{ label }}</span>
    <b-select :model-value="0" disabled aria-label="Persona" icon="lock-outline">
      <option :value="0">{{ shownName }}</option>
    </b-select>
  </label>
</template>

<script>
import { useMainStore } from '@/stores/main.js'

export default {
  name: 'LockedPerson',
  props: {
    // her name when the screen has it; else the one of the session
    name: { type: String, default: '' },
    label: { type: String, default: 'Persona' }
  },
  computed: {
    shownName () {
      if (this.name) return this.name
      const store = useMainStore()
      if (store.user && store.user.username) return store.user.username
      if (store.userName) return store.userName
      try {
        const saved = JSON.parse(localStorage.getItem('user') || 'null')
        return (saved && (saved.username || saved.email)) || ''
      } catch {
        return ''
      }
    }
  }
}
</script>
