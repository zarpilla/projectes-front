<template>
  <div>
    <modal-box
      :is-active="isModalActive"
      :trash-object-name="trashObjectName"
      @confirm="trashConfirm"
      @cancel="trashCancel"
    />
    <modal-box-dedication
      :is-active="isModalEditActive && !usePanel"
      :dedication-object="dedicationObject"
      :projects="projects"
      :users="users"
      :counter="counterClicked ? counter : null"
      :saving="saving"
      @submit="modalSubmit"
      @cancel="modalCancel"
      @delete="modalDelete"
      @counter-continue="counterContinue"
    />
    <modal-box-festive
      :is-active="isModalFestiveActive"
      :festive-object="festiveObject"
      :users="users"
      :festive-types="festiveTypes"
      :kind="festiveKind"
      :common-link="isAdmin ? commonFestivesPath : ''"
      :person="user || null"
      @submit="modalFestiveSubmit"
      @cancel="modalFestiveCancel"
      @delete="modalFestiveDelete"
    />
    <modal-box-move-project
      :is-active="isModalMoveToProject"
      :projects="projects"
      @submit="modalMoveToProjectSubmit"
      @cancel="modalMoveToProjectCancel"
    />

    <b-loading
      :is-full-page="true"
      v-model="isLoading"
      :can-cancel="false"
    ></b-loading>
    <b-loading
      :is-full-page="true"
      v-model="isLoadingImport"
      :can-cancel="false"
    ></b-loading>
    <b-loading
      :is-full-page="true"
      v-model="isLoadingMove"
      :can-cancel="false"
    ></b-loading>

    <!-- Redesign A: total, views and actions in one labelled toolbar
         (titles kept: the e2e tests use them) -->
    <div class="hours-toolbar">
      <div class="hours-total">
        <span>Total</span>
        <b>{{ hoursLabel(superTotal) }}</b>
      </div>
      <div class="segmented" role="group" aria-label="Vista">
        <button type="button" title="Vista calendari" :class="{ 'is-on': viewType == 'calendar' }" :aria-pressed="viewType == 'calendar' ? 'true' : 'false'" @click="viewType = 'calendar'">Calendari</button>
        <button type="button" title="Vista taula" :class="{ 'is-on': viewType == 'table' }" :aria-pressed="viewType == 'table' ? 'true' : 'false'" @click="viewType = 'table'">Taula</button>
        <button type="button" title="Vista completa" :class="{ 'is-on': viewType == 'all' }" :aria-pressed="viewType == 'all' ? 'true' : 'false'" @click="viewType = 'all'">Tot</button>
      </div>
      <div class="segmented" role="group" aria-label="Colors per">
        <button type="button" title="Vista persona" :class="{ 'is-on': colorType == 'user' }" :aria-pressed="colorType == 'user' ? 'true' : 'false'" @click="colorTypeChanged('user')">Per persona</button>
        <button type="button" title="Vista projecte" :class="{ 'is-on': colorType == 'project' }" :aria-pressed="colorType == 'project' ? 'true' : 'false'" @click="colorTypeChanged('project')">Per projecte</button>
      </div>
      <!-- which entries are shown, each on or off (issues/478) -->
      <div class="segmented type-filter" role="group" aria-label="Tipus">
        <span class="segmented-label">Tipus</span>
        <button
          v-for="t in typeOptions"
          :key="t.key"
          type="button"
          :title="(typeFilter[t.key] ? 'Amaga ' : 'Mostra ') + t.label.toLowerCase()"
          :class="{ 'is-on': typeFilter[t.key] }"
          :aria-pressed="typeFilter[t.key] ? 'true' : 'false'"
          @click="toggleType(t.key)"
        >{{ t.label }}</button>
      </div>
      <div class="hours-actions">
        <download-excel name="hores-dedicades" class="export" :data="activitiesJSON" :fields="exportFields">
          <b-button size="is-small" title="Exporta dades" icon-left="download">Exporta</b-button>
        </download-excel>
        <!-- the person's calendar events in each day, to add with one click (issues/500) -->
        <b-switch v-if="canShowEvents" class="events-switch" :model-value="showEvents" size="is-small" @update:model-value="toggleEvents">Calendari</b-switch>
        <b-button
          size="is-small"
          title="Importar des de calendari *.ics"
          :disabled="!user"
          :loading="isLoadingImport"
          icon-left="calendar-import"
          @click="importFromCalendar(true)"
        >Importa .ics</b-button>
        <b-button
          size="is-small"
          title="Moure hores entre projectes"
          :disabled="!project"
          :loading="isLoadingMove"
          icon-left="swap-horizontal"
          @click="showModalMoveToProject"
        >Mou hores</b-button>
        <!-- vacances, permisos, baixes and one's own holidays, festiu local… (issues/477);
             the holidays for everyone are entered in Taules auxiliars › Calendari (issues/499) -->
        <b-button size="is-small" title="Afegir absència o festiu local" icon-left="calendar-remove" @click="showModalFestive(null)">Festiu/Absència</b-button>
        <!-- «Comptador» is now «Fitxa l'entrada» at the top (HoursClock, issues/492);
             a counter started before still shows below and stops as it did.
             «Afegeix hores» is in the filter row, as in Setmana and Dia (Dedicacio.vue) -->
      </div>
    </div>

    <card-component class="has-table has-mobile-sort-spaced" v-if="counter">
      <div
        class="card-body is-total zhas-text-danger clickable"
        @click="showModalCounter"
      >
        <div class="columns">
          <div class="column is-4 has-text-weight-bold has-text-danger">
            <b-icon icon="clock-outline" />
            Activitat actual
          </div>
          <div class="column is-3 has-text-weight-bold">
            <time-counter :counter="counter" @update="updateCounter" />
          </div>
          <div class="column is-5">
            {{ counter.project ? counter.project.name : "" }}<br />
            {{ counter.description ? counter.description : "" }}
          </div>
        </div>
      </div>
    </card-component>

    <!-- clicking an entry opens it in a panel at the side, as on the week / day
         grid (issues/492); a dialog on narrow screens and for an old counter.
         The panel floats over the month (it doesn't narrow it): at the right,
         or at the left for a weekend day it would cover, at its row -->
    <div ref="hoursBody" class="hours-body" :style="panelPlace.style">
    <div class="hours-main" @click="calendarClicked">
    <p v-if="needsPerson" class="notification is-light">Tria una persona per veure'n les hores.</p>
    <v-calendar
      ref="calendar"
      locale="ca"
      class="custom-calendar max-w-full mb-5"
      :class="{ 'has-focus': !!panelFocus }"
      :first-day-of-week="2"
      :masks="masks"
      :attributes="attributes"
      :initial-page="calendarInitialPage"
      @update:pages="pages => pageChange(pages[0])"
      title-position="left"
      expanded
      v-if="viewType == 'all' || viewType == 'calendar'"
    >
      <template v-slot:day-content="{ day, attributes }">
        <!-- drop target: an entry dragged here moves (Alt / Ctrl: copies), its
             handle repeats it on the working days up to here (issues/492) -->
        <div
          class="flex flex-col h-full z-10 overflow-hidden"
          :class="{ 'is-drop-target': dropDate && dropDate === isoDay(day), 'is-focus-day': panelFocus && panelFocus.date === isoDay(day) }"
          @click="dayTapped(day)"
          @dragover="dragOverDay($event, day)"
          @dragleave="dragLeaveDay(day)"
          @drop.prevent="dropOnDay($event, day)"
        >
          <span
            class="day-label text-sm text-gray-900"
            @click="dayClicked(day)"
            >{{ day.day }}</span
          >
          <span
            class="day-sum-label text-sm text-gray-900 week-total"
            v-if="day && (day.weekdayPosition === 7 || day.dayFromEnd === 1)"
            >Setmana: {{ weekSum(day.isoWeeknumber) }} h</span
          >
          <span
            class="day-sum-label text-sm text-gray-900"
            v-if="daySum(attributes)"
            >{{ daySum(attributes) }} h<span
              v-if="
                daySumPending(attributes) &&
                  daySumPending(attributes) !== daySum(attributes)
              "
            >
              / {{ daySumPending(attributes) }} h</span
            >
          </span>
          <!-- on a phone: one colour stripe per entry, the names are in the list below -->
          <span class="day-stripes" aria-hidden="true">
            <i
              v-for="attr in (attributes || []).filter(a => a.customData && shown(a))"
              :key="attr.key"
              :class="{ 'is-pending': attr.customData.pending }"
              :style="{ backgroundColor: attr.customData.bg_project }"
            />
          </span>
          <div class="day-entries flex-grow overflow-y-auto overflow-x-auto">
            <span
              v-for="attr in (attributes || []).filter(shown)"
              :key="attr.key"
              class="
                text-xs
                leading-tight
                rounded-sm
                p-1
                mt-0
                mb-1
                tag tag-hours
              "
              :class="[attr.customData ? attr.customData.class : null, { 'is-draggable': isDraggableEntry(attr), 'is-selected': isOpenEntry(attr) }]"
              :style="attr.customData && attr.customData.tint
                ? { ...attr.customData.tint, borderLeft: '3px solid var(--c)' }
                : { backgroundColor: attr.customData ? attr.customData.bg_project : 'transparent' }"
              :draggable="isDraggableEntry(attr) ? 'true' : null"
              :title="isDraggableEntry(attr) ? 'Arrossega-ho a un altre dia per moure-ho (amb Alt, per copiar-ho)' : null"
              @dragstart="dragStartEntry($event, attr)"
              @dragend="dragEnd"
            >
              <span
                v-if="attr.customData && attr.customData.type === 'activity'"
                @click="showModal(attr.customData.a)"
              >
                {{ attr.customData.project }} - {{ attr.customData.username }}
                {{ attr.customData.hours ? `- ${hoursLabel(attr.customData.hours)}` : "" }}
              </span>
              <!-- Chrome drags the entry even from inside the handle: the
                   pointer going down here makes that drag a repeat -->
              <span
                v-if="isDraggableEntry(attr)"
                class="repeat-handle"
                title="Arrossega fins a un altre dia per repetir-ho els dies laborables fins allà"
                aria-hidden="true"
                @click.stop
                @pointerdown="armRepeat"
              >⇥</span>
              <span
                v-if="attr.customData && attr.customData.type === 'festive'"
                @click="showModalFestive(attr.customData.a)"
              >
                {{ attr.customData.project }} - {{ attr.customData.username }}
                {{ attr.customData.hours ? `- ${hoursLabel(attr.customData.hours)}` : "" }}
              </span>
              <span
                v-if="attr.customData && attr.customData.type === 'ical'"
                @click="pickEvent(attr)"
              >
                {{ attr.customData.project }} - {{ attr.customData.username }}
                {{ attr.customData.hours ? `- ${hoursLabel(attr.customData.hours)}` : "" }}
              </span>
            </span>
          </div>
        </div>
      </template>
    </v-calendar>

    <!-- on a phone the month grid only shows stripes: the entries, listed by day -->
    <section
      v-if="(viewType == 'all' || viewType == 'calendar') && !needsPerson"
      class="hours-agenda"
      aria-label="Hores del mes per dia"
    >
      <p v-if="!agenda.length" class="agenda-empty">Cap hora en aquestes dates.</p>
      <div v-for="week in agenda" :key="week.key" class="agenda-week">
        <div class="agenda-week-title">
          <span>Setmana {{ week.week }}</span>
          <b>{{ hoursLabel(week.hours) }}</b>
        </div>
        <div
          v-for="d in week.days"
          :key="d.date"
          :id="'agenda-' + d.date"
          class="agenda-day"
          :class="{ 'is-today': d.date === today }"
        >
          <div class="agenda-day-title">
            <span class="agenda-day-name">{{ agendaDayTitle(d.date) }}</span>
            <span class="agenda-day-hours">{{ hoursLabel(d.hours) }}</span>
            <button
              type="button"
              class="agenda-add"
              :aria-label="'Afegeix hores el ' + agendaDayTitle(d.date)"
              @click="showModal({ date: d.date })"
            >
              <b-icon icon="plus" size="is-small" />
            </button>
          </div>
          <button
            v-for="e in d.entries.filter(e => shown(e.attr))"
            :key="e.key"
            type="button"
            class="agenda-entry"
            :class="{ 'is-pending': e.pending }"
            @click="openAgendaEntry(e)"
          >
            <i class="agenda-color" :style="{ backgroundColor: e.color }" />
            <span class="agenda-text">
              <span class="agenda-project">{{ e.project }}</span>
              <span v-if="e.type === 'festive' || !user || e.pending" class="agenda-sub">
                {{ e.type === "festive" ? festiveLabel(e.attr) + " · " + e.username : e.pending ? "Calendari, per importar" : e.username }}
              </span>
            </span>
            <span v-if="e.type !== 'festive'" class="agenda-hours">{{ hoursLabel(e.hours) }}</span>
          </button>
        </div>
      </div>
    </section>

    <!-- <week-calendar :events="events"></week-calendar> -->

    <!-- «Taula»: one box, a header row per day and a row per entry -->
    <div class="table-view" v-if="(viewType == 'all' || viewType == 'table') && !needsPerson">
      <p v-if="!tableDays.length" class="hours-table-empty">Cap hora en aquestes dates.</p>
      <div v-else class="hours-table-box">
        <table class="table is-fullwidth is-hoverable hours-table">
          <thead>
            <tr>
              <th class="col-color" aria-hidden="true"></th>
              <th>Projecte</th>
              <th v-if="!user" class="col-person">Persona</th>
              <th class="col-type">Tipus</th>
              <th class="has-text-right">Hores</th>
              <th class="col-actions"><span class="is-sr-only">Accions</span></th>
            </tr>
          </thead>
          <tbody v-for="d in tableDays" :key="d.day">
            <tr class="hours-day" :class="{ 'is-today': d.day === today }">
              <td class="col-color"></td>
              <td class="hours-day-name">{{ formatTitle(d.day) }}</td>
              <td v-if="!user" class="col-person"></td>
              <td class="col-type"></td>
              <td class="has-text-right hours-num">{{ hoursLabel(d.hours) }}</td>
              <td class="col-actions">
                <button
                  type="button"
                  class="row-action is-accent"
                  title="Afegeix hores"
                  :aria-label="'Afegeix hores el ' + formatTitle(d.day)"
                  @click="showModal({ date: d.day })"
                >
                  <b-icon icon="plus" custom-size="default" />
                </button>
              </td>
            </tr>
            <tr v-for="a in d.entries" :key="a.id" class="hours-entry" @click="showModal(a)">
              <td class="col-color"><i :style="{ backgroundColor: a.color }" /></td>
              <td>
                <div class="hours-project">{{ a.project && a.project.name ? a.project.name : "" }}</div>
                <div v-if="a.description" class="hours-sub">{{ a.description }}</div>
                <div v-if="entryDetail(a)" class="hours-sub is-phone">{{ entryDetail(a) }}</div>
              </td>
              <td v-if="!user" class="is-nowrap col-person">
                {{ a.users_permissions_user && a.users_permissions_user.username ? a.users_permissions_user.username : "" }}
              </td>
              <td class="hours-sub col-type">{{ entryType(a) }}</td>
              <td class="has-text-right hours-num">{{ hoursLabel(a.hours) }}</td>
              <td class="col-actions">
                <span v-if="a.invoiced" class="row-action is-static" title="Facturada: no es pot esborrar">
                  <b-icon icon="lock-outline" custom-size="default" />
                </span>
                <button
                  v-else
                  type="button"
                  class="row-action is-danger"
                  title="Esborra"
                  aria-label="Esborra"
                  @click.stop="trashModal(a)"
                >
                  <b-icon icon="trash-can-outline" custom-size="default" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    </div>
    <modal-box-dedication
      ref="entryPanel"
      panel
      class="hours-panel"
      :class="usePanel ? 'is-' + panelPlace.side : ''"
      :is-active="isModalEditActive && usePanel"
      :dedication-object="dedicationObject"
      :projects="projects"
      :users="users"
      :counter="null"
      :saving="saving"
      @submit="modalSubmit"
      @cancel="panelCancel"
      @delete="modalDelete"
    />
    <calendar-event-panel
      :panel="usePanel"
      class="hours-panel"
      :class="usePanel ? 'is-' + panelPlace.side : ''"
      :is-active="!!selectedEvent"
      :pending="selectedEvent"
      :projects="projects"
      :saving="saving"
      @add="addEvent"
      @edit="editEvent"
      @cancel="selectedEvent = null"
    />
    </div>
  </div>
</template>

<script>
import ModalBox from "@/components/ModalBox.vue";
import service from "@/service/index";
import uniq from "lodash/uniq";
import map from "lodash/map";
import sumBy from "lodash/sumBy";
import sum from "lodash/sum";
import orderBy from "lodash/orderBy";
import moment from "moment";
import CardComponent from "@/components/CardComponent.vue";
import TimeCounter from "@/components/TimeCounter.vue";
import * as chartConfig from "@/components/Charts/chart.config";
import ModalBoxDedication from "@/components/ModalBoxDedication.vue";
import ModalBoxFestive from "@/components/ModalBoxFestive.vue";
import { dialogKindOf } from "@/domain/festiveKinds";
import { entityPath } from "@/router/paths";
import { TYPE_OPTIONS, loadTypeFilter, saveTypeFilter, isShown, entryType } from "@/domain/hoursTypeFilter";
import ModalBoxMoveProject from "@/components/ModalBoxMoveProject.vue";
import { mapState } from "pinia"
import { useMainStore } from "@/stores/main.js";
import { formatHours, formatNumber } from "@/helpers/format-number";
import { daysFromToday } from "@/helpers/catalan";
import { hoursAgenda } from "@/domain/hoursAgenda";
import { parseHours } from "@/domain/hoursInput";
import { festiveTaken, festiveRangeDates } from "@/domain/workdayLog.js";
import { dedicatedHoursFields } from "@/domain/hoursExport.js";
import { dropAction, copyActivityPayload, HOURS_CLOCK_EVENT, eventSlot, minutesToTime, timeToMinutes, panelSide } from "@/domain/hoursCalendar.js";
import { entryColor as entryColorOf, entryTint } from "@/domain/entryColors.js";
import { slotForEvent, saveEntry, carveDay } from "@/service/workdaySlots.js";
import { confirmDiscard } from "@/helpers/confirmDiscard.js";
import CalendarEventPanel from "@/components/CalendarEventPanel.vue";
import { hasCalendar, monthsOf, readShowEvents, writeShowEvents, eventKey, isTaken, toPending } from "@/domain/calendarEvents.js";
import { fetchEvents, addEventEntry } from "@/service/calendarEvents.js";

// wide enough for the entry panel next to the calendar (issues/492)
const wideScreen = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(min-width: 1100px)").matches
    : true;

window.setImmediate = window.setTimeout;
// import WeekCalendar from "./week-calendar.vue"

moment.locale("ca");


const NO_PROJECT = "Sense projecte";
export default {
  name: "DedicationInput",
  emits: ["calendar-changed"],
  components: {
    ModalBox,
    CardComponent,
    ModalBoxDedication,
    TimeCounter,
    ModalBoxFestive,
    ModalBoxMoveProject,
    CalendarEventPanel
  },
  props: {
    user: {
      type: Number,
      default: null
    },
    users: {
      type: Array
    },
    date1: {
      type: Date,
      default: null
    },
    date2: {
      type: Date,
      default: null
    },
    project: {
      type: Number,
      default: null
    },
    projects: {
      type: Array
    }
  },
  data() {
    return {
      // month drag and drop (issues/492)
      dragEntry: null,
      dropDate: null,
      repeatArmed: false,
      monthFestives: [],
      moving: false,
      lastCalendarPage: null,
      firstTime: true,
      isModalActive: false,
      isModalEditActive: false,
      // a save of the hours modal is running: further clicks send nothing (issues/098)
      saving: false,
      dedicationObject: null,
      festiveObject: null,
      festiveKind: "festive",
      isModalFestiveActive: false,
      savingFestive: false,
      isModalMoveToProject: false,
      trashObject: null,
      activities: [],
      activitiesJSON: [],
      exportFields: dedicatedHoursFields,
      isLoading: false,
      reloadPending: false,
      paginated: false,
      perPage: 10,
      checkedRows: [],
      distinctDays: [],
      distinctDaysObj: [],
      distinctTotals: [],
      distinctProjects: [],
      distinctProjectsObj: [],
      distinctUsers: [],
      distinctUsersObj: [],
      hoursTotal: 0,
      defaultChart: {
        chartData: null,
        extraOptions: chartConfig.chartOptionsMain
      },
      pieChart: {
        chartData: null,
        extraOptions: chartConfig.chartOptionsPie
      },
      usersChart: {
        chartData: null,
        extraOptions: chartConfig.chartOptionsPie
      },
      // the calendar: «Tot» renders a card per activity per day (~54.000 px a month, issues/070)
      viewType: "calendar",
      colorType: "project",
      // issues/478
      typeOptions: TYPE_OPTIONS,
      typeFilter: loadTypeFilter(),
      masks: {
        weekdays: "WWW"
      },
      attributes: [],
      counter: null,
      counterClicked: false,
      wide: wideScreen(),
      counterDisplayTime: "",
      counterDisplayTimeInHours: "",
      counterInterval: 0,
      updateCounterCount: 0,
      festiveTypes: [],
      // admins also enter the holidays for everyone (issues/140)
      isAdmin: false,
      zevents: {
        "2022-05-27": [{ title: "Rehearsal", url: "http://www.google.com" }]
      },
      icalEvents: [],
      isLoadingImport: false,
      icalVisible: false,
      isLoadingMove: false,
      shouldImportFromCalendar: false,
      // the calendar events in each day (issues/500)
      entity: null,
      showEvents: readShowEvents(),
      eventLogs: [],
      eventsSeq: 0,
      selectedEvent: null,
      // where the floating panel goes: { side: 'right' | 'left', style: { '--panel-top' } }
      panelPlace: { side: "right", style: {} }
    };
  },
  computed: {
    // Taules auxiliars › Calendari › Festius de totes (issues/499)
    commonFestivesPath() {
      return entityPath("festive");
    },
    // the day of what the panel shows (an entry or a calendar event)
    panelDate() {
      if (this.selectedEvent) return this.selectedEvent.date;
      return this.panelFocus ? this.panelFocus.date : null;
    },
    panelFocus() {
      if (!this.isModalEditActive || !this.usePanel) return null;
      const o = this.dedicationObject;
      const date = o && o.date ? moment(o.date).format("YYYY-MM-DD") : null;
      return { id: o && o.id ? o.id : null, date };
    },
    canShowEvents() {
      const person = this.user ? (this.users || []).find(u => u.id === this.user) : null;
      return hasCalendar(person, this.entity);
    },
    eventsOn() {
      return this.showEvents && this.canShowEvents;
    },
    // the entry opens in the side panel, not in a dialog
    usePanel() {
      return this.wide && !this.counterClicked;
    },
    // the list under the grid, on a phone
    agenda() {
      return hoursAgenda(this.attributes);
    },
    today() {
      return moment().format("YYYY-MM-DD");
    },
    // the days of «Taula» without their «Total» pseudo-row, each entry with the
    // colour it has in the calendar (per person or per project)
    tableDays() {
      const showProjects = !this.typeFilter || this.typeFilter.projects !== false;
      return this.distinctDaysObj.map(d => ({
        day: d.day,
        hours: d.hours,
        // «Projectes» off hides them (issues/478); the day keeps its hours
        entries: d.activities
          .filter(a => a.id !== "Total" && showProjects)
          .map(a => ({ ...a, color: this.entryColor(a) }))
      }));
    },
    // the calendar opens on the month of the date filter: switching back from
    // «Taula» remounted it on today's month and reset the filter (issues/239)
    calendarInitialPage() {
      const d = this.date1 ? moment(this.date1) : moment();
      return { month: d.month() + 1, year: d.year() };
    },
    // no person picked (not even «Totes», id 0): nobody's hours are loaded (issues/070)
    needsPerson() {
      return this.user === null || this.user === undefined;
    },
    trashObjectName() {
      if (this.trashObject) {
        return this.trashObject.name;
      }

      return null;
    },
    superTotal() {
      return this.activities && sumBy(this.activities, "hours")
        ? sumBy(this.activities, "hours").toFixed(2)
        : 0;
    },
    ...mapState(useMainStore, ["me", "userName"]),
    counterTime() {
      if (this.counter === null) {
        return 0;
      }
      const startTime = moment(this.counter.start, "YYYY-MM-DDTHH:mm:ss.000Z");
      const endTime = moment();
      // const d = moment(this.counter, 'YYYY-MM-DD HH:mm:ss')
      var duration = moment.duration(endTime.diff(startTime));
      var hours = parseInt(duration.asHours());
      var minutes = parseInt(duration.asMinutes()) % 60;
      var seconds = parseInt(duration.asSeconds()) % 3600;

      var hoursDiff = endTime.diff(startTime, "hours") - hours;
      var minutesDiff = endTime.diff(startTime, "minutes") - hours * 60;
      var secondsDiff =
        endTime.diff(startTime, "seconds") - hours * 60 * 60 - minutes * 60;

      return (
        hours +
        "h " +
        minutes +
        " m " +
        seconds +
        "s" +
        " -----" +
        `${hoursDiff}h ${minutesDiff}m  ${secondsDiff}s`
      );
    },
    activeProjects() {
      return this.projects.filter(
        p => p.project_state && p.project_state.can_assign_activities === true
      );
    }
  },
  watch: {
    // the day open in the panel: place it next to that day
    panelDate: {
      handler() {
        this.$nextTick(() => this.placePanel());
      }
    },
    user: function(newVal, oldVal) {
      this.getActivities();
    },
    date1: function(newVal, oldVal) {
      this.getActivities();
    },
    date2: function(newVal, oldVal) {
      this.getActivities();
    },
    project: function(newVal, oldVal) {
      this.getActivities();
    },
    projects: {
      handler (newVal, oldVal) {
        this.getActivities();
      },
      deep: 1
    }
  },
  beforeUnmount() {
    this.disarmRepeat();
    window.removeEventListener(HOURS_CLOCK_EVENT, this.getActivities);
    window.removeEventListener("resize", this.onWideChange);
  },
  async mounted() {
    window.addEventListener("resize", this.onWideChange);
    // a slot clocked out with a project adds hours (HoursClock, issues/492)
    window.addEventListener(HOURS_CLOCK_EVENT, this.getActivities);
    this.getActivities();
    // this.users = (await service({ requiresAuth: true, cached: true }).get('users')).data.filter(u => u.hidden !== true)
    this.festiveTypes = (
      await service({ requiresAuth: true, cached: true }).get(
        "festive-types?_limit=-1"
      )
    ).data;
    service({ requiresAuth: true, cached: true }).get("me").then(r => { this.entity = r.data; this.loadEvents(); }).catch(() => {});
    try {
      const me = (await service({ requiresAuth: true, cached: true }).get("users/me")).data;
      this.isAdmin = ((me && me.permissions) || []).some(p => p.permission === "admin");
    } catch (e) {
      this.isAdmin = false;
    }
  },
  methods: {
    // the floating panel at the row of its day, on the side that leaves the day
    // in sight (issues/492)
    placePanel() {
      const date = this.panelDate;
      const body = this.$refs.hoursBody;
      let top = 0;
      const cell = date && body ? body.querySelector(`.vc-day.id-${date}`) : null;
      if (cell) top = Math.max(0, cell.getBoundingClientRect().top - body.getBoundingClientRect().top);
      this.panelPlace = { side: panelSide(date), style: { "--panel-top": `${top}px` } };
    },
    formatHours,
    async getActivities() {
      if (this.isLoading) {
        // a change while loading (person, month…) was dropped, leaving the
        // previous load on screen: load again once this one ends
        this.reloadPending = true;
        return;
      }
      this.isLoading = true;
      const loaded = this.loadKey();
      try {
        await this.loadActivities();
      } finally {
        this.isLoading = false;
        if (this.reloadPending) {
          this.reloadPending = false;
          if (this.loadKey() !== loaded) this.getActivities();
        }
      }
    },
    loadKey() {
      return JSON.stringify([this.user, this.date1, this.date2, this.project, this.projects && this.projects.length]);
    },
    async loadActivities() {
      if (
        !this.date1 ||
        !this.date2 ||
        !this.projects ||
        !this.projects.length
      ) {
        return;
      }
      if (this.needsPerson) {
        this.activities = [];
        return;
      }
      const from = moment(this.date1).format("YYYY-MM-DD");
      const to = moment(this.date2).format("YYYY-MM-DD");
      const calendar = this.$refs.calendar;
      this.moving = true;
      if (calendar) {
        await calendar.move({
          month: parseInt(moment(this.date1).format("M")),
          year: parseInt(moment(this.date1).format("YYYY"))
        });
      }
      this.moving = false;

      let festivesQuery = `festives?_where[date_gte]=${from}&[date_lte]=${to}&_limit=-1`;

      const festives = (
        await service({ requiresAuth: true }).get(festivesQuery)
      ).data;
      const userFestives = (this.monthFestives = festives.filter(
        f =>
          f.users_permissions_user == null ||
          (f.users_permissions_user &&
            f.users_permissions_user.id === this.user)
      ));

      let query = `activities/calendar?_where[date_gte]=${from}&[date_lte]=${to}`;
      if (this.user) {
        query = `${query}&[users_permissions_user.id]=${this.user}`;
      }
      if (this.project) {
        query = `${query}&[project.id]=${this.project}`;
      }
      query = `${query}&_limit=-1`;
      await service({ requiresAuth: true })
        .get(query)
        .then(r => {
          // hours without a project count too, under «Sense projecte»: the
          // calendar and the totals left them out (issues/062)
          this.activities = r.data.map(a =>
            a.project && a.project.id ? a : { ...a, project: { id: null, name: NO_PROJECT } }
          );
          this.hoursTotal = sumBy(this.activities, "hours") || 0;
          this.distinctDays = uniq(map(this.activities, "date"));
          this.distinctDays.sort();
          this.distinctDaysObj = orderBy(
            this.distinctDays.map(d => {
              const activities = this.activities.filter(a => a.date === d);
              const hours = sumBy(activities, "hours");
              activities.unshift({
                id: "Total",
                project: { name: "Total" },
                hours: hours
              });
              return { day: d, activities: activities, hours: hours };
            }),
            ["day"],
            ["desc"]
          );
          this.distinctTotals = this.distinctDaysObj.map(d => {
            return { day: d.day, hours: d.hours };
          });
          this.distinctProjects = uniq(map(this.activities, "project.name"));
          this.distinctProjectsObj = this.distinctProjects.map(p => {
            const activities = this.activities.filter(
              a => a.project && a.project.name === p
            );
            const hours = sumBy(activities, "hours");
            return {
              name: p,
              hours: hours,
              pct:
                this.hoursTotal > 0
                  ? parseFloat(((hours / this.hoursTotal) * 100).toFixed(2))
                  : 0
            };
          });
          this.distinctUsers = uniq(
            map(this.activities, "users_permissions_user.username")
          );
          this.distinctUsersObj = this.distinctUsers.map(p => {
            const activities = this.activities.filter(
              a =>
                (p &&
                  a.users_permissions_user &&
                  a.users_permissions_user.username === p) ||
                (!p && !a.users_permissions_user)
            );
            const hours = sumBy(activities, "hours");
            return {
              name: p,
              hours: hours,
              pct:
                this.hoursTotal > 0
                  ? parseFloat(((hours / this.hoursTotal) * 100).toFixed(2))
                  : 0
            };
          });

          this.attributes = this.activities.map((a, i) => {
            return {
              key: i + 1,
              customData: {
                a: a,
                bg_project: this.entryColor(a),
                tint: this.entryTint(a),
                class: "tag zis-primary",
                project: a.project ? a.project.name : "",
                username: a.users_permissions_user ? a.users_permissions_user.username : "",
                hours: a.hours,
                type: "activity"
              },
              dates: a.date
            };
          });
          this.attributes.unshift({
            key: "today",
            // the accent, like the day number in Setmana and Dia (issues/492)
            highlight: { color: "green", fillMode: "solid", class: "is-today-mark" },
            dates: new Date()
          });
          const len = this.activities.length;
          userFestives.forEach((f, i) => {
            this.attributes.push({
              key: len + i + 1,
              customData: {
                a: f,
                bg_project: "#f03a5f",
                class: "tag zis-primary",
                project: f.festive_type ? f.festive_type.name : "Festiu",
                username: f.users_permissions_user
                  ? f.users_permissions_user.username
                  : "TOTES",
                hours: 0,
                type: "festive"
              },
              dates: f.date
            });
          });

          this.getCounters();

          if (this.eventsOn) {
            this.loadEvents();
          } else if (this.icalEvents.length && this.icalVisible) {
            this.showICalEvents();
          }

          this.firstTime = true;
          this.activitiesJSON = this.activities.map(a => {
            const project =
              a.project && a.project.id
                ? this.projects.find(p => p.id === a.project.id)
                : null;
            const client =
              project && project.clients && project.clients.length > 0
                ? project.clients[0].name
                : null;
            return {
              date: a.date,
              project: a.project ? a.project.name : "",
              username: a.users_permissions_user ? a.users_permissions_user.username : "",
              hours: a.hours,
              description: a.description,
              activity: a.activity_type ? a.activity_type.name : "",
              type: a.dedication_type ? a.dedication_type.name : "",
              client: client
            };
          });
        });
    },
    async getCounters() {
      if (this.counter === null) {
        const resp = await service({ requiresAuth: true }).get(
          `time-counters?_where[users_permissions_user.username]=${this.userName}`
        );
        const counters = resp.data;
        if (resp.data && resp.data.length) {
          this.counter = resp.data[0];
          this.showModalCounter();
        }
      }
    },
    trashModal(trashObject) {
      this.trashObject = trashObject;
      this.isModalActive = true;
    },
    async trashConfirm() {
      this.isModalActive = false;

      await service({ requiresAuth: true }).delete(
        `activities/${this.trashObject.id}`
      );

      this.getActivities();

      this.$buefy.snackbar.open({
        message: "Esborrat",
        queue: false
      });
    },
    trashCancel() {
      this.isModalActive = false;
    },
    fillChartData() {
      this.defaultChart.chartData = null;
      const chartData = {};
      const labels = [];
      this.distinctDays.forEach((d, i) => {
        labels.push(d);
        const datasets = [];
        this.distinctProjects.forEach((p, j) => {
          datasets.push({
            label: p,
            backgroundColor: this.getChartColor(j),
            data: this.distinctDays.map(dd => {
              return sumBy(
                this.activities.filter(
                  a => a.project && a.project.name === p && a.date === dd
                ),
                "hours"
              );
            })
          });
        });
        chartData.labels = labels;
        chartData.datasets = datasets;
      });
      this.defaultChart.chartData = chartData;

      // this.pieChart.chartData = {
      //   datasets: [
      //     {
      //       data: this.distinctProjectsObj.map(d => { return d.hours }),
      //       backgroundColor: this.someChartColors(this.distinctProjects.length)
      //     }
      //   ],
      //   labels: this.distinctProjects
      // }

      // this.usersChart.chartData = {
      //   datasets: [
      //     {
      //       data: this.distinctUsersObj.map(d => { return d.hours }),
      //       backgroundColor: this.someChartColors(this.distinctUsers.length)
      //     }
      //   ],
      //   labels: this.distinctUsers
      // }
    },
    someChartColors(n) {
      const data = [];
      for (let i = 0; i <= n; i++) {
        data.push(chartConfig.chartDataColors[i]);
      }
      return data;
    },
    getChartColor(n) {
      return chartConfig.chartDataColors[n];
    },
    async showModal(activity) {
      this.selectedEvent = null;
      // the side panel already shows hours: a click on the same entry closes
      // it, on another one replaces it; changes not saved are asked about
      // first (issues/492)
      if (this.usePanel && this.isModalEditActive) {
        const open = this.dedicationObject;
        const same = !!(activity && activity.id && open && open.id === activity.id);
        if (!(await this.leavePanel())) return;
        if (same) {
          this.modalCancel();
          return;
        }
      }

      this.counterClicked = false;
      if (activity) {
        activity.counter = null;
        // its slot in the workday register, if it has one: Entrada / Sortida
        // in the form, the same as Setmana and Dia (issues/492)
        this.dedicationObject = Number.isInteger(activity.id)
          ? { ...activity, ...(await this.slotOf(activity.id)) }
          : activity;
      } else {
        this.dedicationObject = null;
      }
      this.isModalEditActive = true;
    },
    async slotOf(activityId) {
      try {
        const logs = (await service({ requiresAuth: true }).get(
          `workday-logs?_where[activity.id]=${activityId}&_limit=-1`
        )).data || [];
        // only the slot of these hours: never another one of the list
        const log = logs.find(l => l.activity && l.activity.id === activityId);
        if (!log) return {};
        return {
          slotId: log.id,
          hour_in: log.hour_in ? log.hour_in.slice(0, 5) : "",
          hour_out: log.hour_out ? log.hour_out.slice(0, 5) : ""
        };
      } catch (err) {
        console.error("workday-logs error", err);
        return {};
      }
    },
    // One «Absència» dialog for every day a person enters for herself: absences
    // and her own holidays (festiu local), new or entered before. A holiday for
    // everyone opens read-only: it is changed in Taules auxiliars (issues/499).
    showModalFestive(festive) {
      this.festiveObject = festive;
      this.festiveKind = dialogKindOf(festive, this.festiveTypes);
      this.isModalFestiveActive = true;
    },
    showModalMoveToProject() {
      this.isModalMoveToProject = true;
    },
    showModalICal(event, chosen) {
      let firstWord = "";
      if (
        event.customData.a.summary &&
        event.customData.a.summary.toString().includes(" ")
      ) {
        firstWord = event.customData.a.summary.split(" ")[0];
      } else if (event.customData.a.summary) {
        firstWord = event.customData.a.summary;
      }
      const project = chosen !== undefined
        ? chosen
        : this.project
        ? this.projects.find(p => p.id === this.project)
        : firstWord &&
          this.projects.filter(p => p.name === firstWord).length === 1
        ? this.projects.find(p => p.name === firstWord)
        : null;

      const activity = {
        date: event.customData.a.start,
        hours: event.customData.hours,
        description: event.customData.a.summary,
        project: project,
        uid_ical: eventKey(event.customData.a),
        uid_word: firstWord
      };
      // the event's times: saved, they make its slot in the workday register
      // (issues/492); whole-day events and older ones come without
      const slot = eventSlot(event.customData.a);
      if (slot) {
        activity.date = slot.date;
        activity.hour_in = minutesToTime(slot.start).slice(0, 5);
        activity.hour_out = minutesToTime(slot.end).slice(0, 5);
      }


      this.counterClicked = false;
      if (activity) {
        activity.counter = null;
        this.dedicationObject = activity;
      } else {
        this.dedicationObject = null;
      }
      this.isModalEditActive = true;
    },
    async showModalCounter() {
      if (this.counter === null) {
        const userId = this.users.find(u => u.username === this.userName);
        const counterResp = await service({ requiresAuth: true }).post(
          `time-counters`,
          {
            start: moment().format("YYYY-MM-DD HH:mm:ss"),
            users_permissions_user: userId
          }
        );
        if (counterResp.data && counterResp.data.id) {
          this.counter = counterResp.data;
        }
      }
      this.counterClicked = true;
      // this.showModal(null)
      this.dedicationObject = null;
      this.isModalEditActive = true;
    },
    // hours entered from a calendar event: their slot in the workday register,
    // at the event's time (issues/492); the hours stay saved if it fails
    async slotForEvent(saved, event, user, hours = null) {
      const activityId = saved && saved.data && saved.data.id;
      try {
        await slotForEvent(service({ requiresAuth: true }), { activityId, event, hours, user });
      } catch (err) {
        console.error("workday-logs error", err);
        this.$buefy.snackbar.open({
          message: "Les hores s'han desat, però no s'ha pogut crear el tram del registre de jornada",
          type: "is-warning",
          queue: false
        });
      }
    },
    async modalSubmit(activity) {
      if (this.saving) {
        return;
      }
      this.saving = true;
      try {
        await this.saveActivity(activity);
      } finally {
        this.saving = false;
      }
    },
    async saveActivity(activity) {
      // «1:30» is 1,5 h; what isn't a number is refused here and the modal
      // stays open with what was typed (issues/245)
      const hours = parseHours(activity.hours);
      if (Number.isNaN(hours)) {
        this.$buefy.snackbar.open({
          message: "Les hores han de ser un número, com 1,5 o 1:30",
          type: "is-danger",
          queue: false
        });
        return;
      }
      if (activity.counter) {
        await service({ requiresAuth: true }).delete(
          `time-counters/${activity.counter.id}`
        );
        this.counter = null;
        // deleted: a retry after a failed save must not delete it again
        activity.counter = null;
      }
      this.counterClicked = false;
      const activity2 = { ...activity };
      activity2.date = moment(activity.date).format("YYYY-MM-DD");
      activity2.hours = hours;

      const start = timeToMinutes(activity.hour_in || null);
      const end = timeToMinutes(activity.hour_out || null);
      if (start !== null && end !== null && end <= start) {
        this.$buefy.snackbar.open({
          message: "La sortida ha de ser després de l'entrada",
          type: "is-danger",
          queue: false
        });
        return;
      }

      try {
        if (start !== null || activity.slotId) {
          // with an entry, or a slot it had: the same as Setmana and Dia (issues/492)
          const api = service({ requiresAuth: true });
          const user = activity2.users_permissions_user;
          const r = await saveEntry(api, {
            activityId: activity.id > 0 ? activity.id : null,
            slotId: activity.slotId || null,
            date: activity2.date,
            start,
            end,
            hours,
            user,
            project: activity2.project || null,
            description: activity2.description || "",
            dedication_type: activity2.dedication_type,
            activity_type: activity2.activity_type,
            task: activity2.task,
            uid_ical: activity2.uid_ical || undefined
          });
          if (r.id && activity2.project && r.end !== null) {
            await carveDay(api, { date: activity2.date, start, end: r.end, user, except: r.id });
          }
          window.dispatchEvent(new CustomEvent(HOURS_CLOCK_EVENT, { detail: { source: this } }));
        } else if (activity.id) {
          await service({ requiresAuth: true }).put(
            `activities/${activity.id}`,
            activity2
          );
        } else {
          await service({ requiresAuth: true }).post("activities", activity2);
        }
      } catch (err) {
        console.error("activities error", err);
        // the reason, and the modal stays open with what was typed (issues/245)
        const data = err && err.response && err.response.data;
        const reason = data && data.error && data.error.message;
        this.$buefy.snackbar.open({
          message: reason ? `No s'han pogut desar les hores: ${reason}` : "No s'han pogut desar les hores",
          type: "is-danger",
          queue: false
        });
        return;
      }
      this.isModalEditActive = false;

      await this.getActivities();
      if (this.icalVisible) {
        await this.importFromCalendar(this.shouldImportFromCalendar);
      }

      this.$buefy.snackbar.open({
        message: "Guardat",
        queue: false
      });
    },
    async modalDelete(activity) {
      if (activity.id) {
        await service({ requiresAuth: true }).delete(
          `activities/${activity.id}`
        );
        // its slot goes with it, as «Esborra» in Setmana and Dia (issues/492)
        if (activity.slotId) {
          await service({ requiresAuth: true }).delete(`workday-logs/${activity.slotId}`);
        }
        this.isModalEditActive = false;
        this.getActivities();
        this.$buefy.snackbar.open({
          message: "Esborrat",
          queue: false
        });
      } else if (activity.counter && activity.counter.id) {
        if (this.saving) {
          return;
        }
        this.saving = true;
        this.counterClicked = false;
        try {
          await service({ requiresAuth: true }).delete(
            `time-counters/${activity.counter.id}`
          );
        } finally {
          this.saving = false;
        }
        this.isModalEditActive = false;
        this.$buefy.snackbar.open({
          message: "Esborrat",
          queue: false
        });
        this.counter = null;
      }
    },
    async closePanels() {
      if (this.selectedEvent) this.selectedEvent = null;
      if (!this.usePanel || !this.isModalEditActive) return;
      if (!(await this.leavePanel())) return;
      this.modalCancel();
    },
    modalCancel() {
      this.counterClicked = false;
      this.isModalEditActive = false;
    },
    // true when the panel can be left: no changes, or they are dropped
    async leavePanel() {
      const panel = this.$refs.entryPanel;
      if (!panel || !panel.isDirty || !panel.isDirty()) return true;
      return confirmDiscard(this.$buefy);
    },
    // the panel closes itself when the dialog takes over (an old counter): only
    // its own close button or Cancel·la closes the entry
    panelCancel() {
      if (this.usePanel) this.modalCancel();
    },
    // the entry (or the day) open in the side panel: the rest of the month is
    // dimmed, as the dialog did (issues/492)
    isOpenEntry(attr) {
      const a = attr && attr.customData && attr.customData.a;
      return !!(this.isModalEditActive && this.usePanel && a && a.id && this.dedicationObject && this.dedicationObject.id === a.id);
    },
    onWideChange() {
      this.wide = wideScreen();
    },
    pageChange(page) {
      // v-calendar 3 re-emits update:pages when it refreshes the same month;
      // v2's update:from-page only fired when the month actually changed
      const key = page && `${page.year}-${page.month}`;
      if (!key || key === this.lastCalendarPage) {
        return;
      }
      this.lastCalendarPage = key;
      // the filter's own month (the calendar mounting on it): nothing to
      // change, and a year-long filter must not shrink to it (issues/239)
      const first = this.date1 ? moment(this.date1) : null;
      if (first && page.year === first.year() && page.month === first.month() + 1) {
        return;
      }
      if (!this.moving) {
        this.$emit("calendar-changed", { year: page.year, month: page.month });
      }
    },
    // issues/478
    shown(attr) {
      return isShown(attr, this.typeFilter, this.festiveTypes);
    },
    toggleType(key) {
      this.typeFilter = { ...this.typeFilter, [key]: !this.typeFilter[key] };
      saveTypeFilter(this.typeFilter);
    },
    festiveLabel(attr) {
      return entryType(attr, this.festiveTypes) === "absence" ? "Absència" : "Festiu";
    },
    colorTypeChanged(colorType) {
      if (this.colorType !== colorType) {
        this.colorType = colorType;
        this.getActivities();
      }
    },
    // the grid is too narrow on a phone to show the entries: dayTapped handles it
    isPhone() {
      return typeof window !== "undefined" && !!window.matchMedia &&
        window.matchMedia("(max-width: 768px)").matches;
    },
    // on a phone, a day with entries scrolls to them in the list; an empty day adds hours
    // a click on a day's empty spot closes what the panel shows (issues/492)
    calendarClicked(event) {
      if (this.isPhone()) return;
      const target = event && event.target;
      if (!target || !target.closest || !target.closest(".vc-day")) return;
      if (target.closest(".tag, .day-label, button, a, input")) return;
      this.closePanels();
    },
    dayTapped(day) {
      if (!this.isPhone()) return;
      const date = moment(day.date).format("YYYY-MM-DD");
      const el = document.getElementById("agenda-" + date);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      else this.showModal({ date });
    },
    agendaDayTitle(date) {
      return moment(date, "YYYY-MM-DD").format("dddd D MMMM");
    },
    // ---- the calendar events (issues/500) ----
    // the events of the months shown and the slots already linked to one
    async loadEvents(fresh = false) {
      if (!this.eventsOn || !this.date1 || !this.date2) return;
      const seq = ++this.eventsSeq;
      const { from, to } = monthsOf([moment(this.date1).format("YYYY-MM-DD"), moment(this.date2).format("YYYY-MM-DD")]);
      const api = service({ requiresAuth: true });
      try {
        const [events, logs] = await Promise.all([
          fetchEvents(api, { user: this.user, from, to, fresh }),
          api.get(`workday-logs?_where[date_gte]=${from}&[date_lte]=${to}&[users_permissions_user.id]=${this.user}&_limit=-1`)
        ]);
        if (seq !== this.eventsSeq) return;
        this.eventLogs = (logs.data || []).filter(l => l.uid_ical);
        this.icalEvents = events;
        this.icalVisible = true;
        this.showICalEvents();
      } catch (error) {
        if (seq === this.eventsSeq) {
          this.$buefy.toast.open({ message: "No s'ha pogut llegir el calendari", type: "is-danger", queue: false });
        }
      }
    },
    toggleEvents(on) {
      this.showEvents = !!on;
      writeShowEvents(this.showEvents);
      if (this.showEvents) {
        this.loadEvents();
      } else {
        this.selectedEvent = null;
        this.icalVisible = false;
        this.attributes = this.attributes.filter(a => !(a.customData && a.customData.type === "ical"));
      }
    },
    // a click on an event: it opens in the panel (or a dialog), the one open closes it
    async pickEvent(attr) {
      const pending = toPending(attr.customData.a);
      if (!pending) return;
      const same = !!(this.selectedEvent && this.selectedEvent.key === pending.key);
      if (this.isModalEditActive) {
        if (this.usePanel && !(await this.leavePanel())) return;
        this.modalCancel();
      }
      this.selectedEvent = same ? null : { ...pending, attr };
    },
    // «Afegeix registre»: its hours now
    async addEvent(project) {
      const e = this.selectedEvent;
      if (!e || this.saving) return;
      this.saving = true;
      try {
        await addEventEntry(service({ requiresAuth: true }), { event: e.event, project, user: this.user });
        this.selectedEvent = null;
        await this.getActivities();
        window.dispatchEvent(new CustomEvent(HOURS_CLOCK_EVENT, { detail: { source: this } }));
        this.$buefy.snackbar.open({ message: "Registre afegit", queue: false });
      } catch (error) {
        const data = error && error.response && error.response.data;
        const reason = (data && data.error && data.error.message) || (error && error.message);
        this.$buefy.toast.open({ message: reason ? `No s'ha pogut afegir: ${reason}` : "No s'ha pogut afegir", type: "is-danger", queue: false });
      } finally {
        this.saving = false;
      }
    },
    // «Edita i afegeix»: the hours form, filled in from the event
    editEvent(project) {
      const e = this.selectedEvent;
      if (!e) return;
      this.selectedEvent = null;
      this.showModalICal(e.attr, project || null);
    },
    openAgendaEntry(entry) {
      if (entry.type === "festive") this.showModalFestive(entry.attr.customData.a);
      else if (entry.type === "ical") this.pickEvent(entry.attr);
      else this.showModal(entry.attr.customData.a);
    },
    // ---- month drag and drop (issues/492) ----
    isoDay(day) {
      return moment(day.date).format("YYYY-MM-DD");
    },
    isDraggableEntry(attr) {
      return !!(attr && attr.customData && attr.customData.type === "activity" && attr.customData.a && attr.customData.a.id);
    },
    // the pointer down on ⇥: the drag that starts from it repeats. Let go
    // without dragging (a click), it is forgotten: the next drag moves
    armRepeat() {
      this.repeatArmed = true;
      window.addEventListener("pointerup", this.disarmRepeat);
      window.addEventListener("pointercancel", this.disarmRepeat);
    },
    disarmRepeat() {
      this.repeatArmed = false;
      window.removeEventListener("pointerup", this.disarmRepeat);
      window.removeEventListener("pointercancel", this.disarmRepeat);
    },
    dragStartEntry(event, attr) {
      const mode = this.repeatArmed ? "repeat" : "move";
      this.repeatArmed = false;
      if (!this.isDraggableEntry(attr)) return;
      this.dragEntry = { activity: attr.customData.a, mode };
      event.dataTransfer.effectAllowed = "copyMove";
      // Firefox drags nothing without data
      event.dataTransfer.setData("text/plain", String(attr.customData.a.id));
    },
    dragOverDay(event, day) {
      if (!this.dragEntry) return;
      event.preventDefault();
      const copy = this.dragEntry.mode === "repeat" || event.altKey || event.ctrlKey || event.metaKey;
      event.dataTransfer.dropEffect = copy ? "copy" : "move";
      this.dropDate = this.isoDay(day);
    },
    dragLeaveDay(day) {
      if (this.dropDate === this.isoDay(day)) this.dropDate = null;
    },
    dragEnd() {
      this.repeatArmed = false;
      this.dragEntry = null;
      this.dropDate = null;
    },
    async dropOnDay(event, day) {
      const drag = this.dragEntry;
      this.dragEnd();
      if (!drag) return;
      const a = drag.activity;
      const action = dropAction({
        mode: drag.mode,
        copy: event.altKey || event.ctrlKey || event.metaKey,
        from: a.date,
        to: this.isoDay(day),
        festives: this.monthFestives
      });
      if (!action) {
        if (drag.mode === "repeat") {
          this.$buefy.snackbar.open({ message: "Per repetir-ho, arrossega-ho fins a un dia laborable posterior", queue: false });
        }
        return;
      }
      const api = service({ requiresAuth: true });
      let failed = false;
      try {
        if (action.type === "move") {
          // with the person, the lifecycle recomputes the cost of the new day;
          // a slot of the workday register linked to it moves too
          const user = a.users_permissions_user && (a.users_permissions_user.id || a.users_permissions_user);
          await api.put(`activities/${a.id}`, user ? { date: action.date, users_permissions_user: user } : { date: action.date });
          // the time it takes on the new day isn't free time any more (or
          // «Fitxat» would count it twice), as when it is moved on Setmana
          const slot = user ? await this.slotOf(a.id) : {};
          const start = timeToMinutes(slot.hour_in);
          const end = timeToMinutes(slot.hour_out);
          if (slot.slotId && start !== null && end !== null && end > start) {
            await carveDay(api, { date: action.date, start, end, user, except: slot.slotId });
            window.dispatchEvent(new CustomEvent(HOURS_CLOCK_EVENT, { detail: { source: this } }));
          }
        } else {
          for (const date of action.dates) {
            await api.post("activities", copyActivityPayload(a, date));
          }
        }
      } catch (err) {
        failed = true;
        const data = err && err.response && err.response.data;
        const reason = data && data.error && data.error.message;
        this.$buefy.snackbar.open({
          message: reason ? `No s'han pogut desar les hores: ${reason}` : "No s'han pogut desar les hores",
          type: "is-danger",
          queue: false
        });
      }
      // what did get saved (a repeat can stop half way)
      await this.getActivities();
      // the error stays on screen: «Hores mogudes» came right after it and hid it
      if (failed) return;
      this.$buefy.snackbar.open({
        message: action.type === "move"
          ? "Hores mogudes"
          : action.dates.length === 1 ? "Hores copiades" : `Hores repetides en ${action.dates.length} dies`,
        queue: false
      });
    },
    dayClicked(day) {
      if (this.isPhone()) return;
      this.showModal({ date: moment(day.date).format("YYYY-MM-DD") });
    },
    daySum(attributes) {
      if (!attributes || (attributes && attributes.length === 0)) {
        return false;
      }
      // Catalan decimals, «7,50 h» (issues/104)
      return formatNumber(sumBy(
        attributes.map(a => {
          return {
            hours:
              a.customData && a.customData.pending === undefined
                ? a.customData.hours
                : 0
          };
        }),
        "hours"
      ), 2, 2);
    },
    daySumPending(attributes) {
      if (!attributes || (attributes && attributes.length === 0)) {
        return false;
      }
      const pendingAttributes = attributes.filter(
        a => a.customData && a.customData.pending === true
      );
      if (pendingAttributes.length === 0) {
        return false;
      }
      // Catalan decimals, «7,50 h» (issues/104)
      return formatNumber(sumBy(
        pendingAttributes.map(a => {
          return { hours: a.customData ? a.customData.hours : 0 };
        }),
        "hours"
      ), 2, 2);
    },
    weekSum(weekNumber) {
      const weekActivities = this.attributes
        .filter(
          a =>
            moment(a.dates, "YYYY-MM-DD").isoWeek() == weekNumber &&
            a.customData &&
            a.customData.hours
        )
        .map(a => {
          return { ...a, weekNumber: moment(a.dates, "YYYY-MM-DD").isoWeek() };
        });
      const weeksum = sumBy(weekActivities, a => a.customData.hours);
      return formatNumber(weeksum, 2, 2);
    },
    async counterContinue(info) {
      if (info) {
        await service({
          requiresAuth: true
        }).put(`time-counters/${this.counter.id}`, {
          project: info.project,
          description: info.description,
          activity_type: info.activity_type || null,
          dedication_type: info.dedication_type || null,
          task: info.task || null
        });
        this.counter.project = this.projects.find(p => p.id === info.project);
        this.counter.description = info.description;
        // kept for the next opening of the dialog (issues/051)
        this.counter.activity_type = info.activity_type || null;
        this.counter.dedication_type = info.dedication_type || null;
        this.counter.task = info.task || null;
      }
      this.counterClicked = false;
      this.isModalEditActive = false;
    },
    updateCounter() {
      this.updateCounterCount++;
      const button = document.getElementById("time-counter-button");
      if (button && this.updateCounterCount % 2 == 0) {
        button.classList.toggle("is-danger");
      }
      if (this.updateCounterCount == 10) {
        this.updateCounterCount = 0;
      }
    },
    async modalFestiveSubmit(festive) {
      // a second Enter while saving sends nothing (issues/246)
      if (this.savingFestive) {
        return;
      }
      this.savingFestive = true;
      try {
        await this.saveFestive(festive);
      } finally {
        this.savingFestive = false;
      }
    },
    async saveFestive(festive) {
      const festive2 = { ...festive };
      festive2.date = moment(festive.date).format("YYYY-MM-DD");

      // the working days to save; a day that already has a festive of the
      // same person (or for everyone) is not saved twice (issues/246)
      const dates = festive.id
        ? [festive2.date]
        : festiveRangeDates(festive.date, festive.endDate);
      let free = dates;
      if (dates.length) {
        try {
          const existing = (
            await service({ requiresAuth: true }).get(
              `festives?_where[date_gte]=${dates[0]}&[date_lte]=${dates[dates.length - 1]}&_limit=-1`
            )
          ).data;
          free = dates.filter(d => !festiveTaken(d, festive.users_permissions_user, existing, festive.id || null));
        } catch (err) {
          free = dates;
        }
      }
      if (dates.length && !free.length) {
        // the modal stays open to pick another day
        this.$buefy.snackbar.open({
          message: dates.length === 1
            ? "Aquest dia ja hi ha un festiu d'aquesta persona"
            : "Aquests dies ja hi ha festius d'aquesta persona",
          type: "is-danger",
          queue: false
        });
        return;
      }
      this.isModalFestiveActive = false;

      try {
        if (festive.id) {
          await service({ requiresAuth: true }).put(
            `festives/${festive.id}`,
            festive2
          );
        } else {
          for (const date of free) {
            festive2.date = date;
            await service({ requiresAuth: true }).post("festives", festive2);
          }
        }
      } catch (err) {
        console.error("activities error", err);
        const data = err && err.response && err.response.data;
        this.$buefy.snackbar.open({
          message: (data && data.error && data.error.message) || "Error",
          queue: false
        });
        this.getActivities();
        return;
      }

      this.getActivities();

      const skipped = dates.length - free.length;
      this.$buefy.snackbar.open({
        message: skipped
          ? `Guardat. ${skipped === 1 ? "1 dia ja tenia" : skipped + " dies ja tenien"} festiu i no s'ha repetit`
          : "Guardat",
        queue: false
      });
    },
    async modalFestiveCancel() {
      this.isModalFestiveActive = false;
    },
    async modalFestiveDelete(festive) {
      if (festive.id) {
        await service({ requiresAuth: true }).delete(`festives/${festive.id}`);
        this.isModalFestiveActive = false;
        this.getActivities();
        this.$buefy.snackbar.open({
          message: "Esborrat",
          queue: false
        });
      }
    },
    async modalMoveToProjectSubmit(data) {
      this.isModalMoveToProject = false;
      this.isLoadingMove = true;
      const movedata = {
        user: this.user,
        from: this.project,
        to: data.project,
        start: moment(this.date1).format("YYYY-MM-DD"),
        end: moment(this.date2).format("YYYY-MM-DD")
      };
      const moveResponse = (
        await service({ requiresAuth: true }).post(`activities/move`, movedata)
      ).data;

      this.isLoadingMove = false;
      this.$buefy.snackbar.open({
        message: "Actualitzat!",
        queue: false
      });
      this.getActivities();
    },
    removeAccents(name) {
      return name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    },
    async modalMoveToProjectCancel() {
      this.isModalMoveToProject = false;
    },
    async importFromCalendar(shouldImportFromCalendar) {
      this.shouldImportFromCalendar = shouldImportFromCalendar;
      if (this.user) {
        const user = this.users.find(u => u.id === this.user);
        if (!user.ical || !user.ical.startsWith("http")) {
          this.$buefy.toast.open({
            message: `La usuària no te un calendari de tipus iCal definit. Contacta amb l'administradora per fer servir aquesta funcionalitat`,
            type: "is-danger"
          });
          return;
        } else if (this.icalEvents.length) {
          this.icalVisible = true;
          this.showICalEvents();
        } else {
          this.isLoadingImport = true;
          this.icalVisible = true;
          const icalEvents = (
            await service({ requiresAuth: true }).get(
              `activities/import-calendar/${this.user}?from=${moment(
                this.date1
              ).format("YYYY-MM-DD")}&to=${moment(this.date2)
                .add(1, "days")
                .format("YYYY-MM-DD")}`
            )
          ).data;
          if (icalEvents.ical && icalEvents.ical.length) {
            this.icalEvents = icalEvents.ical;
            this.showICalEvents();

            // this.$buefy.snackbar.open({
            //   message:
            //     "Atenció. Has d'assignar projectes a les hores del calendari",
            //   queue: false,
            // });

            // this.$buefy.toast.open({
            //   message: `Atenció. Has d'assignar projectes a les hores del calendari`,
            //   type: "is-danger",
            // });
          }

          this.isLoadingImport = false;
        }
      }
    },
    showICalEvents() {
      if (!this.user) {
        return;
      }
      const user = this.users.find(u => u.id === this.user);
      // shown again: the ones already in the month go first
      this.attributes = this.attributes.filter(a => !(a.customData && a.customData.type === "ical"));
      // hours of an event: an activity or, added without a project, a slot (issues/500)
      const linked = [
        ...(this.activities || []).map(a => ({ uid_ical: a.uid_ical, date: a.date })),
        ...this.eventLogs.map(l => ({ uid_ical: l.uid_ical, date: l.date }))
      ];
      this.icalEvents.forEach(event => {
        if (
          moment(event.start).isSameOrAfter(moment(this.date1)) &&
          moment(event.end).isSameOrBefore(moment(this.date2).endOf("day"))
        ) {
          // filter already used events
          const pending = toPending(event);
          if (pending && !isTaken(event, pending.date, linked)) {
            // add to calendar
            this.attributes.push({
              key: "ical-" + pending.key,
              customData: {
                bg_project: "#17191E",
                class: "tag tag-event",
                project: event.summary,
                username: user.username,
                hours:
                  moment(event.end).diff(moment(event.start), "minutes") / 60,
                type: "ical",
                a: event,
                pending: true
              },
              dates: pending.date
            });
          }
        }
      });
      var eventsAdded = this.attributes.filter(
        a =>
          a.customData && a.customData.type === "ical" && a.customData.project
      );
      let countFound = 0;
      let countNotFound = 0;
      for (const event of eventsAdded) {
        const projectName =
          event.customData.project.indexOf(" ") >= 0
            ? event.customData.project.split(" ")[0]
            : event.customData.project;

        if (projectName.startsWith("[") && projectName.includes("]")) {
          const indexOfEnd = projectName.indexOf("]");
          const projectName2 = projectName.substring(1, indexOfEnd);

          if (
            this.activeProjects.find(
              p =>
                this.removeAccents(p.name) === this.removeAccents(projectName2)
            )
          ) {
            countFound++;
          } else {
            const projectParts = projectName2.split("-");

            if (projectParts.length === 0) {
              countNotFound++;
            } else if (projectParts.length >= 1) {
              for (const part of projectParts) {
                const found = this.activeProjects.filter(
                  p => this.removeAccents(p.name) === this.removeAccents(part)
                );
                if (found.length === 1) {
                  countFound++;
                } else {
                  const found = this.activeProjects.filter(
                    p =>
                      this.removeAccents(p.name).includes(
                        this.removeAccents(part) + "-"
                      ) ||
                      this.removeAccents(p.name).includes(
                        "-" + this.removeAccents(part)
                      )
                  );
                  if (found.length === 1) {
                    countFound++;
                  } else {
                    countNotFound++;
                  }
                }
              }
            }
          }
        } else {
          const project = this.activeProjects.find(
            p => this.removeAccents(p.name) === this.removeAccents(projectName)
          );
          if (project) {
            countFound++;
          } else {
            if (projectName.includes("-")) {
              const indexOfDash = projectName.indexOf("-");
              const projectName2 = projectName.substring(indexOfDash + 1) || "";
              const projects2 = this.activeProjects.filter(
                p =>
                  (this.removeAccents(p.name).startsWith(
                    this.removeAccents(projectName2)
                  ) &&
                    projectName2 !== "") ||
                  (this.removeAccents(p.name).includes(
                    this.removeAccents(projectName2)
                  ) &&
                    projectName2 !== "") ||
                  (this.removeAccents(p.name).startsWith(
                    this.removeAccents(projectName)
                  ) &&
                    projectName2 === "")
              );
              if (projects2.length === 1) {
                countFound++;
              } else {
                countNotFound++;
              }
            } else {
              countNotFound++;
            }
          }
        }
      }

      if (this.shouldImportFromCalendar && countFound > 0) {
        this.shouldImportFromCalendar = false;
        this.$buefy.dialog.confirm({
          message: `S'han trobat ${countFound} esdeveniments que crearan hores automáticament i ${countNotFound} que no coincideixen amb cap projecte. Vols continuar amb la creació automàtica de les hores?`,
          onConfirm: async () => {
            this.createICalEvents();
          },
          onCancel: () => {
            return false;
          }
        });
      }

    },

    async createICalEvents() {
      this.isLoadingImport = true;
      var eventsAdded = this.attributes.filter(
        a =>
          a.customData && a.customData.type === "ical" && a.customData.project
      );

      var created = 0;
      for await (const event of eventsAdded) {
        // for (let i = 0; i < eventsAdded.length; i ++) {
        // const event = eventsAdded[i]
        const projectName =
          event.customData.project.indexOf(" ") >= 0
            ? event.customData.project.split(" ")[0] /*  */
            : event.customData.project;

        if (projectName.startsWith("[") && projectName.includes("]")) {
          const indexOfEnd = projectName.indexOf("]");
          const projectName2 = projectName.substring(1, indexOfEnd);

          let project = null;

          if (
            this.activeProjects.find(
              p =>
                this.removeAccents(p.name) === this.removeAccents(projectName2)
            )
          ) {
            project = this.activeProjects.find(
              p =>
                this.removeAccents(p.name) === this.removeAccents(projectName2)
            );
          } else {
            const projectParts = projectName2.split("-");

            if (projectParts.length === 0) {
            } else if (projectParts.length >= 1) {
              for (const part of projectParts) {
                const found = this.activeProjects.filter(
                  p => this.removeAccents(p.name) === this.removeAccents(part)
                );
                if (found.length === 1) {
                  project = found[0];
                } else {
                  const found = this.activeProjects.filter(
                    p =>
                      this.removeAccents(p.name).includes(
                        this.removeAccents(part) + "-"
                      ) ||
                      this.removeAccents(p.name).includes(
                        "-" + this.removeAccents(part)
                      )
                  );
                  if (found.length === 1) {
                    project = found[0];
                  } else {
                  }
                }
              }
            }
          }

          if (project) {
            const dedication_type = event.customData.project
              .toString()
              .toLowerCase()
              .includes("[h1]")
              ? 1
              : event.customData.project
                  .toString()
                  .toLowerCase()
                  .includes("[h2]")
              ? 2
              : event.customData.project
                  .toString()
                  .toLowerCase()
                  .includes("[h3]")
              ? 3
              : event.customData.project
                  .toString()
                  .toLowerCase()
                  .includes("[h4]")
              ? 4
              : project.default_dedication_type &&
                project.default_dedication_type.id
              ? project.default_dedication_type.id
              : project.default_dedication_type;

            const eventData = event.customData.a;
            const activity = {
              activity_type: null,
              date: eventData.start.substring(0, 10),
              dedication_type: dedication_type,
              hours:
                moment(eventData.end).diff(moment(eventData.start), "minutes") /
                60,
              project: project.id,
              users_permissions_user: this.user,
              uid_ical: eventData.uid
            };
            const saved = await service({ requiresAuth: true }).post("activities", activity);
            await this.slotForEvent(saved, eventData, this.user);
            created++;
            this.$buefy.snackbar.open({
              message: `Dedicació creada (${created})`,
              queue: false
            });
          }
        } else {
          const project = this.activeProjects.find(
            p => this.removeAccents(p.name) === this.removeAccents(projectName)
          );
          if (project) {
            const eventData = event.customData.a;

            const dedication_type = event.customData.project
              .toString()
              .toLowerCase()
              .includes("[h1]")
              ? 1
              : event.customData.project
                  .toString()
                  .toLowerCase()
                  .includes("[h2]")
              ? 2
              : event.customData.project
                  .toString()
                  .toLowerCase()
                  .includes("[h3]")
              ? 3
              : event.customData.project
                  .toString()
                  .toLowerCase()
                  .includes("[h4]")
              ? 4
              : project.default_dedication_type &&
                project.default_dedication_type.id
              ? project.default_dedication_type.id
              : project.default_dedication_type;

            const activity = {
              activity_type: null,
              date: eventData.start.substring(0, 10),
              dedication_type: dedication_type,
              hours:
                moment(eventData.end).diff(moment(eventData.start), "minutes") /
                60,
              project: project.id,
              users_permissions_user: this.user,
              uid_ical: eventData.uid
            };
            const saved = await service({ requiresAuth: true }).post("activities", activity);
            await this.slotForEvent(saved, eventData, this.user);

            created++;
            this.$buefy.snackbar.open({
              message: `Dedicació creada (${created})`,
              queue: false
            });
          } else {
            if (projectName.includes("-")) {
              const indexOfDash = projectName.indexOf("-");
              const projectName2 = projectName.substring(indexOfDash + 1);
              const projects2 = this.activeProjects.filter(
                p =>
                  (this.removeAccents(p.name).startsWith(
                    this.removeAccents(projectName2)
                  ) &&
                    projectName2 !== "") ||
                  (this.removeAccents(p.name).includes(
                    this.removeAccents(projectName2)
                  ) &&
                    projectName2 !== "") ||
                  (this.removeAccents(p.name).startsWith(
                    this.removeAccents(projectName)
                  ) &&
                    projectName2 === "")
              );
              if (projects2.length === 1) {

                const eventData = event.customData.a;
                const activity = {
                  activity_type: null,
                  date: eventData.start.substring(0, 10),
                  dedication_type:
                    projects2[0].default_dedication_type &&
                    projects2[0].default_dedication_type.id
                      ? project.default_dedication_type.id
                      : null,
                  hours:
                    moment(eventData.end).diff(
                      moment(eventData.start),
                      "minutes"
                    ) / 60,
                  project: projects2[0].id,
                  users_permissions_user: this.user,
                  uid_ical: eventData.uid
                };
                const saved = await service({ requiresAuth: true }).post(
                  "activities",
                  activity
                );
                await this.slotForEvent(saved, eventData, this.user);
                created++;
                this.$buefy.snackbar.open({
                  message: `Dedicació creada (${created})`,
                  queue: false
                });
              }
            }
          }
        }
      }

      this.getActivities();
      this.isLoadingImport = false;
    },
    // «Treball · Reunió · tasca»
    entryType(a) {
      return [a.dedication_type, a.activity_type, a.task]
        .map(x => x && x.name)
        .filter(Boolean)
        .join(" · ");
    },
    // on a phone the person and type columns go under the project
    entryDetail(a) {
      const person = !this.user && a.users_permissions_user ? a.users_permissions_user.username : "";
      return [person, this.entryType(a)].filter(Boolean).join(" · ");
    },
    // the same colour for a project (or person) every month and on the week /
    // day grid (domain/entryColors.js, issues/492)
    entryRef(a) {
      const ref = this.colorType === "user" ? a.users_permissions_user : a.project;
      return ref && typeof ref === "object" ? ref.id : ref;
    },
    entryColor(a) {
      return entryColorOf(this.entryRef(a));
    },
    // the light look of the entry, as the blocks of the week / day grid
    entryTint(a) {
      return entryTint(this.entryRef(a));
    },
    // «1,00 h», as the calendar view (issues/127)
    hoursLabel(hours) {
      return formatNumber(hours || 0, 2, 2) + " h";
    },
    // «Dimarts 30/06/2026 (d'aquí 13 dies)»: only the first letter in capitals (issues/127)
    formatTitle(val) {
      if (!val) {
        return "-";
      }
      const title = moment(val).format("dddd DD/MM/YYYY") + " (" + daysFromToday(val) + ")";
      return title.charAt(0).toUpperCase() + title.slice(1);
    }
  }
};
</script>
<style scoped>
/* Redesign A: one toolbar with the total, the views and labelled actions */
.hours-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .75rem 1rem;
  margin-bottom: 1rem;
  padding: .75rem 1rem;
  background: var(--a-surface);
  border: 1px solid var(--a-line);
  border-radius: 12px;
}
.hours-total {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
  margin-right: .5rem;
}
.hours-total span {
  font-size: .75rem;
  font-weight: 700;
  color: var(--a-muted);
}
.hours-total b {
  font-size: 1.375rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.segmented {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 3px;
  border-radius: 9px;
  background: var(--a-seg);
}
.segmented button {
  height: 2rem;
  padding: 0 .75rem;
  border: 0;
  border-radius: 7px;
  background: transparent;
  font: inherit;
  font-size: .875rem;
  font-weight: 600;
  color: var(--a-fg-2);
  cursor: pointer;
}
.type-filter {
  align-items: center;
}
.segmented-label {
  padding: 0 .5rem 0 .4rem;
  font-size: .75rem;
  font-weight: 700;
  color: var(--a-muted, #6b7280);
}
.segmented button.is-on {
  background: var(--a-surface);
  box-shadow: 0 1px 2px rgba(0, 0, 0, .08);
  font-weight: 800;
  color: var(--a-fg);
}
.hours-actions {
  margin-left: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .375rem;
}
.hours-actions .export {
  display: inline-flex;
}
.separator {
  margin-right: 0.5rem;
  display: inline-block;
}
.tag-hours {
  cursor: pointer;
  color: #fff;
}
.tag-hours {
  transition: opacity .15s ease;
}
.tag-hours.is-selected {
  box-shadow: 0 0 0 2px var(--a-fg);
  position: relative;
  z-index: 1;
}
/* an entry open in the side panel: the rest of the month steps back */
.custom-calendar.has-focus .tag-hours:not(.is-selected) {
  opacity: .35;
}
.custom-calendar .is-focus-day {
  box-shadow: inset 0 0 0 2px var(--a-focus);
  background: var(--a-accent-soft);
}
.hours-body {
  position: relative;
}
.hours-main {
  min-width: 0;
}
/* over the month, not beside it: the calendar keeps its width (issues/492) */
.hours-panel.is-right,
.hours-panel.is-left {
  position: absolute;
  top: var(--panel-top, 0);
  width: 20rem;
  max-width: calc(100% - 2rem);
  z-index: 20;
  box-shadow: 0 12px 32px rgba(0, 0, 0, .18);
}
.hours-panel.is-right {
  right: .5rem;
}
.hours-panel.is-left {
  left: .5rem;
}
/* the entries wrap inside their day: as Bulma tags they kept one line and
   spilled into the next day's cell, which then caught the click (issues/182).
   The utility classes in the template (Tailwind's) do nothing here. */
.day-entries {
  min-width: 0;
  overflow: hidden;
}
.day-entries .tag-hours {
  display: block;
  max-width: 100%;
  height: auto;
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: left;
  /* .tag is a pill; a two-line entry looks better as a rounded box */
  border-radius: 6px;
}
.day-label {
  cursor: pointer;
}

/* the list under the grid: phones only */
.hours-agenda {
  display: none;
  margin: -0.5rem 0 1.25rem;
}
.agenda-empty {
  color: var(--a-muted);
  padding: 0.75rem 0;
}
.agenda-week + .agenda-week {
  margin-top: 1rem;
}
.agenda-week-title {
  display: flex;
  justify-content: space-between;
  padding: 0 0.25rem 0.375rem;
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--a-muted);
}
.agenda-day {
  background: var(--a-surface);
  border: 1px solid var(--a-line);
  border-radius: 12px;
  overflow: hidden;
  scroll-margin-top: 4.5rem;
}
.agenda-day + .agenda-day {
  margin-top: 0.5rem;
}
.agenda-day.is-today {
  border-color: var(--a-accent);
}
.agenda-day-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0.375rem 0.375rem 0.875rem;
  background: var(--a-thead);
  border-bottom: 1px solid var(--a-line-soft);
}
.agenda-day-name {
  flex: 1;
  font-weight: 800;
  color: var(--a-fg);
}
.agenda-day-name::first-letter {
  text-transform: uppercase;
}
.agenda-day-hours {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--a-fg-2);
}
.agenda-add {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--a-accent);
  cursor: pointer;
}
.agenda-entry {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 3rem;
  padding: 0.5rem 0.875rem;
  border: 0;
  background: transparent;
  font: inherit;
  text-align: left;
  color: var(--a-fg);
  cursor: pointer;
}
.agenda-entry + .agenda-entry {
  border-top: 1px solid var(--a-line-soft);
}
.agenda-entry.is-pending {
  opacity: 0.75;
}
.agenda-entry.is-pending .agenda-color {
  background: repeating-linear-gradient(-45deg, var(--a-muted) 0 3px, transparent 3px 6px) !important;
}
.agenda-color {
  flex: none;
  width: 4px;
  align-self: stretch;
  border-radius: 2px;
}
.agenda-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.agenda-project {
  font-weight: 600;
  line-height: 1.3;
  /* two lines at most: a whole name almost always fits */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.agenda-sub {
  font-size: 0.8125rem;
  color: var(--a-muted);
}
.agenda-hours {
  flex: none;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
@media (max-width: 768px) {
  .hours-agenda {
    display: block;
  }
}

/* «Taula» */
.hours-table-empty {
  color: var(--a-muted);
  padding: 0.75rem 0;
}
.hours-table-box {
  background: var(--a-surface);
  border: 1px solid var(--a-line);
  border-radius: 12px;
  overflow-x: auto;
}
.hours-table {
  margin-bottom: 0 !important;
  background: transparent;
}
.hours-table thead th {
  white-space: nowrap;
}
.hours-table td {
  border-bottom: 1px solid var(--a-line-soft);
}
.hours-table tbody:last-child tr:last-child td {
  border-bottom: 0;
}
.hours-table tr.hours-day td {
  background: var(--a-thead);
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
}
.hours-table tr.hours-day td.col-color {
  padding: 0;
}
.hours-table tr.hours-day.is-today td:first-child {
  box-shadow: inset 3px 0 0 var(--a-accent);
}
.hours-day-name {
  font-weight: 800;
  color: var(--a-fg);
}
.hours-table tr.hours-day .hours-num {
  font-weight: 800;
  color: var(--a-fg-2);
}
.hours-entry {
  cursor: pointer;
}
.hours-project {
  font-weight: 600;
  color: var(--a-fg);
  white-space: normal;
  overflow-wrap: anywhere;
}
.hours-sub {
  font-size: 0.8125rem;
  color: var(--a-muted);
}
.hours-num {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.hours-table .is-nowrap {
  white-space: nowrap;
}
.hours-table .col-color {
  width: 4px;
  padding: 0 0 0 0.75rem;
}
.hours-table td.col-color i {
  display: block;
  width: 4px;
  height: 1.75rem;
  border-radius: 2px;
}
.hours-table .col-actions {
  width: 1%;
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
  text-align: right;
  white-space: nowrap;
}
.hours-sub.is-phone {
  display: none;
}
@media (max-width: 768px) {
  .hours-table .col-person,
  .hours-table .col-type {
    display: none;
  }
  .hours-sub.is-phone {
    display: block;
  }
  /* the name wraps instead of widening the table past the screen */
  .hours-project,
  .hours-sub {
    max-width: calc(100vw - 13rem);
  }
}
.row-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--a-fg-2);
  cursor: pointer;
  vertical-align: middle;
}
.row-action:hover {
  background: var(--a-chip);
  color: var(--a-fg);
}
.row-action.is-danger:hover {
  background: var(--a-danger-bg);
  color: var(--a-danger-fg);
}
.row-action.is-accent {
  color: var(--a-accent);
}
.row-action.is-static {
  color: var(--a-muted);
  cursor: default;
}
.row-action.is-static:hover {
  background: transparent;
}
</style>
<style>
.card-body {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--a-line-soft);
}
.is-activity {
  cursor: pointer;
}
.is-total {
  background: var(--a-chip);
}
.auxiliar {
  color: var(--a-muted);
}
.projects-bars {
  margin-bottom: 2rem;
}
.projects-bars progress {
  margin-top: 1rem;
}
.view-button {
  margin-left: 0.5rem;
}
.export {
  display: inline-block;
}
.day-sum-label {
  float: right;
  font-size: 12px;
  color: var(--a-muted);
  padding-top: 3px;
}
.week-total {
  position: absolute;
  bottom: 0;
  right: 4px;
}
/* month drag and drop (issues/492) */
.tag-hours.is-draggable {
  position: relative;
  cursor: grab;
}
.tag-hours .repeat-handle {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 14px;
  display: none;
  align-items: center;
  justify-content: center;
  cursor: ew-resize;
  font-size: 11px;
  background: rgba(0, 0, 0, .12);
  border-radius: 0 2px 2px 0;
}
.tag-hours.is-draggable:hover .repeat-handle {
  display: flex;
}
.is-drop-target {
  outline: 2px dashed var(--a-accent);
  outline-offset: -2px;
  background: var(--a-accent-soft);
}
</style>

<style lang="postcss">
.vc-container {
  font-family: "Nunito";
}
::-webkit-scrollbar {
  width: 0px;
}
::-webkit-scrollbar-track {
  display: none;
}
.custom-calendar.vc-container {
  --day-border: 1px solid var(--a-line);
  --day-border-highlight: 1px solid var(--a-line);
  --day-width: 90px;
  --day-height: 90px;
  --weekday-bg: #f8fafc;
  --weekday-border: 1px solid var(--a-line-soft);
  border-radius: 0.25rem;
  border: 0;
  width: 100%;
}
/* v-calendar 3 overlays the arrows header on the month header: only the
   month header gets the background, both get the same box so they line up */
.custom-calendar.vc-container .vc-header {
  height: auto;
  margin-top: 0;
  padding: 10px 0;
}
.custom-calendar.vc-container .vc-pane > .vc-header {
  background-color: var(--a-chip);
}
.custom-calendar.vc-container .vc-weeks {
  padding: 0;
}
.custom-calendar.vc-container .vc-weekday {
  background-color: var(--a-thead);
  border-bottom: 1px solid var(--a-line-soft);
  border-top: 1px solid var(--a-line-soft);
  padding: 5px 0;
}
.custom-calendar.vc-container .vc-day {
  overflow: hidden;
  padding: 0 5px 3px 5px;
  text-align: left;
  height: auto;
  min-height: 90px;
  min-width: 90px;
  background-color: var(--a-surface);
}
.custom-calendar.vc-container .vc-day.weekday-1,
.custom-calendar.vc-container .vc-day.weekday-7 {
  background-color: #eff8ff;
  background: var(--a-chip);
}
.custom-calendar.vc-container .vc-day:not(.on-bottom) {
  border-bottom: 1px solid var(--a-line);
}
.custom-calendar.vc-container .vc-day:not(.on-bottom).weekday-1 {
  border-bottom: 1px solid var(--a-line);
}

.custom-calendar.vc-container .vc-day:not(.on-right) {
  border-right: 1px solid var(--a-line);
}

.custom-calendar.vc-container .vc-day .vc-day-dots {
  margin-bottom: 5px;
}
.custom-calendar .vc-title {
  margin-left: 1rem;
}
.tag-blink {
  animation: blink 5s infinite;
}
/* an event of the person's calendar, without hours yet (issues/500) */
.custom-calendar .tag-event {
  border: 1px dashed var(--a-fg-2, #555);
  background: repeating-linear-gradient(45deg, var(--a-surface) 0 5px, var(--a-thead) 5px 10px) !important;
  color: var(--a-fg-2) !important;
  cursor: pointer;
}
.events-switch { margin: 0 .25rem; }
.custom-calendar .vc-highlight {
  position: absolute;
  top: -2px;
  left: 1px;
}
.custom-calendar .vc-highlight.is-today-mark {
  background-color: var(--a-accent);
}
.custom-calendar .is-today .day-label {
  color: var(--a-on-accent);
}

@keyframes blink {
  0% {
    background-color: #17191e;
  }
  50% {
    background-color: #aaa;
  }

  100% {
    background-color: #17191e;
  }
}

.custom-calendar .day-stripes {
  display: none;
}

/* a phone: the grid shows the day's total and a stripe per entry; the entries
   themselves are in the list under it (.hours-agenda) */
@media (max-width: 768px) {
  .custom-calendar.vc-container .vc-day {
    min-width: 0;
    min-height: 58px;
    padding: 0 3px 4px;
    cursor: pointer;
  }
  .custom-calendar .day-entries,
  .custom-calendar .day-sum-label span,
  .custom-calendar .day-sum-label.week-total {
    display: none;
  }
  .custom-calendar .day-sum-label {
    float: none;
    display: block;
    padding-top: 0;
    font-size: 11px;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .custom-calendar .day-stripes {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-top: 3px;
  }
  .custom-calendar .day-stripes i {
    display: block;
    height: 4px;
    border-radius: 2px;
  }
  .custom-calendar .day-stripes i.is-pending {
    opacity: 0.4;
  }
}
</style>
