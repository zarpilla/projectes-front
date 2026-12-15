<template>
  <div class="annual-report">
    <div v-if="warn" class="notification is-warning">
      Abans de consultar el resum d'hores anuals cal definir la jornada laboral de tot l'any a
      <router-link to="/jornada">Persones</router-link>.
    </div>

    <template v-if="!isLoading && !warn && calc">
      <div v-for="o in overMax" :key="o.name" class="notification is-danger">
        <b>{{ o.name }}: {{ o.days }} dies gastats {{ o.max === 1 ? "d'1 disponible" : "de " + o.max + " disponibles" }}.</b>
        Revisa'n el registre o el màxim d'aquest any.
      </div>

      <!-- Redesign A: figures, holidays and absences, how the balance is computed
           and the holiday and free-choice days. Same figures as before (summary). -->
      <div class="doc-kpis">
        <!-- issues/487: «Saldo anual» +5,58 h in green read as hours in favour;
             one card that says whether the year is within the agreement -->
        <div class="doc-kpi balance-kpi" :class="balanceCard.over ? 'is-over' : 'is-within'">
          <span>{{ balanceCard.label }}</span>
          <b :class="balanceCard.over ? 'has-text-neg' : 'has-text-pos'">{{ hours(balanceCard.hours) }} h</b>
          <small>{{ balanceCard.note }} ({{ formatNumber(balanceCard.days, 1) }} {{ balanceCard.days === 1 ? "dia" : "dies" }})</small>
        </div>
        <div class="doc-kpi">
          <span>Hores laborables</span>
          <b>{{ hours(summary["Laborables"].hours) }} h</b>
          <small>{{ formatNumber(summary["Laborables"].days, 1) }} dies</small>
        </div>
        <div class="doc-kpi">
          <span>Màxim del conveni</span>
          <b>{{ hours(summary["Màxim Conveni"].hours) }} h</b>
          <small>{{ formatNumber(summary["Màxim Conveni"].days, 1) }} dies</small>
        </div>
        <div class="doc-kpi">
          <span>Jornada</span>
          <b>{{ hours(calc.dayHours) }} h/dia</b>
          <small>{{ formatNumber(calc.ratio * 100, 1) }} % d'una jornada completa</small>
        </div>
      </div>

      <div class="report-columns">
        <section class="report-box">
          <header class="report-box-head">
            <h2>Festius i absències</h2>
            <span class="has-text-muted">dies gastats / màxim</span>
          </header>
          <div class="table-wrap">
            <table class="table is-fullwidth annual-table">
              <thead>
                <tr>
                  <th>Tipus</th>
                  <th class="has-text-right">Dies</th>
                  <th class="bar-col"><span class="is-sr-only">Progrés</span></th>
                  <th class="has-text-right">Hores</th>
                  <th v-if="isCurrentYear" class="has-text-right">Gastats a avui</th>
                  <th>Estat</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="f in festiveRows" :key="f.name">
                  <th scope="row">
                    {{ f.name }}
                    <b-icon v-if="f.max && f.maxIsDefault === false" icon="pencil-outline" custom-size="default" class="has-text-muted" title="Màxim personalitzat" />
                  </th>
                  <td class="has-text-right is-nowrap"><b>{{ f.days }}</b>{{ f.max ? " / " + f.max : "" }}</td>
                  <td class="bar-col">
                    <span v-if="f.max" class="bar"><i :class="{ 'is-over': f.days > f.max }" :style="{ width: Math.min(100, f.days / f.max * 100) + '%' }"></i></span>
                  </td>
                  <td class="has-text-right is-nowrap">{{ hours(f.hours) }} h</td>
                  <td v-if="isCurrentYear" class="has-text-right is-nowrap">{{ f.daysCurrent }}{{ f.max ? " / " + f.max : "" }}</td>
                  <td>
                    <span v-if="!f.max" class="has-text-muted">sense màxim</span>
                    <span v-else-if="f.days > f.max" class="tag is-danger is-light">↑ {{ f.days - f.max }} {{ f.days - f.max === 1 ? "dia" : "dies" }} per sobre del màxim</span>
                    <span v-else-if="f.days === f.max" class="tag">Complet</span>
                    <span v-else class="tag is-success is-light">{{ f.max - f.days === 1 ? "Queda 1 dia" : "Queden " + (f.max - f.days) + " dies" }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="report-box">
          <header class="report-box-head">
            <h2>Com es calcula</h2>
          </header>
          <dl class="calc-list">
            <dt>Dies amb jornada</dt>
            <dd>{{ calc.baseDays }} dies</dd>
            <dd>{{ hours(calc.baseHours) }} h</dd>
            <template v-for="p in calc.pending" :key="p.name">
              <dt class="is-sub">− {{ p.name }} que falten per gastar ({{ p.max }} − {{ p.used }})</dt>
              <dd>−{{ formatNumber(p.days, 1) }} dies</dd>
              <dd>−{{ hours(p.hours) }} h</dd>
            </template>
            <dt class="is-strong">Laborables</dt>
            <dd class="is-strong">{{ formatNumber(summary["Laborables"].days, 1) }} dies</dd>
            <dd class="is-strong">{{ hours(summary["Laborables"].hours) }} h</dd>
            <dt class="is-sub">− Màxim del conveni</dt>
            <dd>{{ formatNumber(summary["Màxim Conveni"].days, 1) }} dies</dd>
            <dd>{{ hours(summary["Màxim Conveni"].hours) }} h</dd>
            <dt class="is-strong is-line">Saldo anual</dt>
            <dd class="is-strong is-line" :class="balanceCard.over ? 'has-text-neg' : 'has-text-pos'">{{ signed(balance.days, 1) }} dies</dd>
            <dd class="is-strong is-line" :class="balanceCard.over ? 'has-text-neg' : 'has-text-pos'">{{ signed(balance.hours) }} h</dd>
            <dt class="is-line">Hores treballades (registrades)</dt>
            <dd class="is-line">{{ summary["Treballades"].days }} dies</dd>
            <dd class="is-line">{{ hours(summary["Treballades"].hours) }} h</dd>
          </dl>
          <p v-if="calc.pending.length && Math.abs(calc.weekdayDays - 1) > 0.0005" class="report-note">
            Els dies que falten per gastar són dies feiners: cadascun treu {{ hours(calc.weekdayHours) }} h, la mitjana d'un dia feiner
            ({{ formatNumber(calc.weekdayDays * 100, 1) }} % d'un dia amb jornada de {{ hours(calc.dayHours) }} h).
          </p>
        </section>
      </div>

      <!-- the whole year at a glance, as the Excel calendars people keep (issues/479) -->
      <section v-if="calendar" class="report-box annual-calendar">
        <header class="report-box-head">
          <h2>Calendari de l'any</h2>
          <span v-if="calendar.totals.until" class="calendar-totals">
            <span>Hores treballades<template v-if="!calendarIsFullYear"> fins avui</template>: <b>{{ hours(calendar.totals.worked) }} h</b></span>
            <span>Hores de jornada: <b>{{ hours(calendar.totals.expected) }} h</b></span>
            <span>Diferència: <b :class="'has-text-' + sign(calendar.totals.difference)">{{ signed(calendar.totals.difference) }} h</b></span>
          </span>
        </header>
        <div class="table-wrap">
          <table class="calendar-grid" aria-label="Calendari de l'any">
            <thead>
              <tr>
                <th scope="col"><span class="is-sr-only">Mes</span></th>
                <th v-for="(w, i) in calendarColumns" :key="i" scope="col" :class="{ 'is-weekend': i % 7 > 4 }">{{ w }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in calendar.months" :key="m.month">
                <th scope="row">{{ m.name }}</th>
                <td v-for="i in m.offset" :key="'b' + i" class="is-blank"></td>
                <td
                  v-for="d in m.days"
                  :key="d.date"
                  :class="'is-' + d.kind"
                  :style="d.color ? { background: d.color } : null"
                  :title="dayTitle(d)"
                >
                  <span class="day-number">{{ d.day }}</span>
                  <span class="day-hours">{{ d.hours ? formatNumber(d.hours, 2) : "" }}</span>
                </td>
                <td v-for="i in calendarColumns.length - m.offset - m.days.length" :key="'a' + i" class="is-blank"></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="calendar-legend">
          <span class="legend-item"><i class="swatch is-off"></i>Sense jornada (ds-dg)</span>
          <span v-for="l in calendar.legend" :key="l.name" class="legend-item">
            <i class="swatch" :style="{ background: l.color }"></i>{{ l.name }} <small>{{ l.days }} {{ l.days === 1 ? "dia" : "dies" }}</small>
          </span>
          <span v-if="calendarHasNone" class="legend-item"><i class="swatch is-none"></i>Sense jornada definida</span>
          <span class="legend-item has-text-muted">El número petit: hores registrades a Hores dedicades.</span>
        </div>
      </section>

      <p class="notification is-info">
        Aquí el balanç es fa amb el màxim d'hores del conveni. El saldo dia a dia entre hores registrades i jornada és a «Saldo d'hores».
      </p>
    </template>
  </div>
</template>

<script>
import service from "@/service/index";
// import uniq from 'lodash/uniq'
// import map from 'lodash/map'
import sumBy from "lodash/sumBy";
import moment from "moment";
import CardComponent from "@/components/CardComponent.vue";
import { startLoad } from "@/domain/latestLoad.js";
import { agreementYear } from "@/domain/agreementHours.js";
import { annualCalendar, WEEKDAYS } from "@/domain/annualCalendar.js";
import { fullTimeSettings } from "@/domain/fullTimeHours.js";
import { formatNumber, sign } from "@/helpers/format-number";

moment.locale("ca");

export default {
  name: "DedicationSaldo",
  components: { CardComponent },
  props: {
    user: {
      type: Number,
      default: null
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
    year: {
      type: Number,
      default: null
    }
  },
  data() {
    return {
      activities: [],
      isLoading: false,
      distinctDays: [],
      distinctDaysObj: [],
      distinctTotals: [],
      distinctUsers: [],
      distinctUsersObj: [],
      hoursTotal: 0,
      // dailyDedications: [],
      dates: [],
      summary: {},
      personalDaysList: [],
      warn: false,
      // the festive types, and the steps of the calculation (for "Com es calcula")
      festiveNames: [],
      calc: null,
      // «Calendari de l'any» (issues/479)
      calendar: null
    };
  },
  computed: {
    festiveRows() {
      return this.festiveNames.map(name => ({ name, ...this.summary[name] })).filter(f => f && f.days !== undefined);
    },
    overMax() {
      return this.festiveRows.filter(f => f.max && f.days > f.max);
    },
    balance() {
      const b = this.summary["Saldo anual d'hores (Laborables - Conveni)"] || {};
      return { hours: Number(b.hours) || 0, days: Number(b.days) || 0 };
    },
    // issues/487: the balance is laborables − màxim del conveni; above 0 the
    // person has more working hours than the agreement allows (red, to make
    // up), at 0 or below it is the margin left (green). Same formula.
    balanceCard() {
      const over = Math.round(this.balance.hours * 100) > 0;
      const margin = Math.round(this.balance.hours * 100) < 0;
      return {
        over,
        label: over ? "Excés de jornada anual" : "Marge de jornada anual",
        note: over ? "Hores de jornada a compensar" : margin ? "Per sota del màxim del conveni" : "Just al màxim del conveni",
        hours: Math.abs(this.balance.hours),
        days: Math.abs(Math.round(this.balance.days * 10) / 10)
      };
    },
    isCurrentYear() {
      return Number(this.year) === moment().year();
    },
    // 37 columns: a month starting on Sunday spans 6 + 31 days
    calendarColumns() {
      return Array.from({ length: 37 }, (_, i) => WEEKDAYS[i % 7]);
    },
    calendarHasNone() {
      return !!this.calendar && this.calendar.months.some(m => m.days.some(d => d.kind === "none"));
    },
    calendarIsFullYear() {
      return !!this.calendar && this.calendar.totals.until === `${this.year}-12-31`;
    },
    trashObjectName() {
      if (this.trashObject) {
        return this.trashObject.name;
      }

      return null;
    },
  },
  watch: {
    user: function(newVal, oldVal) {
      this.getActivities();
    },
    date1: function(newVal, oldVal) {
      this.getActivities();
    },
    date2: function(newVal, oldVal) {
      this.getActivities();
    },
    year: function(newVal, oldVal) {
      this.getActivities();
    }
  },
  mounted() {
    this.getActivities();

  },
  methods: {
    // the colour of the calendar's difference (issues/479)
    sign,
    formatNumber,
    hours(value) {
      return formatNumber(Number(value) || 0, 2, 2);
    },
    signed(value, decimals = 2) {
      const n = Number(value) || 0;
      return (n > 0.004 ? "+" : "") + formatNumber(n, decimals, decimals);
    },
    async getActivities() {
      // only the last of overlapping loads may write (issues/219)
      const isStale = startLoad(this);
      // nothing to show without a year and a person: no spinner left on (issues/078)
      if (!this.year || !this.user) {
        this.isLoading = false;
        return;
      }
      this.isLoading = true;

      const from = moment(this.year, "YYYY")
        .startOf("year")
        .format("YYYY-MM-DD");
      const to = moment(this.year, "YYYY")
        .endOf("year")
        .format("YYYY-MM-DD");

      let query = `activities/total-by-day?_where[date_gte]=${from}&[date_lte]=${to}&_limit=-1`;
      if (this.user) {
        query = `${query}&[users_permissions_user.id]=${this.user}`;
      } else {
        return;
      }

      // everything the summary reads, asked with the hours: one after another
      // they took eight round trips (issues/307). A failure ends in the catch
      // below, when awaited.
      const ask = (url, opts = {}) => {
        const request = service({ requiresAuth: true, ...opts }).get(url);
        request.catch(() => {});
        return request;
      };
      const yearsRequest = ask(`years?_where[year_eq]=${this.year}`, { cached: true });
      const festiveTypesRequest = ask("festive-types?_limit=-1", { cached: true });
      // the default full-time day, the one «Anys» hours are for (issues/475)
      const meRequest = ask("me", { cached: true });
      const festivesRequest = ask(`festives?_where[date_gte]=${from}&[date_lte]=${to}&_limit=-1`);
      const dedicationsRequest = ask(
        `daily-dedications?_limit=-1&_where[users_permissions_user.id]=${this.user}`
      );
      const yearFestivesRequest = ask(
        `user-festives?_limit=-1&_where[year.year]=${this.year}&_where[users_permissions_user_null]=true&_where[festive_type_null]=false`
      );
      const userFestivesRequest = ask(
        `user-festives?_limit=-1&_where[users_permissions_user.id]=${this.user}&_where[year_null]=true&_where[festive_type_null]=false`
      );
      const userYearFestivesRequest = ask(
        `user-festives?_limit=-1&_where[year.year]=${this.year}&_where[users_permissions_user.id]=${this.user}&_where[festive_type_null]=false`
      );

      service({ requiresAuth: true })
        .get(query)
        .then(async r => {
          const loadedActivities = r.data;
          const yearDetails = (await yearsRequest).data[0];
          const festiveTypes = (await festiveTypesRequest).data;
          const festives = (await festivesRequest).data.filter(
            f =>
              f.users_permissions_user === null ||
              f.users_permissions_user.id === this.user
          );
          const dailyDedications = (await dedicationsRequest).data;
          const yearFestives = (await yearFestivesRequest).data;
          const userFestives = (await userFestivesRequest).data;
          const userYearFestives = (await userYearFestivesRequest).data;
          const { defaultHours } = fullTimeSettings(await meRequest.then(r => r.data, () => null));
          if (isStale()) {
            return;
          }

          // the rule is shared with Informes › Dedicació (issues/446)
          const figures = agreementYear({
            year: this.year,
            periods: dailyDedications,
            festives,
            festiveTypes,
            maxes: [...yearFestives, ...userFestives, ...userYearFestives],
            workingHours: yearDetails.working_hours,
            today: moment().format("YYYY-MM-DD"),
            defaultFullTime: defaultHours
          });
          const summary = figures.summary;
          const { calc } = figures;
          summary["Jornada"] = {
            hours: `${calc.dayHours.toFixed(2)} h/dia (${(calc.ratio * 100).toFixed(1)}%)`,
            days: ""
          };
          summary["Laborables"] = {
            hours: figures.laborable.hours.toFixed(2),
            days: figures.laborable.days
          };
          summary["Màxim Conveni"] = {
            hours: figures.agreement.hours.toFixed(2),
            // in days with jornada, like Laborables
            days: figures.agreement.days
          };
          summary["Saldo anual d'hores (Laborables - Conveni)"] = {
            hours: figures.balance.hours.toFixed(2),
            days: figures.balance.days
          };
          summary["Treballades"] = { hours: sumBy(loadedActivities, 'hours') , days: loadedActivities.filter(a => a.hours > 0).length};
          this.activities = loadedActivities;
          this.festiveNames = festiveTypes.map(ft => ft.name);
          this.personalDaysList = figures.personalDaysList;
          this.calendar = annualCalendar({
            year: this.year,
            periods: dailyDedications,
            festives,
            festiveTypes,
            activities: loadedActivities,
            today: moment().format("YYYY-MM-DD")
          });
          this.warn = figures.warn;
          this.summary = summary;
          this.calc = calc;

          this.isLoading = false;
        })
        .catch(() => {
          if (!isStale()) {
            this.isLoading = false;
          }
        });
    },
    dayTitle(d) {
      const what = {
        festive: d.type,
        off: "Sense jornada",
        none: "Sense jornada definida",
        work: d.jornada ? `Jornada de ${this.hours(d.jornada)} h` : ""
      }[d.kind];
      return [this.formatDMYDate(d.date), what, `${this.hours(d.hours)} h registrades`].filter(Boolean).join(" · ");
    },
    formatDMYDate(val) {
      if (!val) {
        return "-";
      }
      return moment(val).format("dddd DD/MM/YYYY");
    }
  },
};
</script>
<style scoped>
.report-columns {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 1rem;
  align-items: start;
  margin-bottom: 1rem;
}
.report-box {
  background: var(--a-surface);
  border: 1px solid var(--a-line);
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 1rem;
}
.report-columns .report-box {
  margin-bottom: 0;
}
.report-box-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: .875rem 1.25rem;
  border-bottom: 1px solid var(--a-line);
}
.report-box-head h2 {
  font-size: 1rem;
  font-weight: 800;
}
.report-box-head > span {
  font-size: .8125rem;
}
.table-wrap {
  overflow-x: auto;
}
.annual-table {
  font-size: .875rem;
  font-variant-numeric: tabular-nums;
}
.annual-table th:first-child,
.annual-table td:first-child {
  padding-left: 1.25rem;
}
.annual-table th:last-child,
.annual-table td:last-child {
  padding-right: 1.25rem;
}
.bar-col {
  width: 7rem;
}
.bar {
  display: block;
  height: .5rem;
  border-radius: 999px;
  background: var(--a-chip);
  overflow: hidden;
}
.bar i {
  display: block;
  height: 100%;
  background: var(--a-accent);
}
.bar i.is-over {
  background: #D9480F;
}
.calc-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: .5rem 1rem;
  padding: 1rem 1.25rem;
  font-size: .875rem;
  font-variant-numeric: tabular-nums;
}
.calc-list dd {
  text-align: right;
  white-space: nowrap;
}
.calc-list .is-sub {
  color: var(--a-fg-2);
  padding-left: .5rem;
}
.calc-list .is-strong {
  font-weight: 800;
}
.calc-list .is-line {
  padding-top: .5rem;
  border-top: 1px solid var(--a-line);
}
.report-note {
  padding: .875rem 1.25rem;
  color: var(--a-muted);
}
.annual-calendar .report-box-head {
  flex-wrap: wrap;
}
.annual-calendar .report-box-head h2 {
  white-space: nowrap;
}
.calendar-totals {
  display: flex;
  flex-wrap: wrap;
  gap: .25rem 1.25rem;
  font-variant-numeric: tabular-nums;
}
.calendar-grid {
  border-collapse: separate;
  border-spacing: 2px;
  margin: .75rem .75rem;
  font-size: .75rem;
  font-variant-numeric: tabular-nums;
}
.calendar-grid thead th {
  text-align: center;
  font-weight: 600;
  color: var(--a-muted);
  padding: 0 0 .125rem;
}
.calendar-grid thead th.is-weekend {
  color: var(--a-fg-2);
}
.calendar-grid tbody th {
  /* the month stays in view while the grid scrolls sideways on a phone */
  position: sticky;
  left: 0;
  z-index: 1;
  background: var(--a-surface);
  padding-right: .5rem;
  font-weight: 700;
  white-space: nowrap;
  vertical-align: middle;
}
.calendar-grid td {
  width: 1.625rem;
  min-width: 1.625rem;
  height: 2.25rem;
  padding: .125rem 0;
  border-radius: 4px;
  text-align: center;
  vertical-align: top;
  line-height: 1.1;
  /* the type colours are light in both themes */
  color: #1A2426;
}
.calendar-grid td.is-work {
  background: var(--a-surface);
  box-shadow: inset 0 0 0 1px var(--a-line);
  color: var(--a-fg);
}
.calendar-grid td.is-off,
.swatch.is-off {
  background: var(--a-seg);
}
.calendar-grid td.is-off {
  color: var(--a-muted);
}
.calendar-grid td.is-none,
.swatch.is-none {
  background: repeating-linear-gradient(45deg, var(--a-chip), var(--a-chip) 3px, transparent 3px, transparent 6px);
}
.calendar-grid td.is-none {
  color: var(--a-muted);
}
.calendar-grid td.is-blank {
  background: transparent;
}
.day-number {
  display: block;
  font-weight: 700;
}
.day-hours {
  display: block;
  font-size: .625rem;
  min-height: .75rem;
  letter-spacing: -.02em;
  opacity: .85;
}
.calendar-legend {
  display: flex;
  flex-wrap: wrap;
  gap: .375rem 1.25rem;
  padding: 0 1.25rem .875rem;
  font-size: .8125rem;
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: .375rem;
}
.legend-item small {
  color: var(--a-muted);
}
.swatch {
  display: inline-block;
  width: .875rem;
  height: .875rem;
  border-radius: 3px;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .12);
}
@media screen and (max-width: 1023px) {
  .report-columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
<style scoped>
.separator {
  margin-right: 0.5rem;
  display: inline-block;
}
.tag-hours {
  cursor: pointer;
}
.day-label {
  cursor: pointer;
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
  text-transform: capitalize;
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
</style>

