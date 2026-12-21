<template>
  <!-- «Fitxa l'entrada» / «Fitxa la sortida» on the four views of Hores
       (issues/492). It replaces «Comptador» (Mes) and the button of Registre:
       the open slot of the register is the counter, and a project chosen for
       it makes its time hours dedicated to that project. Always the person
       logged in, whoever the page shows. -->
  <div v-if="ready" class="hours-clock" :class="{ 'is-running': !!open }">
    <template v-if="open">
      <b-dropdown ref="dropdown" position="is-bottom-left" :close-on-click="false" :mobile-modal="false" trap-focus aria-role="dialog" @active-change="onDropdown">
        <template #trigger>
          <button type="button" class="button hc-running" :class="{ 'is-earlier': earlier }" :title="`Entrada ${earlier ? earlierLabel + ' ' : ''}a les ${openLabel}`">
            <span class="hc-dot" aria-hidden="true" />
            <b>{{ earlier ? `${earlierLabel} ${openLabel}` : elapsed }}</b>
            <span class="hc-project">{{ projectName || 'Sense projecte' }}</span>
            <b-icon icon="chevron-down" size="is-small" />
          </button>
        </template>
        <div class="hc-clock-form" @keydown.enter.prevent="saveProject">
          <p class="hc-clock-note">
            Entrada {{ earlier ? earlierLabel + ' ' : '' }}a les {{ openLabel }}. Amb un projecte, aquest temps compta com a hores dedicades en fitxar la sortida.
            <template v-if="earlier"> Es va quedar oberta: en fitxar la sortida es tancarà a les 23:59 d'aquell dia.</template>
          </p>
          <b-field label="Projecte">
            <b-autocomplete
              ref="projectInput"
              v-model="form.projectSearch"
              placeholder="Sense projecte"
              :keep-first="false"
              :open-on-focus="true"
              :data="filteredProjects"
              field="name"
              :clearable="true"
              append-to-body
              @select="option => (form.project = option ? option.id : null)"
            />
          </b-field>
          <b-field label="Descripció">
            <b-input v-model="form.description" />
          </b-field>
          <b-button type="is-primary" size="is-small" :loading="busy" @click="saveProject">Desa</b-button>
        </div>
      </b-dropdown>
      <b-button type="is-primary" icon-left="stop" :loading="busy" @click="clockOut">Fitxa la sortida</b-button>
    </template>
    <b-button v-else type="is-primary" icon-left="play" :loading="busy" @click="clockIn">Fitxa l'entrada</b-button>
  </div>
</template>

<script>
import moment from 'moment'
import service from '@/service/index'
import { currentUserId } from '@/domain/currentUser'
import { clockSlotOf, timeToMinutes, minutesLabel, HOURS_CLOCK_EVENT } from '@/domain/hoursCalendar.js'
import { formatDuration } from '@/domain/workdayLog.js'
import { saveSlot, clockIn as clockInSlot, clockOut as clockOutSlot } from '@/service/workdaySlots.js'

const nowMinutes = () => {
  const n = moment()
  return n.hours() * 60 + n.minutes()
}

export default {
  name: 'HoursClock',
  data () {
    return {
      ready: false,
      user: null,
      open: null,
      projects: [],
      form: { project: null, projectSearch: '', description: '' },
      busy: false,
      now: nowMinutes(),
      // read again on every tick: a page left open past midnight clocked in on the day before
      today: moment().format('YYYY-MM-DD')
    }
  },
  computed: {
    // the open slot is of an earlier day (a forgotten «Fitxa la sortida»)
    earlier () {
      return !!this.open && this.open.date < this.today
    },
    earlierLabel () {
      if (!this.open) return ''
      const days = moment(this.today).diff(moment(this.open.date), 'days')
      return days === 1 ? 'ahir' : moment(this.open.date).format('D/M')
    },
    openStart () {
      return this.open ? timeToMinutes(this.open.hour_in) : null
    },
    openLabel () {
      return this.open ? minutesLabel(this.openStart) : ''
    },
    elapsed () {
      return formatDuration(Math.max(0, this.now - this.openStart))
    },
    activity () {
      return this.open && this.open.activity && this.open.activity.id ? this.open.activity : null
    },
    projectName () {
      const p = this.activity && this.activity.project
      if (!p) return ''
      if (p.name) return p.name
      const found = this.projects.find(x => x.id === p)
      return found ? found.name : ''
    },
    filteredProjects () {
      const q = (this.form.projectSearch || '').toLowerCase()
      // the projects open to hours, as in the panel; the slot's own one stays
      const own = this.form.project
      return this.projects
        .filter(p => p.id === own || (p.project_state && p.project_state.can_assign_activities === true && !p.is_mother))
        .filter(p => (p.name || '').toLowerCase().includes(q))
        .slice(0, 50)
    }
  },
  async mounted () {
    this.user = currentUserId()
    this.tick = setInterval(this.onTick, 30 * 1000)
    window.addEventListener(HOURS_CLOCK_EVENT, this.onChanged)
    service({ requiresAuth: true, cached: true }).get('projects/basic?_limit=-1').then(r => { this.projects = r.data }).catch(() => {})
    await this.refresh()
  },
  beforeUnmount () {
    clearInterval(this.tick)
    window.removeEventListener(HOURS_CLOCK_EVENT, this.onChanged)
  },
  methods: {
    // load, and show the button once it is known whether a slot is open: a
    // first load that fails is tried again on the next tick, never a button
    // that would clock in twice
    async refresh () {
      try {
        await this.load()
        this.ready = true
      } catch (err) {
        console.warn('hours clock: the workday register could not be read', err && err.message)
      }
    },
    onTick () {
      this.now = nowMinutes()
      if (!this.ready) return this.refresh()
      const today = moment().format('YYYY-MM-DD')
      // past midnight: a slot of yesterday is now an earlier one
      if (today !== this.today) {
        this.today = today
        this.refresh()
      }
    },
    // today and the day before: a slot left open yesterday still shows
    async load () {
      if (!this.user) return
      this.today = moment().format('YYYY-MM-DD')
      const from = moment(this.today).subtract(1, 'day').format('YYYY-MM-DD')
      const r = await service({ requiresAuth: true }).get(
        `workday-logs?_where[date_gte]=${from}&[date_lte]=${this.today}&[users_permissions_user.id]=${this.user}&_limit=-1`
      )
      this.open = clockSlotOf(r.data, this.today)
      this.now = nowMinutes()
    },
    // a slot opened or closed elsewhere (the register's own rows, the grid)
    onChanged (event) {
      if (event && event.detail && event.detail.source === this) return
      this.refresh()
    },
    changed () {
      window.dispatchEvent(new CustomEvent(HOURS_CLOCK_EVENT, { detail: { source: this } }))
    },
    slotOf (open) {
      const activity = open.activity && open.activity.id ? open.activity : null
      const project = activity && activity.project
      return {
        id: open.id,
        date: open.date,
        start: timeToMinutes(open.hour_in),
        end: null,
        user: this.user,
        activityId: activity ? activity.id : null,
        project: project ? (project.id || project) : null,
        description: activity ? activity.description || '' : ''
      }
    },
    async run (work, message) {
      if (this.busy) return
      this.busy = true
      try {
        await work(service({ requiresAuth: true }))
        await this.load()
        this.changed()
        if (message) this.$buefy.snackbar.open({ message, queue: false })
      } catch (error) {
        const data = error && error.response && error.response.data
        const reason = (data && data.error && data.error.message) || (error && error.message)
        this.$buefy.toast.open({ message: reason ? `No s'ha pogut fitxar: ${reason}` : "No s'ha pogut fitxar", type: 'is-danger', queue: false })
      } finally {
        this.busy = false
      }
    },
    clockIn () {
      return this.run(
        api => clockInSlot(api, { date: moment().format('YYYY-MM-DD'), start: nowMinutes(), user: this.user }),
        `Entrada fitxada a les ${minutesLabel(nowMinutes())}`
      )
    },
    clockOut () {
      const slot = this.slotOf(this.open)
      const project = this.projectName
      const today = moment().format('YYYY-MM-DD')
      const message = slot.date !== today
        ? `Sortida del ${moment(slot.date).format('D/M')} fitxada a les 23:59: corregeix-la a Registre si no era aquesta hora`
        : project
          ? `Sortida fitxada: ${formatDuration(Math.max(0, nowMinutes() - slot.start))} a «${project}»`
          : 'Sortida fitxada'
      return this.run(api => clockOutSlot(api, slot, nowMinutes(), today), message)
    },
    onDropdown (active) {
      if (!active || !this.open) return
      const activity = this.activity
      this.form = {
        project: activity && activity.project ? (activity.project.id || activity.project) : null,
        projectSearch: this.projectName,
        description: activity ? activity.description || '' : ''
      }
      this.$nextTick(() => this.$refs.projectInput && this.$refs.projectInput.focus())
    },
    saveProject () {
      const slot = { ...this.slotOf(this.open), project: this.form.project, description: this.form.description }
      // a new activity takes the project's default Tipus dedicació, as in the form
      const project = this.projects.find(p => p.id === this.form.project)
      const preset = project && project.default_dedication_type
      if (!slot.activityId && preset) slot.dedication_type = preset.id || preset
      return this.run(async api => {
        await saveSlot(api, slot)
        if (this.$refs.dropdown) this.$refs.dropdown.toggle()
      })
    }
  }
}
</script>

<style scoped>
.hours-clock { display: inline-flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
.hc-running {
  display: inline-flex; align-items: center; gap: .5rem; max-width: 22rem;
  border-color: var(--a-accent); background: var(--a-accent-soft); color: var(--a-fg);
}
.hc-running b { font-variant-numeric: tabular-nums; }
.hc-project { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--a-fg-2); }
.hc-running.is-earlier { border-color: var(--a-warn-fg, #b45309); background: var(--a-warn-bg, #fef3c7); }
.hc-dot { width: .5rem; height: .5rem; border-radius: 50%; background: #C2410C; animation: hc-pulse 1.6s ease-in-out infinite; }
@keyframes hc-pulse { 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) { .hc-dot { animation: none; } }
.hc-clock-form { width: 20rem; max-width: 80vw; padding: .75rem 1rem; display: flex; flex-direction: column; gap: .5rem; }
.hc-clock-note { font-size: .8125rem; color: var(--a-muted); }
.hc-clock-form :deep(.field) { margin-bottom: 0; }
</style>
