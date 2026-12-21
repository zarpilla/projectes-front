<template>
  <!-- An event of the person's calendar (issues/500): what it says, and
       «Afegeix registre», which makes its hours at once; a side panel next to
       the calendar, or a dialog on a narrow screen. -->
  <component
    :is="panel ? 'div' : 'b-modal'"
    v-if="pending && (!panel || isActive)"
    v-bind="shellAttrs"
    v-on="shellListeners"
  >
    <div class="event-card" :class="panel ? 'is-panel' : 'modal-card'">
      <header class="event-head">
        <div>
          <p class="event-kind">Esdeveniment del calendari</p>
          <p class="event-title">{{ pending.title }}</p>
          <p class="event-when">{{ when }}</p>
        </div>
        <button type="button" class="delete" aria-label="Tanca" @click="$emit('cancel')" />
      </header>
      <section class="event-body">
        <p v-if="location" class="event-line"><b-icon icon="map-marker-outline" size="is-small" /> {{ location }}</p>
        <p v-if="description" class="event-description">{{ description }}</p>
        <p v-if="link" class="event-line">
          <a :href="link" target="_blank" rel="noopener noreferrer">Obre-ho al calendari</a>
        </p>
        <b-field label="Projecte" :message="projectNote">
          <b-autocomplete
            ref="projectInput"
            v-model="projectSearch"
            placeholder="Sense projecte"
            :keep-first="false"
            :open-on-focus="true"
            :data="filteredProjects"
            field="name"
            clearable
            @select="p => (project = p || null)"
            @update:model-value="typed"
          />
        </b-field>
        <p v-if="pending.allDay" class="event-note">
          Un esdeveniment de tot el dia no té hora: amb «Edita i afegeix» hi poses les hores.
        </p>
      </section>
      <footer class="event-foot">
        <button type="button" class="button" :disabled="saving" @click="$emit('edit', project)">Edita i afegeix</button>
        <button
          type="button"
          class="button is-primary"
          :class="{ 'is-loading': saving }"
          :disabled="saving || pending.allDay || !project"
          @click="project && $emit('add', project)"
        >
          Afegeix registre
        </button>
      </footer>
    </div>
  </component>
</template>

<script>
import { assignableProjects, eventLink, eventWhen, matchEventProject } from '@/domain/calendarEvents.js'

const MAX_DESCRIPTION = 600

export default {
  name: 'CalendarEventPanel',
  props: {
    // an item of pendingEvents: { key, event, date, start, end, allDay, title, hours }
    pending: { type: Object, default: null },
    isActive: { type: Boolean, default: false },
    panel: { type: Boolean, default: false },
    projects: { type: Array, default: () => [] },
    saving: { type: Boolean, default: false }
  },
  emits: ['add', 'edit', 'cancel'],
  data () {
    return { project: null, projectSearch: '', matched: false }
  },
  computed: {
    assignable () {
      return assignableProjects(this.projects)
    },
    filteredProjects () {
      const q = (this.projectSearch || '').toLowerCase()
      return this.assignable.filter(p => p.name.toLowerCase().includes(q))
    },
    when () {
      return eventWhen(this.pending)
    },
    location () {
      return (this.pending.event.location || '').toString().trim()
    },
    // the calendar's text, as text: long ones cut
    description () {
      const text = (this.pending.event.description || '').toString().replace(/<[^>]*>/g, ' ').replace(/\s+\n/g, '\n').trim()
      return text.length > MAX_DESCRIPTION ? text.slice(0, MAX_DESCRIPTION) + '…' : text
    },
    link () {
      return eventLink(this.pending.event)
    },
    projectNote () {
      if (this.project && this.matched) return 'Trobat pel títol de l\'esdeveniment'
      // hours always go to a project: without one, «Afegeix registre» waits (issues/500)
      if (!this.project) return 'Tria el projecte per afegir el registre'
      return ''
    },
    shellAttrs () {
      return this.panel
        ? { role: 'region', 'aria-label': 'Esdeveniment del calendari' }
        : { modelValue: this.isActive, hasModalCard: true, 'onUpdate:modelValue': v => { if (!v) this.$emit('cancel') } }
    },
    shellListeners () {
      return this.panel ? {} : { cancel: () => this.$emit('cancel') }
    }
  },
  watch: {
    pending: {
      immediate: true,
      handler (p) {
        const found = p ? matchEventProject(p.title, this.assignable) : null
        this.project = found
        this.matched = !!found
        this.projectSearch = found ? found.name : ''
      }
    },
    projects () {
      if (!this.project && this.pending) {
        const found = matchEventProject(this.pending.title, this.assignable)
        if (found) {
          this.project = found
          this.matched = true
          this.projectSearch = found.name
        }
      }
    }
  },
  methods: {
    typed (value) {
      if (!value) this.project = null
      else if (!this.project || this.project.name !== value) this.project = null
      this.matched = false
    }
  }
}
</script>

<style scoped>
.event-card { display: flex; flex-direction: column; gap: .75rem; background: var(--a-surface); }
.event-card.is-panel { padding: 1rem 1.125rem; border: 1px dashed var(--a-fg-2, #555); border-radius: 12px; }
.event-card.modal-card { padding: 1.25rem; border-radius: 12px; max-width: 30rem; }
.event-head { display: flex; justify-content: space-between; align-items: flex-start; gap: .5rem; }
.event-kind { font-size: .75rem; color: var(--a-muted); text-transform: uppercase; letter-spacing: .04em; }
.event-title { font-size: 1rem; font-weight: 800; overflow-wrap: anywhere; }
.event-when { font-size: .875rem; color: var(--a-fg-2); }
.event-when:first-letter { text-transform: uppercase; }
.event-body { display: flex; flex-direction: column; gap: .5rem; }
.event-line { font-size: .875rem; display: flex; align-items: center; gap: .25rem; overflow-wrap: anywhere; }
.event-description {
  font-size: .8125rem; white-space: pre-line; color: var(--a-fg-2);
  max-height: 10rem; overflow-y: auto; overflow-wrap: anywhere;
  padding: .5rem; border-radius: 8px; background: var(--a-thead);
}
.event-note { font-size: .8125rem; color: var(--a-warn-fg); }
.event-foot { display: flex; justify-content: flex-end; gap: .5rem; flex-wrap: wrap; }
</style>
