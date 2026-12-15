<template>
  <div>
    <title-bar :title-stack="['Projectes', 'Hores']" :subtitle="subtitle">
      <hours-view-switch />
    </title-bar>
    <section class="section is-main-section">
      <form class="filter-bar" role="search" aria-label="Filtres" @submit.prevent>
        <label v-if="canPickPerson" class="filter-select filter-person">
          <span>Persona</span>
          <b-autocomplete
            v-model="userNameSearch"
            placeholder="Tria una persona"
            :keep-first="false"
            :open-on-focus="true"
            :data="filteredUsers"
            field="username"
            :clearable="true"
            @select="option => (user = option ? option.id : null)"
          />
        </label>
        <locked-person v-else />
        <div class="month-nav">
          <button type="button" class="button" :aria-label="mode === 'dia' ? 'Dia anterior' : 'Setmana anterior'" @click="move(-1)">
            <b-icon icon="chevron-left" />
          </button>
          <span class="month-nav-label">{{ periodLabel }}</span>
          <button type="button" class="button" :aria-label="mode === 'dia' ? 'Dia següent' : 'Setmana següent'" @click="move(1)">
            <b-icon icon="chevron-right" />
          </button>
          <button type="button" class="button" :disabled="isToday" @click="goToday">Avui</button>
        </div>
        <div v-if="mode === 'setmana'" class="segmented" role="group" aria-label="Dies">
          <button type="button" :class="{ 'is-on': weekDays === 5 }" @click="setWeekDays(5)">Dl–Dv</button>
          <button type="button" :class="{ 'is-on': weekDays === 7 }" @click="setWeekDays(7)">Tota la setmana</button>
        </div>
      </form>

      <p v-if="!user" class="notification is-info">Tria una persona per veure les seves hores.</p>
      <template v-else>
        <div class="hc-bars" aria-live="polite">
          <div class="hc-bar">
            <span>Fitxat</span>
            <span class="hc-track"><i class="is-clock" :style="{ width: pct(clockMinutes) }" /></span>
            <b>{{ duration(clockMinutes) }}</b>
            <small v-if="expectedMinutes">de {{ duration(expectedMinutes) }}</small>
          </div>
          <div class="hc-bar">
            <span>A projectes</span>
            <span class="hc-track"><i class="is-project" :style="{ width: pct(projectMinutes) }" /></span>
            <b>{{ duration(projectMinutes) }}</b>
          </div>
          <span v-if="unassignedMinutes" class="hc-warn">{{ duration(unassignedMinutes) }} fitxades sense projecte</span>
        </div>

        <div class="hc-body">
          <div class="hc-scroll">
            <div class="hc-grid" :style="{ minWidth: mode === 'dia' ? '0' : (weekDays * 120 + 64) + 'px', gridTemplateColumns: `64px repeat(${days.length}, minmax(0, 1fr))` }">
              <!-- head: the day, its total and its holiday -->
              <div class="hc-corner" />
              <div v-for="d in days" :key="'h' + d.date" class="hc-head" :class="{ 'is-today': d.today, 'is-off': d.off }">
                <span class="hc-num">{{ d.num }}</span>
                <span class="hc-day">
                  <b>{{ d.name }}</b>
                  <small>{{ d.festive || (d.minutes ? duration(d.minutes) : '') }}</small>
                </span>
              </div>
              <!-- hours entered without a time (month view, Afegeix hores): drag them onto the grid -->
              <div class="hc-corner hc-tray-label">Sense hora</div>
              <div v-for="d in days" :key="'t' + d.date" class="hc-tray">
                <button
                  v-for="a in d.tray"
                  :key="a.id"
                  type="button"
                  class="hc-chip"
                  :style="a.style"
                  :title="`${a.label}: arrossega-ho a l'hora en què ho vas fer`"
                  @pointerdown="onTrayDown($event, a)"
                >
                  <span>{{ a.label }}</span><b>{{ hoursLabel(a.hours) }} h</b>
                </button>
              </div>
              <!-- the time grid -->
              <div class="hc-gutter" :style="{ height: gridHeight + 'px' }">
                <span v-for="h in hourMarks" :key="h.minutes" :style="{ top: h.top + 'px' }">{{ h.label }}</span>
              </div>
              <div
                v-for="(d, index) in days"
                :key="'c' + d.date"
                :ref="el => setColumn(el, index)"
                class="hc-col"
                :class="{ 'is-off': d.off }"
                :style="{ height: gridHeight + 'px', backgroundSize: `100% ${pxPerHour}px` }"
                @pointerdown="onColumnDown($event, index)"
              >
                <button
                  v-for="b in d.blocks"
                  :key="b.key"
                  type="button"
                  class="hc-block"
                  :class="{ 'is-free': !b.project, 'is-open': b.open, 'is-selected': selected && selected.id === b.id, 'is-dragging': b.dragging, 'is-tiny': b.tiny }"
                  :style="b.style"
                  :aria-label="b.aria"
                  @pointerdown.stop="onBlockDown($event, b, 'move')"
                  @click="tapped(b)"
                  @keydown.enter.prevent="select(b)"
                >
                  <span class="hc-handle is-top" aria-hidden="true" @pointerdown.stop="onBlockDown($event, b, 'top')" />
                  <span class="hc-title">{{ b.title }}</span>
                  <span class="hc-sub">{{ b.sub }}</span>
                  <span class="hc-handle is-bottom" aria-hidden="true" @pointerdown.stop="onBlockDown($event, b, 'bottom')" />
                </button>
                <div v-if="d.counter" class="hc-block is-counter" :style="d.counter.style" :aria-label="d.counter.aria">
                  <span class="hc-title">{{ d.counter.title }}</span>
                  <span class="hc-sub">{{ d.counter.sub }}</span>
                </div>
                <div v-if="d.ghost" class="hc-ghost" :style="d.ghost.style">{{ d.ghost.label }}</div>
                <div v-if="d.today && nowTop !== null" class="hc-now" :style="{ top: nowTop + 'px' }" aria-hidden="true" />
              </div>
            </div>
          </div>

          <aside v-if="selected" class="hc-panel" aria-label="Franja seleccionada">
            <div class="hc-panel-head">
              <div>
                <small>{{ selected.draft ? 'Nova franja' : 'Franja' }}</small>
                <h2>{{ selectedDayLabel }}</h2>
              </div>
              <button type="button" class="delete" aria-label="Tanca" @click="selected = null" />
            </div>
            <div class="hc-times">
              <b-field label="Entrada" label-position="on-border">
                <input v-model="form.in" class="input" type="time" step="60" aria-label="Entrada">
              </b-field>
              <b-field label="Sortida" label-position="on-border">
                <input v-model="form.out" class="input" type="time" step="60" aria-label="Sortida">
              </b-field>
            </div>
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
                @select="option => (form.project = option ? option.id : null)"
              />
            </b-field>
            <b-field label="Descripció">
              <b-input v-model="form.description" />
            </b-field>
            <p class="hc-panel-note">{{ panelNote }}</p>
            <div class="hc-panel-actions">
              <b-button type="is-primary" :loading="saving" @click="saveForm">Desa</b-button>
              <b-button v-if="selected.draft" :disabled="saving" @click="selected = null">Descarta</b-button>
              <b-button v-else type="is-danger" outlined :disabled="saving" @click="confirmDelete">Elimina</b-button>
            </div>
          </aside>
        </div>
        <p class="hc-help">
          Arrossega en un espai buit per crear una franja; arrossega una franja per moure-la d'hora o de dia, o estira-la per dalt o per baix.
          Les franges ratllades són temps fitxat sense projecte: per donar-ne una part a un projecte, fes-hi clic, tria el projecte i ajusta l'entrada i la sortida (la resta continua sense projecte),
          o arrossega-hi les hores «Sense hora». Amb Alt o Maj premuda, arrossegar a dins d'una franja ratllada en dibuixa una de nova.
          Cada franja amb projecte compta com les seves hores dedicades.
        </p>
      </template>
    </section>
  </div>
</template>

<script>
// Week / day view of «Hores» (issues/492): the workday register as a time grid.
// One slot = one activity (service/workdaySlots.js), so dragging a slot changes
// both the clocked time and the hours dedicated to its project.
import moment from 'moment'
import TitleBar from '@/components/TitleBar.vue'
import HoursViewSwitch from '@/components/HoursViewSwitch.vue'
import LockedPerson from '@/components/LockedPerson.vue'
import service from '@/service/index'
import { findCurrentUser, currentUserId } from '@/domain/currentUser'
import { canPickPerson, storedPermissions } from '@/domain/routeAccess'
import { expectedHours, festiveOn, festivesBetween, formatDuration } from '@/domain/workdayLog.js'
import {
  viewDates, slotBlocks, layoutDay, gridRange, unslottedActivities, dragTimes,
  timeToMinutes, minutesLabel, snap, SNAP, remainderPieces, HOURS_CLOCK_EVENT
} from '@/domain/hoursCalendar.js'
import { saveSlot, deleteSlot, placeActivity, carveFreeSlots, mergeFreeSlots, createFreeSlots } from '@/service/workdaySlots.js'
import { formatNumber } from '@/helpers/format-number'

const WEEK_DAYS_KEY = 'hours-week-days'
const PX_PER_HOUR = 48
const COLORS = ['#2F6FD0', '#7A4FC9', '#B5651D', '#2E7D4F', '#C2417A', '#1F8A9A', '#8A6D1E', '#5A6B7B']

// a project's colour as a light background (amount of colour) or dark text
const mix = (hex, amount, base) => {
  const c = parseInt(hex.slice(1), 16)
  const ch = [c >> 16, (c >> 8) & 255, c & 255].map(v => Math.round(v * amount + base * (1 - amount)))
  return `rgb(${ch.join(',')})`
}
const tint = hex => ({ '--c': hex, background: mix(hex, 0.14, 255), color: mix(hex, 0.7, 0) })

const readWeekDays = () => {
  try {
    return Number(localStorage.getItem(WEEK_DAYS_KEY)) === 7 ? 7 : 5
  } catch {
    return 5
  }
}

export default {
  name: 'HoresCalendari',
  components: { TitleBar, HoursViewSwitch, LockedPerson },
  props: {
    mode: { type: String, default: 'setmana' }
  },
  data () {
    return {
      canPickPerson: canPickPerson(storedPermissions()),
      users: [],
      userNameSearch: '',
      user: null,
      // ?data=2026-07-20 opens that week / day (links, manual captures)
      anchor: moment(this.$route && this.$route.query.data, 'YYYY-MM-DD', true).isValid()
        ? this.$route.query.data
        : moment().format('YYYY-MM-DD'),
      weekDays: readWeekDays(),
      logs: [],
      activities: [],
      periods: [],
      festives: [],
      counter: null,
      projects: [],
      now: moment(),
      drag: null,
      selected: null,
      form: { in: '', out: '', project: null, projectSearch: '', description: '' },
      saving: false,
      loadSeq: 0,
      pxPerHour: PX_PER_HOUR
    }
  },
  computed: {
    dates () {
      return viewDates(this.anchor, this.mode, this.weekDays)
    },
    today () {
      return this.now.format('YYYY-MM-DD')
    },
    isToday () {
      return this.dates.includes(this.today)
    },
    nowMinutes () {
      return this.now.hours() * 60 + this.now.minutes()
    },
    periodLabel () {
      if (this.mode === 'dia') return moment(this.anchor).format('dddd D MMMM YYYY')
      const first = moment(this.dates[0])
      return `Setmana ${first.isoWeek()} · ${first.format('D MMM')} – ${moment(this.dates[this.dates.length - 1]).format('D MMM YYYY')}`
    },
    subtitle () {
      return this.mode === 'dia' ? 'Vista diària' : 'Vista setmanal'
    },
    filteredUsers () {
      const q = (this.userNameSearch || '').toLowerCase()
      return this.users.filter(u => u.username.toLowerCase().includes(q))
    },
    filteredProjects () {
      const q = (this.form.projectSearch || '').toLowerCase()
      return this.projects.filter(p => (p.name || '').toLowerCase().includes(q)).slice(0, 50)
    },
    projectColors () {
      const ids = [...new Set(this.activities.map(a => a.project && a.project.id).filter(Boolean))].sort((a, b) => a - b)
      return new Map(ids.map((id, i) => [id, COLORS[i % COLORS.length]]))
    },
    allBlocks () {
      return slotBlocks(this.logs, { today: this.today, nowMinutes: this.nowMinutes })
    },
    range () {
      const extra = this.counterBlock ? [this.counterBlock] : []
      return gridRange([...this.allBlocks, ...extra])
    },
    gridHeight () {
      return ((this.range.end - this.range.start) / 60) * PX_PER_HOUR
    },
    hourMarks () {
      const marks = []
      for (let m = this.range.start; m < this.range.end; m += 60) {
        marks.push({ minutes: m, label: `${m / 60}:00`, top: this.top(m) })
      }
      return marks
    },
    nowTop () {
      return this.nowMinutes >= this.range.start && this.nowMinutes <= this.range.end ? this.top(this.nowMinutes) : null
    },
    counterBlock () {
      if (!this.counter || !this.counter.start) return null
      const start = moment(this.counter.start)
      const date = start.format('YYYY-MM-DD')
      if (!this.dates.includes(date)) return null
      const s = start.hours() * 60 + start.minutes()
      const end = date === this.today ? Math.max(this.nowMinutes, s + SNAP) : 24 * 60
      return { date, start: s, end }
    },
    activityById () {
      return new Map(this.activities.map(a => [a.id, a]))
    },
    unslotted () {
      return unslottedActivities(this.activities, this.logs).filter(a => Number(a.hours) > 0)
    },
    days () {
      return this.dates.map((date, index) => {
        const d = moment(date)
        const festive = festiveOn(date, this.festives)
        let blocks = this.allBlocks.filter(b => b.date === date)
        const drag = this.drag
        if (drag && drag.moved && drag.block) {
          blocks = blocks.filter(b => b.id !== drag.block.id)
          if (drag.current.date === date) blocks.push({ ...drag.block, ...drag.current, dragging: true })
        }
        const laid = layoutDay(blocks).map(b => this.blockView(b))
        const minutes = this.allBlocks.filter(b => b.date === date && !b.open).reduce((acc, b) => acc + b.end - b.start, 0)
        let ghost = null
        if (drag && drag.moved && !drag.block && drag.current.date === date) {
          const label = drag.kind === 'place' ? drag.activity.label : `${minutesLabel(drag.current.start)} – ${minutesLabel(drag.current.end)}`
          ghost = { label, style: this.boxStyle(drag.current.start, drag.current.end, 0, 1) }
        } else if (this.selected && this.selected.draft && this.selected.date === date) {
          // a new slot not saved yet: it is saved with «Desa» in the panel
          const s = timeToMinutes(this.form.in)
          const e = timeToMinutes(this.form.out)
          const start = s === null ? this.selected.start : s
          const end = e === null || e <= start ? start + SNAP : e
          ghost = { label: `Nova franja · ${minutesLabel(start)} – ${minutesLabel(end)}`, style: this.boxStyle(start, end, 0, 1) }
        }
        let counter = null
        if (this.counterBlock && this.counterBlock.date === date) {
          const c = this.counterBlock
          const project = this.counter.project && this.counter.project.name
          counter = {
            style: this.boxStyle(c.start, c.end, 0, 1),
            title: project || 'Comptador',
            sub: `${minutesLabel(c.start)} – en curs`,
            aria: `Comptador en curs des de les ${minutesLabel(c.start)}`
          }
        }
        return {
          date,
          index,
          num: d.date(),
          name: d.format('dddd'),
          today: date === this.today,
          off: d.isoWeekday() > 5 || !!festive,
          festive: festive ? (festive.festive_type && festive.festive_type.name) || 'Festiu' : '',
          minutes,
          blocks: laid,
          ghost,
          counter,
          tray: this.unslotted.filter(a => a.date === date).map(a => ({
            ...a,
            label: a.project && a.project.name ? a.project.name : 'Sense projecte',
            style: tint(this.colorOf(a.project && a.project.id))
          }))
        }
      })
    },
    clockMinutes () {
      return this.allBlocks.filter(b => !b.open).reduce((acc, b) => acc + b.end - b.start, 0)
    },
    projectMinutes () {
      return Math.round(this.activities.reduce((acc, a) => acc + (a.project && a.project.id ? Number(a.hours) || 0 : 0), 0) * 60)
    },
    unassignedMinutes () {
      return this.allBlocks.filter(b => !b.open && !b.project).reduce((acc, b) => acc + b.end - b.start, 0)
    },
    expectedMinutes () {
      return Math.round(this.dates.reduce((acc, d) => acc + expectedHours(d, this.periods, this.festives), 0) * 60)
    },
    selectedDayLabel () {
      return this.selected ? moment(this.selected.date).format('dddd D MMMM') : ''
    },
    panelNote () {
      const s = timeToMinutes(this.form.in)
      const e = timeToMinutes(this.form.out)
      if (s === null || e === null) return 'Sense sortida: la franja és oberta.'
      if (e <= s) return "La sortida ha de ser després de l'entrada."
      const project = this.projects.find(p => p.id === this.form.project)
      return project
        ? `Compta ${this.hoursLabel((e - s) / 60)} h a «${project.name}» aquest dia.`
        : `${formatDuration(e - s)} fitxades sense projecte: tria'n un perquè comptin com a hores dedicades. Si només n'hi va una part, ajusta l'entrada i la sortida.`
    }
  },
  watch: {
    user () {
      this.selected = null
      this.load()
    },
    dates (a, b) {
      if (a.join() !== b.join()) this.load()
    },
    mode () {
      this.selected = null
    }
  },
  created () {
    // the day columns' elements, for the pointer maths (not reactive)
    this.columns = []
  },
  async mounted () {
    this.tick = setInterval(() => { this.now = moment() }, 60 * 1000)
    window.addEventListener(HOURS_CLOCK_EVENT, this.clockChanged)
    service({ requiresAuth: true, cached: true }).get('projects/basic?_limit=-1').then(r => { this.projects = r.data })
    const r = await service({ requiresAuth: true, cached: true }).get('users')
    this.users = r.data.filter(u => !u.hidden)
    const me = findCurrentUser(r.data)
    if (me && me.id) {
      this.userNameSearch = me.username
      this.user = me.id
    } else if (!this.canPickPerson) {
      this.user = currentUserId()
    }
  },
  beforeUnmount () {
    clearInterval(this.tick)
    window.removeEventListener(HOURS_CLOCK_EVENT, this.clockChanged)
    this.stopListening()
  },
  methods: {
    hoursLabel (h) {
      return formatNumber(h, 2, 0)
    },
    duration (minutes) {
      return formatDuration(minutes)
    },
    pct (minutes) {
      const base = Math.max(this.expectedMinutes, this.clockMinutes, this.projectMinutes, 1)
      return Math.min(100, Math.round((minutes / base) * 100)) + '%'
    },
    colorOf (projectId) {
      return projectId ? this.projectColors.get(projectId) || COLORS[0] : '#8A8A84'
    },
    top (minutes) {
      return ((minutes - this.range.start) / 60) * PX_PER_HOUR
    },
    boxStyle (start, end, col, cols) {
      const top = this.top(start)
      // a 15-minute slot is 12 px: a taller minimum spilled over the next one
      const height = Math.max(((end - start) / 60) * PX_PER_HOUR - 1, 8)
      return {
        top: top + 'px',
        height: height + 'px',
        left: `calc(${(col / cols) * 100}% + 3px)`,
        width: `calc(${100 / cols}% - 6px)`
      }
    },
    blockView (b) {
      const project = b.project
      const activity = b.activity ? this.activityById.get(b.activity.id) || b.activity : null
      const short = b.end - b.start < 45
      const tiny = b.end - b.start <= 20
      const time = b.open ? `${minutesLabel(b.start)} – sense sortida` : `${minutesLabel(b.start)} – ${minutesLabel(b.end)}`
      const desc = activity && activity.description ? ` · ${activity.description}` : ''
      return {
        ...b,
        key: b.id,
        title: project ? project.name : 'Sense projecte',
        sub: short ? time : `${time} · ${formatDuration(b.end - b.start)}${desc}`,
        aria: `${project ? project.name : 'Sense projecte'}, ${time}`,
        tiny,
        style: {
          ...this.boxStyle(b.start, b.end, b.col || 0, b.cols || 1),
          ...(project ? tint(this.colorOf(project.id)) : {}),
          flexDirection: short ? 'row' : 'column'
        }
      }
    },
    setColumn (el, index) {
      this.columns[index] = el
    },
    async load () {
      if (!this.user) return
      const seq = ++this.loadSeq
      const from = this.dates[0]
      const to = this.dates[this.dates.length - 1]
      const api = service({ requiresAuth: true })
      const user = this.user
      const [logs, activities, periods, festives, counters] = await Promise.all([
        api.get(`workday-logs?_where[date_gte]=${from}&[date_lte]=${to}&[users_permissions_user.id]=${user}&_limit=-1`),
        api.get(`activities/calendar?_where[date_gte]=${from}&[date_lte]=${to}&[users_permissions_user.id]=${user}&_limit=-1`),
        api.get(`daily-dedications?_limit=-1&_where[users_permissions_user.id]=${user}`),
        service({ requiresAuth: true, cached: true }).get(festivesBetween(from, to)),
        api.get(`time-counters?_where[users_permissions_user.id]=${user}`).catch(() => ({ data: [] }))
      ])
      if (seq !== this.loadSeq) return
      this.logs = logs.data
      this.activities = activities.data
      this.periods = periods.data
      this.festives = festives.data.filter(
        f => !f.users_permissions_user || (f.users_permissions_user.id || f.users_permissions_user) === user
      )
      this.counter = counters.data && counters.data.length ? counters.data[0] : null
      this.now = moment()
      if (this.selected) {
        const b = this.allBlocks.find(x => x.id === this.selected.id)
        if (b) this.select(b)
        else this.selected = null
      }
    },
    move (step) {
      this.anchor = moment(this.anchor).add(step, this.mode === 'dia' ? 'day' : 'week').format('YYYY-MM-DD')
    },
    goToday () {
      this.anchor = moment().format('YYYY-MM-DD')
    },
    setWeekDays (n) {
      this.weekDays = n
      try { localStorage.setItem(WEEK_DAYS_KEY, String(n)) } catch { /* private window */ }
    },

    // ---- pointer: create, move, resize, place ----
    minutesAt (clientY, index) {
      const col = this.columns[index] || this.columns[0]
      const rect = col.getBoundingClientRect()
      const m = this.range.start + ((clientY - rect.top) / PX_PER_HOUR) * 60
      return Math.min(Math.max(m, this.range.start), this.range.end)
    },
    dayAt (clientX, fallback) {
      const index = this.columns.findIndex(c => {
        if (!c) return false
        const r = c.getBoundingClientRect()
        return clientX >= r.left && clientX <= r.right
      })
      return index === -1 ? fallback : index
    },
    begin (event, drag) {
      if (event.button !== undefined && event.button !== 0) return
      event.preventDefault()
      this.drag = { ...drag, x: event.clientX, y: event.clientY, moved: false }
      window.addEventListener('pointermove', this.onMove)
      window.addEventListener('pointerup', this.onUp)
      window.addEventListener('pointercancel', this.stopDrag)
    },
    stopListening () {
      window.removeEventListener('pointermove', this.onMove)
      window.removeEventListener('pointerup', this.onUp)
      window.removeEventListener('pointercancel', this.stopDrag)
    },
    stopDrag () {
      this.stopListening()
      this.drag = null
    },
    onColumnDown (event, index) {
      // on a phone a finger on the grid scrolls it; slots are made in Registre
      if (event.pointerType === 'touch') return
      if (event.target !== this.columns[index]) return
      const at = Math.floor(this.minutesAt(event.clientY, index) / SNAP) * SNAP
      this.begin(event, { kind: 'create', index, anchor: at, current: { date: this.dates[index], start: at, end: at + SNAP } })
    },
    onBlockDown (event, block, kind) {
      // inside clocked time without a project, a drag marks the part spent on
      // a project (a new slot carved out of it); a click selects it
      if (kind === 'move' && !block.project && event.pointerType === 'touch') {
        // a tap selects it (tapped), a swipe scrolls
        this.touchTap = true
        return
      }
      // dragged with Alt or Shift, clocked time without a project gets a new
      // slot drawn inside it; a plain drag moves it like any other slot
      if (kind === 'move' && !block.project && !block.open && (event.altKey || event.shiftKey)) {
        const index = this.dates.indexOf(block.date)
        const at = Math.floor(this.minutesAt(event.clientY, index) / SNAP) * SNAP
        this.begin(event, { kind: 'create', free: block, index, anchor: at, current: { date: block.date, start: at, end: at + SNAP } })
        return
      }
      this.begin(event, { kind, block, index: this.dates.indexOf(block.date), current: { date: block.date, start: block.start, end: block.end } })
    },
    onTrayDown (event, activity) {
      this.begin(event, { kind: 'place', activity, index: this.dates.indexOf(activity.date), current: { date: activity.date, start: 0, end: 0 } })
    },
    onMove (event) {
      const d = this.drag
      if (!d) return
      // a click that wobbles a little is still a click (it used to cut 15 minutes)
      if (!d.moved && Math.hypot(event.clientX - d.x, event.clientY - d.y) < 6) return
      d.moved = true
      if (d.kind === 'create') {
        const m = snap(this.minutesAt(event.clientY, d.index))
        const start = Math.min(d.anchor, m)
        const end = Math.max(d.anchor + SNAP, m)
        d.current = { date: this.dates[d.index], start, end }
      } else if (d.kind === 'place') {
        const index = this.dayAt(event.clientX, d.index)
        const start = snap(this.minutesAt(event.clientY, index))
        const length = Math.max(SNAP, Math.round((Number(d.activity.hours) || 0) * 60))
        d.current = { date: this.dates[index], start, end: Math.min(24 * 60, start + length) }
      } else {
        const delta = ((event.clientY - d.y) / PX_PER_HOUR) * 60
        const times = dragTimes(d.block, delta, d.kind)
        const date = d.kind === 'move' ? this.dates[this.dayAt(event.clientX, d.index)] : d.block.date
        d.current = { date, ...times }
      }
    },
    async onUp () {
      const d = this.drag
      this.stopListening()
      if (!d) return
      if (!d.moved) {
        this.drag = null
        if (d.block || d.free) this.select(d.block || d.free)
        return
      }
      try {
        const api = service({ requiresAuth: true })
        if (d.kind === 'create') {
          // nothing is saved until «Desa»: closing the panel drops it
          this.drag = null
          this.select({ id: null, draft: true, date: d.current.date, start: d.current.start, end: d.current.end, open: false, project: null, activity: null })
          this.$nextTick(() => this.$refs.projectInput && this.$refs.projectInput.focus())
        } else if (d.kind === 'place') {
          const id = await placeActivity(api, d.activity, { date: d.current.date, start: d.current.start, user: this.user })
          const length = Math.max(SNAP, Math.round((Number(d.activity.hours) || 0) * 60))
          await this.carve(api, { date: d.current.date, start: d.current.start, end: Math.min(24 * 60, d.current.start + length), id })
          this.drag = null
          await this.load()
          await this.tidy([d.current.date])
        } else {
          const b = d.block
          const c = d.current
          if (c.date !== b.date || c.start !== b.start || c.end !== b.end) {
            const activity = b.activity ? this.activityById.get(b.activity.id) || b.activity : null
            await saveSlot(api, {
              id: b.id,
              activityId: activity ? activity.id : null,
              date: c.date,
              start: c.start,
              // an open slot keeps no exit unless its bottom was dragged
              end: b.open && d.kind !== 'bottom' ? null : c.end,
              user: this.user,
              project: b.project ? b.project.id : null,
              description: activity ? activity.description : ''
            })
            if (b.project && !(b.open && d.kind !== 'bottom')) await this.carve(api, { ...c, id: b.id })
          }
          this.drag = null
          await this.load()
          await this.tidy([b.date, c.date])
        }
      } catch (error) {
        this.drag = null
        this.failed(error)
        this.load()
      }
    },

    tapped (b) {
      if (!this.touchTap) return
      this.touchTap = false
      this.select(b)
    },
    // the clocked time without a project of that day gives way to a slot
    carve (api, { date, start, end, id }) {
      const free = this.allBlocks
        .filter(b => b.date === date && !b.project && !b.open && b.id !== id)
        .map(b => ({ id: b.id, start: b.start, end: b.end }))
      return carveFreeSlots(api, free, { date, start, end, user: this.user })
    },
    // after a change: the free slots of those days that touch are one again
    async tidy (dates) {
      const api = service({ requiresAuth: true })
      let changed = false
      for (const date of [...new Set(dates)]) {
        const free = this.allBlocks
          .filter(b => b.date === date && !b.project && !b.open)
          .map(b => ({ id: b.id, start: b.start, end: b.end }))
        const plan = await mergeFreeSlots(api, free, { date })
        if (plan.updates.length || plan.deletes.length) changed = true
      }
      if (changed) await this.load()
      this.notifyClock()
    },
    // the clock at the top (HoursClock) follows the slots changed here
    notifyClock () {
      window.dispatchEvent(new CustomEvent(HOURS_CLOCK_EVENT, { detail: { source: this } }))
    },
    clockChanged (event) {
      if (event && event.detail && event.detail.source === this) return
      this.load()
    },

    // ---- the panel ----
    select (b) {
      const activity = b.activity ? this.activityById.get(b.activity.id) || b.activity : null
      this.selected = b
      this.form = {
        in: minutesLabel(b.start).padStart(5, '0'),
        out: b.open ? '' : minutesLabel(b.end).padStart(5, '0'),
        project: b.project ? b.project.id : null,
        projectSearch: b.project ? b.project.name : '',
        description: activity ? activity.description || '' : ''
      }
    },
    async saveForm () {
      const b = this.selected
      const start = timeToMinutes(this.form.in)
      const end = timeToMinutes(this.form.out)
      if (start === null || (end !== null && end <= start)) {
        this.$buefy.toast.open({ message: "La sortida ha de ser després de l'entrada", type: 'is-danger', queue: false })
        return
      }
      this.saving = true
      try {
        const api = service({ requiresAuth: true })
        const r = await saveSlot(api, {
          id: b.id,
          activityId: b.activity ? b.activity.id : null,
          date: b.date,
          start,
          end,
          user: this.user,
          project: this.form.project,
          description: this.form.description
        })
        if (this.form.project && end !== null) {
          await this.carve(api, { date: b.date, start, end, id: r.id })
          // part of clocked time without a project given to one: the rest stays clocked
          if (!b.draft && !b.project && !b.open) await createFreeSlots(api, remainderPieces(b, start, end), { date: b.date, user: this.user })
        }
        await this.load()
        await this.tidy([b.date])
        const saved = this.allBlocks.find(x => x.id === r.id)
        if (saved) this.select(saved)
        this.$buefy.snackbar.open({ message: 'Desat', queue: false })
      } catch (error) {
        this.failed(error)
      } finally {
        this.saving = false
      }
    },
    confirmDelete () {
      const b = this.selected
      this.$buefy.dialog.confirm({
        title: 'Esborrar?',
        message: b.activity
          ? "S'esborrarà la franja i les hores dedicades al projecte. No es podrà desfer."
          : "S'esborrarà la franja. No es podrà desfer.",
        confirmText: 'Esborra',
        type: 'is-danger',
        onConfirm: async () => {
          try {
            await deleteSlot(service({ requiresAuth: true }), { id: b.id, activityId: b.activity ? b.activity.id : null })
            this.selected = null
            await this.load()
            this.notifyClock()
          } catch (error) {
            this.failed(error)
          }
        }
      })
    },
    failed (error) {
      const data = error && error.response && error.response.data
      const reason = (data && data.error && data.error.message) || (error && error.message)
      this.$buefy.toast.open({
        message: reason ? `No s'ha pogut desar: ${reason}` : "No s'ha pogut desar",
        type: 'is-danger',
        queue: false
      })
    }
  }
}
</script>

<style scoped>
.filter-person { min-width: 18rem; }
.filter-person :deep(.autocomplete) { flex: 1; }
.filter-person :deep(.input) { border: 0; box-shadow: none; font-weight: 700; }
.month-nav { display: inline-flex; align-items: center; gap: .5rem; }
.month-nav-label { min-width: 13rem; text-align: center; font-weight: 800; }
.month-nav-label:first-letter { text-transform: uppercase; }
@media (max-width: 768px) {
  .month-nav { flex-wrap: wrap; }
  .month-nav-label { min-width: 0; flex: 1 1 8rem; }
}

.hc-bars {
  display: flex; flex-wrap: wrap; align-items: center; gap: .75rem 2rem;
  padding: .875rem 1.25rem; margin-bottom: 1rem;
  background: var(--a-surface); border: 1px solid var(--a-line); border-radius: 12px;
}
.hc-bar { display: flex; align-items: center; gap: .75rem; flex: 1 1 18rem; }
.hc-bar > span:first-child { width: 6.5rem; color: var(--a-fg-2); }
.hc-track { flex: 1; height: 8px; border-radius: 4px; background: var(--a-line-soft); overflow: hidden; }
.hc-track i { display: block; height: 100%; }
.hc-track .is-clock { background: var(--a-fg); }
.hc-track .is-project { background: var(--a-accent); }
.hc-bar small { color: var(--a-muted); }
.hc-warn { padding: .25rem .625rem; border-radius: 8px; background: var(--a-warn-bg); color: var(--a-warn-fg); font-weight: 600; font-size: .875rem; }

.hc-body { display: flex; flex-wrap: wrap; gap: 1rem; align-items: flex-start; }
.hc-scroll {
  flex: 999 1 36rem; min-width: 0; overflow-x: auto;
  background: var(--a-surface); border: 1px solid var(--a-line); border-radius: 12px;
}
.hc-grid { display: grid; }
.hc-corner { border-bottom: 1px solid var(--a-line); }
.hc-head {
  display: flex; align-items: center; gap: .5rem; padding: .625rem .75rem;
  border-left: 1px solid var(--a-line-soft); border-bottom: 1px solid var(--a-line);
}
.hc-head.is-off { background: var(--a-thead); }
.hc-num {
  width: 2.25rem; height: 2.25rem; border-radius: 50%; flex: none;
  display: inline-flex; align-items: center; justify-content: center;
  font-size: 1.25rem; font-weight: 700;
}
.hc-head.is-today .hc-num { background: var(--a-accent); color: var(--a-on-accent); }
.hc-day { display: flex; flex-direction: column; min-width: 0; line-height: 1.2; }
.hc-day b:first-letter { text-transform: uppercase; }
.hc-day small { color: var(--a-accent); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hc-tray-label { font-size: .6875rem; color: var(--a-muted); text-align: right; padding: .5rem .375rem; line-height: 1.2; }
.hc-tray {
  display: flex; flex-direction: column; gap: 3px; padding: 4px;
  border-left: 1px solid var(--a-line-soft); border-bottom: 1px solid var(--a-line); background: var(--a-thead);
  min-height: 1.75rem;
}
.hc-chip {
  display: flex; gap: .375rem; align-items: center; width: 100%;
  padding: 3px 6px; border: 0; border-radius: 5px; cursor: grab; touch-action: none;
  font: inherit; font-size: .75rem; text-align: left;
}
.hc-chip span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hc-chip b { margin-left: auto; white-space: nowrap; }
.hc-gutter { position: relative; }
.hc-gutter span {
  position: absolute; right: .5rem; transform: translateY(-50%);
  font-size: .75rem; color: var(--a-muted);
}
.hc-gutter span:first-child { transform: none; }
.hc-col {
  position: relative; border-left: 1px solid var(--a-line-soft); cursor: crosshair;
  background-image: linear-gradient(to bottom, var(--a-line-soft) 1px, transparent 1px);
}
.hc-col.is-off { background-color: var(--a-thead); }
.hc-block {
  position: absolute; box-sizing: border-box; overflow: hidden;
  display: flex; gap: 0 .5rem; align-items: flex-start; padding: 3px 7px;
  border: 0; border-left: 4px solid var(--c); border-radius: 6px;
  font: inherit; text-align: left; cursor: grab; touch-action: none;
}
.hc-block.is-free { touch-action: auto; }
.hc-block.is-free {
  border-left-color: #C08A55; color: #6E3A0C;
  background: repeating-linear-gradient(135deg, #F4E6D6 0 6px, #FBF5EE 6px 12px);
}
.hc-block.is-open { border-bottom: 2px dashed var(--c); }
.hc-block.is-selected { box-shadow: 0 0 0 2px var(--a-focus); z-index: 2; }
.hc-block.is-dragging { opacity: .85; box-shadow: 0 6px 16px rgba(0, 0, 0, .18); z-index: 3; cursor: grabbing; }
.hc-block.is-counter { cursor: default; background: var(--a-accent-soft); color: var(--a-fg); border-left-color: var(--a-accent); border-bottom: 2px dashed var(--a-accent); }
.hc-title { font-size: .8125rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.hc-sub { font-size: .75rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.hc-block.is-tiny { padding: 0 6px; align-items: center; }
.hc-block.is-tiny .hc-title, .hc-block.is-tiny .hc-sub { font-size: .6875rem; line-height: 1; }
.hc-block.is-tiny .hc-handle { height: 3px; }
.hc-handle { position: absolute; left: 0; right: 0; height: 6px; cursor: ns-resize; }
.hc-handle.is-top { top: 0; }
.hc-handle.is-bottom { bottom: 0; }
.hc-ghost {
  position: absolute; box-sizing: border-box; padding: 3px 7px; border-radius: 6px; pointer-events: none;
  border: 2px dashed var(--a-accent); background: var(--a-accent-soft);
  color: var(--a-accent); font-size: .75rem; font-weight: 700; z-index: 4;
}
.hc-now { position: absolute; left: 0; right: 0; height: 2px; background: #C2410C; pointer-events: none; z-index: 5; }

.hc-panel {
  flex: 1 1 17rem; max-width: 21rem; padding: 1rem 1.125rem;
  display: flex; flex-direction: column; gap: .75rem;
  background: var(--a-surface); border: 1px solid var(--a-line); border-radius: 12px;
}
.hc-panel-head { display: flex; justify-content: space-between; align-items: flex-start; }
.hc-panel-head small { font-size: .6875rem; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--a-accent); }
.hc-panel-head h2 { font-size: 1.0625rem; font-weight: 800; }
.hc-panel-head h2:first-letter { text-transform: uppercase; }
.hc-times { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; margin-top: .5rem; }
.hc-panel-note { font-size: .8125rem; color: var(--a-fg-2); background: var(--a-accent-soft); border-radius: 8px; padding: .5rem .75rem; }
.hc-panel-actions { display: flex; gap: .5rem; }
.hc-help { margin-top: .75rem; font-size: .8125rem; color: var(--a-muted); }
</style>
