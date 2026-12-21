<template>
  <div>
    <title-bar :title-stack="['Projectes', 'Hores']">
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
            @select="pickPerson"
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
        <!-- the person's calendar events beside the hours (issues/500) -->
        <div v-if="canShowEvents" class="events-toggle">
          <b-switch :model-value="showEvents" size="is-small" @update:model-value="toggleEvents">Calendari</b-switch>
          <b-button
            v-if="eventsOn"
            size="is-small"
            icon-left="refresh"
            :loading="eventsLoading"
            title="Torna a llegir el calendari"
            aria-label="Torna a llegir el calendari"
            @click="loadEvents(true)"
          />
        </div>
        <!-- as in Mes: a new slot, also without drawing it on the grid (issues/492) -->
        <b-button class="filter-end" type="is-primary" icon-left="plus" :disabled="!user" @click="addEntry">Afegeix hores</b-button>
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

        <!-- the panel floats over the grid, which keeps its width (issues/492) -->
        <div ref="body" class="hc-body">
          <div ref="scroller" class="hc-scroll">
            <div class="hc-grid" @click="gridClicked" :class="{ 'has-focus': !!selected || !!selectedEvent, 'has-events': eventsOn }" :style="{ minWidth: mode === 'dia' ? '0' : (weekDays * 120 + 64) + 'px', gridTemplateColumns: `64px repeat(${days.length}, minmax(0, 1fr))` }">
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
                  :class="{ 'is-selected': trayEntry && trayEntry.id === a.id }"
                  :style="a.style"
                  :title="`${a.label}: clica per veure-ho, o arrossega-ho a l'hora en què ho vas fer`"
                  @pointerdown="onTrayDown($event, a)"
                  @keydown.enter.prevent="pickTray(a)"
                >
                  <span>{{ a.label }}</span><b>{{ hoursLabel(a.hours) }} h</b>
                </button>
                <button
                  v-for="e in d.allDayEvents"
                  :key="'e' + e.key"
                  type="button"
                  class="hc-chip is-event"
                  :class="{ 'is-selected': selectedEvent && selectedEvent.key === e.key }"
                  :title="`${e.title}: esdeveniment del calendari de tot el dia`"
                  @click="pickEvent(e)"
                >
                  <span>{{ e.title }}</span><b>tot el dia</b>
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
                  @keydown.enter.prevent="pick(b)"
                >
                  <span class="hc-handle is-top" aria-hidden="true" @pointerdown.stop="onBlockDown($event, b, 'top')" />
                  <span class="hc-title">{{ b.title }}</span>
                  <span class="hc-sub">{{ b.sub }}</span>
                  <span class="hc-handle is-bottom" aria-hidden="true" @pointerdown.stop="onBlockDown($event, b, 'bottom')" />
                </button>
                <button
                  v-for="e in d.events"
                  :key="'e' + e.key"
                  type="button"
                  class="hc-event"
                  :class="{ 'is-selected': selectedEvent && selectedEvent.key === e.key, 'is-tiny': e.tiny }"
                  :style="e.style"
                  :aria-label="e.aria"
                  :title="e.aria"
                  @pointerdown.stop
                  @click="pickEvent(e.pending)"
                >
                  <span class="hc-title">{{ e.title }}</span>
                  <span v-if="!e.tiny" class="hc-sub">{{ e.sub }}</span>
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

          <!-- the same form as Mes (ModalBoxDedication): Data, Hores, Entrada,
               Sortida, Projecte, Descripció, Tipus dedicació, Funció, Tasca (issues/492) -->
          <modal-box-dedication
            ref="panel"
            :panel="wide"
            person-fixed
            class="hc-panel"
            :class="wide ? 'is-' + panelSide : ''"
            :is-active="!!selected"
            :title="selected && selected.draft ? 'Noves hores' : 'Hores'"
            :dedication-object="panelObject"
            :projects="projects"
            :saving="saving"
            @submit="saveForm"
            @cancel="selected = null"
            @delete="deleteSelected"
          />
          <calendar-event-panel
            :panel="wide"
            class="hc-panel"
            :class="wide ? 'is-' + panelSide : ''"
            :is-active="!!selectedEvent"
            :pending="selectedEvent"
            :projects="projects"
            :saving="saving"
            @add="addEvent"
            @edit="editEvent"
            @cancel="selectedEvent = null"
          />
        </div>
        <p class="hc-help">
          Arrossega en un espai buit per crear una franja; arrossega una franja per moure-la d'hora o de dia, o estira-la per dalt o per baix.
          Les franges ratllades són temps fitxat sense projecte: per donar-ne una part a un projecte, fes-hi clic, tria el projecte i ajusta l'entrada i la sortida (la resta continua sense projecte),
          o arrossega-hi les hores «Sense hora». Amb Alt o Maj premuda, arrossegar a dins d'una franja ratllada en dibuixa una de nova.
          Cada franja amb projecte compta com les seves hores dedicades.
          Amb «Calendari», a la dreta de cada dia hi ha els esdeveniments del teu calendari que encara no tenen hores: fes-hi clic i «Afegeix registre».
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
import ModalBoxDedication from '@/components/ModalBoxDedication.vue'
import service from '@/service/index'
import { findCurrentUser, currentUserId, hoursPerson, rememberHoursPerson } from '@/domain/currentUser'
import { canPickPerson, storedPermissions } from '@/domain/routeAccess'
import { expectedHours, festiveOn, festivesBetween, formatDuration } from '@/domain/workdayLog.js'
import {
  viewDates, slotBlocks, layoutDay, gridRange, unslottedActivities, dragTimes,
  timeToMinutes, minutesLabel, snap, SNAP, DAY_END, remainderPieces, HOURS_CLOCK_EVENT, blockMinutes, hoursTotals, newEntrySlot, panelSideFor
} from '@/domain/hoursCalendar.js'
import { saveSlot, saveEntry, deleteSlot, placeActivity, carveFreeSlots, mergeFreeSlots, createFreeSlots } from '@/service/workdaySlots.js'
import { formatNumber } from '@/helpers/format-number'
import { parseHours } from '@/domain/hoursInput'
import { confirmDiscard } from '@/helpers/confirmDiscard.js'
import { entryTint } from '@/domain/entryColors.js'
import CalendarEventPanel from '@/components/CalendarEventPanel.vue'
import { hasCalendar, monthsOf, pendingEvents, readShowEvents, writeShowEvents, eventKey, eventDedicationType, matchEventProject, assignableProjects } from '@/domain/calendarEvents.js'
import { fetchEvents, addEventEntry } from '@/service/calendarEvents.js'

const WEEK_DAYS_KEY = 'hours-week-days'
const PX_PER_HOUR = 48
// the part of a day's column the calendar events take, at its right (issues/500)
const EVENT_LANE = 40


// wide enough for the panel next to the grid; else it is a dialog
const wideScreen = () =>
  typeof window === 'undefined' || typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 1100px)').matches

const readWeekDays = () => {
  try {
    return Number(localStorage.getItem(WEEK_DAYS_KEY)) === 7 ? 7 : 5
  } catch {
    return 5
  }
}

export default {
  name: 'HoresCalendari',
  components: { TitleBar, HoursViewSwitch, LockedPerson, ModalBoxDedication, CalendarEventPanel },
  props: {
    mode: { type: String, default: 'setmana' }
  },
  data () {
    return {
      canPickPerson: canPickPerson(storedPermissions()),
      users: [],
      userNameSearch: '',
      scrolledFor: null,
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
      wide: wideScreen(),
      saving: false,
      // a dragged slot being saved: no other drag starts on the old slots
      dragSaving: false,
      loadSeq: 0,
      pxPerHour: PX_PER_HOUR,
      // the calendar events (issues/500)
      entity: null,
      showEvents: readShowEvents(),
      events: [],
      eventsLoading: false,
      eventsSeq: 0,
      selectedEvent: null,
      panelSide: 'right'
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
    person () {
      return this.users.find(u => u.id === this.user) || null
    },
    canShowEvents () {
      return hasCalendar(this.person, this.entity)
    },
    eventsOn () {
      return this.showEvents && this.canShowEvents
    },
    // the events of the days shown that have no hours yet
    pending () {
      if (!this.eventsOn) return []
      return pendingEvents(this.events, { dates: this.dates, activities: this.activities, logs: this.logs })
    },
    // the day of what the panel shows
    panelDate () {
      if (this.selectedEvent) return this.selectedEvent.date
      return this.selected ? this.selected.date || null : null
    },
    assignable () {
      return assignableProjects(this.projects)
    },
    // the title of the event a slot without a project came from
    eventTitles () {
      return new Map(this.events.map(e => [eventKey(e), e.summary || '']))
    },
    filteredUsers () {
      const q = (this.userNameSearch || '').toLowerCase()
      return this.users.filter(u => u.username.toLowerCase().includes(q))
    },
    allBlocks () {
      return slotBlocks(this.logs, { today: this.today, nowMinutes: this.nowMinutes })
    },
    // the whole day, scrolled to the first hour with something (issues/492)
    range () {
      return { start: 0, end: 24 * 60 }
    },
    // from 7:00, or earlier when something starts earlier
    focusStart () {
      const extra = this.counterBlock ? [this.counterBlock] : []
      const events = this.eventsOn ? this.pending.filter(e => !e.allDay && this.dates.includes(e.date)) : []
      return gridRange([...this.allBlocks, ...extra, ...events]).start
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
        const minutes = this.allBlocks.filter(b => b.date === date).reduce((acc, b) => acc + blockMinutes(b), 0)
        let ghost = null
        if (drag && drag.moved && !drag.block && drag.current.date === date) {
          const label = drag.kind === 'place' ? drag.activity.label : `${minutesLabel(drag.current.start)} – ${minutesLabel(drag.current.end)}`
          ghost = { label, style: this.boxStyle(drag.current.start, drag.current.end, 0, 1) }
        } else if (this.selected && this.selected.draft && this.selected.start !== null && this.selected.date === date) {
          // a new slot not saved yet: it is saved with «Desa» in the panel
          const start = this.selected.start
          const end = Math.max(this.selected.end, start + SNAP)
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
        const dayEvents = this.pending.filter(e => e.date === date)
        return {
          date,
          index,
          events: layoutDay(dayEvents.filter(e => !e.allDay)).map(e => this.eventView(e)),
          allDayEvents: dayEvents.filter(e => e.allDay),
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
            style: entryTint(a.project && a.project.id)
          }))
        }
      })
    },
    // seconds counted as the register does; a slot's hours = its minutes
    totals () {
      return hoursTotals(this.allBlocks, this.activities)
    },
    clockMinutes () {
      return this.totals.clock
    },
    projectMinutes () {
      return this.totals.project
    },
    unassignedMinutes () {
      return this.totals.unassigned
    },
    expectedMinutes () {
      return Math.round(this.dates.reduce((acc, d) => acc + expectedHours(d, this.periods, this.festives), 0) * 60)
    },
    // the selected slot as the panel reads an entry: its activity's fields
    // plus the slot's times (slotId, hour_in, hour_out)
    // hours without a time clicked in the tray: the activity itself
    trayEntry () {
      const b = this.selected
      if (!b || !b.tray) return null
      return this.unslotted.find(a => a.id === b.activityId) || null
    },
    panelObject () {
      const b = this.selected
      if (!b) return null
      if (b.tray) {
        const a = this.trayEntry
        if (!a) return null
        const person = this.users.find(u => u.id === this.user)
        return {
          ...a,
          users_permissions_user: a.users_permissions_user || (person ? { id: person.id, username: person.username } : { id: this.user })
        }
      }
      const activity = b.activity ? this.activityById.get(b.activity.id) || b.activity : null
      const person = this.users.find(u => u.id === this.user)
      const prefill = b.prefill || {}
      const project = b.project || prefill.project || null
      return {
        ...(activity || {}),
        id: activity ? activity.id : 0,
        slotId: b.id || null,
        date: b.date,
        hour_in: b.start === null ? '' : minutesLabel(b.start).padStart(5, '0'),
        hour_out: b.open || b.end === null ? '' : minutesLabel(b.end).padStart(5, '0'),
        ...(prefill.hours ? { hours: prefill.hours } : {}),
        ...(prefill.dedication_type ? { dedication_type: { id: prefill.dedication_type } } : {}),
        project: project ? { id: project.id, name: project.name } : null,
        description: activity ? activity.description || '' : prefill.description || '',
        users_permissions_user: person ? { id: person.id, username: person.username } : { id: this.user }
      }
    }
  },
  watch: {
    panelDate () {
      this.$nextTick(() => this.placePanel())
    },
    user () {
      this.selected = null
      this.selectedEvent = null
      this.events = []
      this.load()
    },
    dates (a, b) {
      if (a.join() !== b.join()) this.load()
    },
    mode () {
      this.selected = null
    },
    // one panel at a time: an entry or an event
    selected (b) {
      if (b) this.selectedEvent = null
    }
  },
  created () {
    // the day columns' elements, for the pointer maths (not reactive)
    this.columns = []
  },
  async mounted () {
    this.tick = setInterval(() => { this.now = moment() }, 60 * 1000)
    window.addEventListener(HOURS_CLOCK_EVENT, this.clockChanged)
    window.addEventListener('resize', this.onWideChange)
    service({ requiresAuth: true, cached: true }).get('projects/basic?_limit=-1').then(r => { this.projects = r.data })
    service({ requiresAuth: true, cached: true }).get('me').then(r => { this.entity = r.data }).catch(() => {})
    const r = await service({ requiresAuth: true, cached: true }).get('users')
    this.users = r.data.filter(u => !u.hidden)
    // the person picked on another view of Hores, else the one logged in
    const me = this.canPickPerson ? hoursPerson(r.data) : findCurrentUser(r.data)
    if (me && me.id) {
      this.userNameSearch = me.username
      this.user = me.id
    } else if (!this.canPickPerson) {
      this.user = currentUserId()
    }
  },
  // leaving the view (another view, the menu, the tour) with changes not saved
  // in the panel: asked first, as a click inside the view does (issues/492)
  beforeRouteLeave () {
    return this.leavePanel()
  },
  // Setmana ↔ Dia: the same view, another route; a new day (?data=) keeps the
  // panel, the arrows ask before moving
  beforeRouteUpdate (to, from) {
    if (to.path === from.path) return true
    return this.leavePanel()
  },
  beforeUnmount () {
    clearInterval(this.tick)
    window.removeEventListener(HOURS_CLOCK_EVENT, this.clockChanged)
    window.removeEventListener('resize', this.onWideChange)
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

    top (minutes) {
      return ((minutes - this.range.start) / 60) * PX_PER_HOUR
    },
    // lane: 'hours', or 'events' (the right part of the day with «Calendari» on)
    boxStyle (start, end, col, cols, lane = 'hours') {
      const top = this.top(start)
      // a 15-minute slot is 12 px: a taller minimum spilled over the next one
      const height = Math.max(((end - start) / 60) * PX_PER_HOUR - 1, 8)
      const events = this.eventsOn ? EVENT_LANE : 0
      const from = lane === 'events' ? 100 - events : 0
      const width = lane === 'events' ? events : 100 - events
      return {
        top: top + 'px',
        height: height + 'px',
        left: `calc(${from + (col / cols) * width}% + ${lane === 'events' ? 1 : 3}px)`,
        width: `calc(${width / cols}% - ${lane === 'events' ? 3 : 6}px)`
      }
    },
    eventView (e) {
      const time = `${minutesLabel(e.start)} – ${minutesLabel(e.end)}`
      // the project its title names, by the rules of «Importa .ics» (issues/500)
      const project = matchEventProject(e.title, this.assignable)
      return {
        key: e.key,
        pending: e,
        title: e.title,
        project: project ? project.name : '',
        sub: project ? `${time} · ${project.name}` : time,
        tiny: e.end - e.start <= 30,
        aria: `Esdeveniment del calendari: ${e.title}, ${time}${project ? `, projecte ${project.name}` : ''}`,
        style: this.boxStyle(e.start, e.end, e.col || 0, e.cols || 1, 'events')
      }
    },
    blockView (b) {
      const project = b.project
      const activity = b.activity ? this.activityById.get(b.activity.id) || b.activity : null
      const short = b.end - b.start < 45
      const tiny = b.end - b.start <= 20
      const time = b.open ? `${minutesLabel(b.start)} – sense sortida` : `${minutesLabel(b.start)} – ${minutesLabel(b.end)}`
      const fromEvent = !project && b.log && b.log.uid_ical ? this.eventTitles.get(b.log.uid_ical) : ''
      const desc = activity && activity.description ? ` · ${activity.description}` : fromEvent ? ` · ${fromEvent}` : ''
      return {
        ...b,
        key: b.id,
        title: project ? project.name : 'Sense projecte',
        sub: short ? time : `${time} · ${formatDuration(b.end - b.start)}${desc}`,
        aria: `${project ? project.name : 'Sense projecte'}, ${time}`,
        tiny,
        style: {
          ...this.boxStyle(b.start, b.end, b.col || 0, b.cols || 1),
          ...(project ? entryTint(project.id) : {}),
          flexDirection: short ? 'row' : 'column'
        }
      }
    },
    // at the right, or at the left when it would cover the day it shows
    placePanel () {
      const index = this.panelDate ? this.dates.indexOf(this.panelDate) : -1
      const column = index >= 0 ? this.columns[index] : null
      const body = this.$refs.body
      const width = this.$el && this.$el.querySelector ? (this.$el.querySelector('.hc-panel') || {}).offsetWidth || 336 : 336
      this.panelSide = panelSideFor(
        column && column.getBoundingClientRect(), body && body.getBoundingClientRect(), width, this.dates.length === 1
      )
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
      this.loadEvents()
      this.scrollToFocus()
      if (this.selected && (this.panelDirty() || (this.selected.draft && this.dates.includes(this.selected.date)))) {
        // what is being typed stays (the clock or a save elsewhere reloads)
      } else if (this.selected && this.selected.tray) {
        if (!this.trayEntry) this.selected = null
      } else if (this.selected) {
        const b = this.allBlocks.find(x => x.id === this.selected.id)
        if (b) this.select(b)
        else this.selected = null
      }
    },
    // once per period and person: later loads (a save) keep the scroll
    scrollToFocus () {
      const key = `${this.user}|${this.dates.join(',')}`
      if (this.scrolledFor === key) return
      this.scrolledFor = key
      this.$nextTick(() => {
        const el = this.$refs.scroller
        // a quarter of an hour above, so the hour's label shows whole
        if (el) el.scrollTop = Math.max(0, this.top(this.focusStart) - PX_PER_HOUR / 4)
      })
    },
    // the events of the months shown (issues/500); kept a few minutes, fresh:
    // read the calendar again
    async loadEvents (fresh = false) {
      if (!this.eventsOn || !this.user) return
      const seq = ++this.eventsSeq
      const { from, to } = monthsOf(this.dates)
      this.eventsLoading = true
      try {
        const events = await fetchEvents(service({ requiresAuth: true }), { user: this.user, from, to, fresh })
        if (seq === this.eventsSeq) this.events = events
      } catch (error) {
        if (seq === this.eventsSeq) {
          this.events = []
          this.$buefy.toast.open({ message: "No s'ha pogut llegir el calendari", type: 'is-danger', queue: false })
        }
      } finally {
        if (seq === this.eventsSeq) this.eventsLoading = false
      }
    },
    toggleEvents (on) {
      this.showEvents = !!on
      writeShowEvents(this.showEvents)
      if (!this.showEvents) this.selectedEvent = null
      else this.loadEvents()
    },
    // a click on an event: it opens in the panel, the one open closes it
    async pickEvent (e) {
      const same = !!(this.selectedEvent && this.selectedEvent.key === e.key)
      if (this.selected && !(await this.leavePanel())) return
      this.selected = null
      this.selectedEvent = same ? null : e
    },
    // «Afegeix registre»: its hours now; the new slot opens in the panel
    async addEvent (project) {
      const e = this.selectedEvent
      // a second click while the first one saves adds nothing more
      if (!e || this.saving) return
      this.saving = true
      try {
        const api = service({ requiresAuth: true })
        const r = await addEventEntry(api, { event: e.event, project, user: this.user })
        this.selectedEvent = null
        await this.load()
        await this.tidy([e.date], [r.id])
        const saved = this.allBlocks.find(x => x.id === r.id)
        if (saved) this.select(saved)
        this.notifyClock()
        this.$buefy.snackbar.open({ message: 'Registre afegit', queue: false })
      } catch (error) {
        this.failed(error)
      } finally {
        this.saving = false
      }
    },
    // «Edita i afegeix»: the hours form, filled in from the event
    editEvent (project) {
      const e = this.selectedEvent
      if (!e) return
      this.selectedEvent = null
      this.select({
        id: null,
        draft: true,
        date: e.date,
        start: e.allDay ? null : e.start,
        end: e.allDay ? null : e.end,
        open: false,
        project: null,
        activity: null,
        prefill: {
          project,
          description: e.title,
          hours: e.allDay ? null : e.hours,
          dedication_type: eventDedicationType(e.title, project),
          uid_ical: e.key
        }
      })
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
      // while a save is under way the grid is about to change: a drag now
      // would carve the free time as it was
      if (this.saving || this.dragSaving) return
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
        d.current = { date: this.dates[index], start, end: Math.min(DAY_END, start + length) }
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
        if (d.kind === 'place') await this.pickTray(d.activity)
        else if (d.block || d.free) await this.pick(d.block || d.free)
        // a click on an empty spot closes what the panel shows (issues/492)
        else await this.closePanels()
        return
      }
      this.dragSaving = true
      try {
        const api = service({ requiresAuth: true })
        if (d.kind === 'create') {
          // nothing is saved until «Desa»: closing the panel drops it
          this.drag = null
          this.openDraft(d.current)
        } else if (d.kind === 'place') {
          const id = await placeActivity(api, d.activity, { date: d.current.date, start: d.current.start, user: this.user })
          const length = Math.max(SNAP, Math.round((Number(d.activity.hours) || 0) * 60))
          await this.carve(api, { date: d.current.date, start: d.current.start, end: Math.min(DAY_END, d.current.start + length), id })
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
          await this.tidy([b.date, c.date], [b.id])
        }
      } catch (error) {
        this.drag = null
        this.failed(error)
        this.load()
      } finally {
        this.dragSaving = false
      }
    },

    // a new slot in the panel, saved only with «Desa»; closing it drops it
    async openDraft ({ date, start, end }) {
      if (this.selected && !(await this.leavePanel())) return
      this.select({ id: null, draft: true, date, start, end, open: false, project: null, activity: null })
      this.$nextTick(() => {
        const input = this.$refs.panel && this.$refs.panel.$refs.projectInput
        if (input) input.focus()
      })
    },
    pickPerson (option) {
      this.user = option ? option.id : null
      rememberHoursPerson(this.user)
    },
    addEntry () {
      this.openDraft(newEntrySlot({ dates: this.dates, today: this.today, nowMinutes: this.nowMinutes, blocks: this.allBlocks }))
    },
    tapped (b) {
      if (!this.touchTap) return
      this.touchTap = false
      this.pick(b)
    },
    // the clocked time without a project of that day gives way to a slot
    carve (api, { date, start, end, id }) {
      const free = this.allBlocks
        .filter(b => b.date === date && !b.project && !b.open && b.id !== id)
        .map(b => ({ id: b.id, start: b.start, end: b.end }))
      return carveFreeSlots(api, free, { date, start, end, user: this.user })
    },
    // after a change: the free slots of those days that touch are one again
    // touched: the slots just moved or saved, the only ones that join a free
    // slot they merely touch (planMerge)
    async tidy (dates, touched = []) {
      const api = service({ requiresAuth: true })
      let changed = false
      for (const date of [...new Set(dates)]) {
        // a slot added from a calendar event stays itself (issues/500)
        const free = this.allBlocks
          .filter(b => b.date === date && !b.project && !b.open && !(b.log && b.log.uid_ical))
          .map(b => ({ id: b.id, start: b.start, end: b.end }))
        const plan = await mergeFreeSlots(api, free, { date, touched })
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
      this.selected = b
    },
    // a click on a slot (or hours «Sense hora»): opens it in the panel; the one
    // open already closes it. Changes not saved are asked about first (issues/492)
    async pick (b) {
      const same = !!(this.selected && b && this.selected.id === b.id)
      if (this.selected && !(await this.leavePanel())) return
      this.selected = same ? null : b
    },
    // the day names, «Sense hora» and the hour labels: a click on their empty
    // spots closes the panel too; the columns do it in onUp (issues/492)
    gridClicked (event) {
      const target = event && event.target
      if (!target || !target.closest) return
      if (target.closest('.hc-col, .hc-block, .hc-chip, .hc-event, button, a, input')) return
      this.closePanels()
    },
    async closePanels () {
      if (!this.selected && !this.selectedEvent) return
      if (this.selected && !(await this.leavePanel())) return
      this.selected = null
      this.selectedEvent = null
    },
    pickTray (a) {
      return this.pick({ tray: true, id: `tray-${a.id}`, activityId: a.id, date: a.date })
    },
    // true when the panel can be left: no changes, or they are dropped
    async leavePanel () {
      if (!this.panelDirty()) return true
      return confirmDiscard(this.$buefy)
    },
    panelDirty () {
      const panel = this.$refs.panel
      return !!(panel && panel.isDirty && panel.isDirty())
    },
    // hours without a time (the tray): a click shows them in the panel, as in Mes
    selectTray (a) {
      this.selected = { tray: true, id: `tray-${a.id}`, activityId: a.id, date: a.date }
    },
    // form: what the panel sends (date, hours, hour_in, hour_out, project,
    // description, dedication_type, activity_type, task). The same form for a
    // slot and for hours without a time: an entry makes a slot, none leaves
    // the hours «Sense hora» (saveEntry).
    async saveForm (form) {
      const b = this.selected
      if (!b) return
      const start = timeToMinutes(form.hour_in || null)
      const end = timeToMinutes(form.hour_out || null)
      if (start !== null && end !== null && end <= start) {
        this.$buefy.toast.open({ message: "La sortida ha de ser després de l'entrada", type: 'is-danger', queue: false })
        return
      }
      const hours = parseHours(form.hours)
      if (start === null && Number.isNaN(hours)) {
        this.$buefy.toast.open({ message: 'Les hores han de ser un número, com 1,5 o 1:30', type: 'is-danger', queue: false })
        return
      }
      const date = form.date ? moment(form.date).format('YYYY-MM-DD') : b.date
      const slotId = b.tray ? null : b.id || null
      const activityId = b.tray ? b.activityId : b.activity ? b.activity.id : null
      this.saving = true
      try {
        const api = service({ requiresAuth: true })
        const r = await saveEntry(api, {
          activityId,
          slotId,
          date,
          start,
          end,
          hours: Number.isNaN(hours) ? null : hours,
          user: this.user,
          project: form.project || null,
          description: form.description || '',
          dedication_type: form.dedication_type,
          activity_type: form.activity_type,
          task: form.task,
          // hours of a calendar event: from «Edita i afegeix», or a slot added
          // without a project that gets one (issues/500)
          uid_ical: (b.prefill && b.prefill.uid_ical) || (b.log && b.log.uid_ical) || undefined
        })
        if (r.id && form.project && r.end !== null) {
          await this.carve(api, { date, start, end: r.end, id: r.id })
          // part of clocked time without a project given to one: the rest stays clocked
          if (!b.draft && !b.tray && !b.project && !b.open && date === b.date) {
            await createFreeSlots(api, remainderPieces(b, start, r.end), { date, user: this.user })
          }
        }
        await this.load()
        if (r.id) await this.tidy([...new Set([b.date, date])], [r.id])
        const saved = r.id ? this.allBlocks.find(x => x.id === r.id) : null
        const unslotted = !r.id && this.unslotted.find(a => a.id === r.activityId)
        if (saved) this.select(saved)
        else if (unslotted) this.selectTray(unslotted)
        else this.selected = null
        if (slotId || r.id) this.notifyClock()
        this.$buefy.snackbar.open({ message: 'Desat', queue: false })
      } catch (error) {
        this.failed(error)
      } finally {
        this.saving = false
      }
    },
    // the panel has asked «Esborrar?» already
    async deleteSelected () {
      const b = this.selected
      if (b && b.tray) {
        try {
          await service({ requiresAuth: true }).delete(`activities/${b.activityId}`)
          this.selected = null
          await this.load()
        } catch (error) {
          this.failed(error)
        }
        return
      }
      if (!b || !b.id) return
      try {
        await deleteSlot(service({ requiresAuth: true }), { id: b.id, activityId: b.activity ? b.activity.id : null })
        this.selected = null
        await this.load()
        this.notifyClock()
      } catch (error) {
        this.failed(error)
      }
    },
    onWideChange () {
      this.wide = wideScreen()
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
.filter-end { margin-left: auto; }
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

.hc-body { position: relative; }
/* the whole day scrolls under the day names and «Sense hora» (issues/492) */
.hc-scroll {
  --hc-head-h: 3.5rem;
  flex: 999 1 36rem; min-width: 0; overflow: auto;
  max-height: max(24rem, calc(100vh - 15rem));
  background: var(--a-surface); border: 1px solid var(--a-line); border-radius: 12px;
}
.hc-head, .hc-corner:not(.hc-tray-label) { position: sticky; top: 0; z-index: 6; height: var(--hc-head-h); box-sizing: border-box; background: var(--a-surface); }
.hc-tray, .hc-tray-label { position: sticky; top: var(--hc-head-h); z-index: 6; }
.hc-tray-label { background: var(--a-surface); border-bottom: 1px solid var(--a-line); }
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
.hc-chip.is-selected { box-shadow: 0 0 0 2px var(--a-fg); }
/* the hours «Sense hora» look like the ones on the grid: border and name (issues/492) */
.hc-chip:not(.is-event) { border-left: 4px solid var(--c); border-radius: 6px; padding-left: 7px; }
.hc-chip:not(.is-event) span { font-weight: 700; }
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
.hc-block.is-selected { box-shadow: 0 0 0 2px var(--a-fg); z-index: 2; }
/* a slot open in the side panel: the rest steps back (issues/492) */
.hc-block, .hc-chip { transition: opacity .15s ease; }
.hc-grid.has-focus .hc-block:not(.is-selected):not(.is-dragging),
.hc-grid.has-focus .hc-chip:not(.is-selected) { opacity: .35; }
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

/* wide screens: over the grid; narrow ones get a dialog */
.hc-panel.is-right, .hc-panel.is-left {
  position: absolute; top: 3rem; z-index: 20; width: 21rem; max-width: calc(100% - 2rem);
  box-shadow: 0 12px 32px rgba(0, 0, 0, .18);
}
.hc-panel.is-right { right: .5rem; }
.hc-panel.is-left { left: 4.5rem; }
.events-toggle { display: inline-flex; align-items: center; gap: .5rem; }
/* the calendar events: a lane at the right of the day (issues/500) */
.hc-grid.has-events .hc-col {
  background-image:
    linear-gradient(to bottom, var(--a-line-soft) 1px, transparent 1px),
    linear-gradient(to right, transparent calc(60% - 1px), var(--a-line-soft) calc(60% - 1px), var(--a-line-soft) 60%, transparent 60%);
}
.hc-event {
  position: absolute; box-sizing: border-box; overflow: hidden;
  display: flex; flex-direction: column; align-items: flex-start; padding: 2px 5px;
  border: 1px dashed var(--a-fg-2, #555); border-radius: 6px;
  background: repeating-linear-gradient(45deg, var(--a-surface) 0 5px, var(--a-thead) 5px 10px);
  color: var(--a-fg-2); font: inherit; text-align: left; cursor: pointer; z-index: 1;
}
.hc-event:hover { border-style: solid; color: var(--a-fg); }
.hc-event.is-selected { border: 2px solid var(--a-fg); color: var(--a-fg); z-index: 2; }
.hc-event.is-tiny { padding: 0 4px; justify-content: center; }
.hc-event.is-tiny .hc-title { font-size: .6875rem; line-height: 1; }
.hc-chip.is-event { cursor: pointer; border: 1px dashed var(--a-fg-2, #555); background: var(--a-surface); color: var(--a-fg-2); }
.hc-grid.has-focus .hc-event:not(.is-selected) { opacity: .35; }
.hc-help { margin-top: .75rem; font-size: .8125rem; color: var(--a-muted); }
</style>
