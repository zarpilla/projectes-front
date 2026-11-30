<template>
  <div>
    <title-bar :title-stack="['Informes', 'Informe econòmic (Beta)']" subtitle="Ingressos, despeses i resultat per any, previstos o executats, amb el cost de les hores dels projectes o el de les nòmines." />
    <section class="section is-main-section">
      <b-loading :is-full-page="false" :model-value="isLoading" :can-cancel="false" />
      <div class="notification is-warning is-light" role="note">
        <b>En proves (Beta).</b> Les xifres es poden contrastar amb «Previsió econòmica» i «Ingressos i despeses».
      </div>

      <nav class="tabs forecast-tabs" aria-label="Vistes de l'informe">
        <ul>
          <li v-for="t in tabs" :key="t.id" :class="{ 'is-active': activeTab === t.id }">
            <a :href="'#' + $route.path + '?vista=' + t.id" :aria-current="activeTab === t.id ? 'page' : null" @click.prevent="selectTab(t.id)">{{ t.label }}</a>
          </li>
        </ul>
      </nav>

      <form class="filter-bar" role="search" aria-label="Filtres" @submit.prevent>
        <div class="toggle-group" role="group" aria-label="Estat projecte">
          <span class="toggle-label">Estat</span>
          <button
            v-for="s in states"
            :key="s.id"
            type="button"
            class="chip-toggle"
            :class="{ 'is-on': selectedStates.includes(s.id) }"
            :aria-pressed="selectedStates.includes(s.id) ? 'true' : 'false'"
            @click="selectedStates = toggled(selectedStates, s.id)"
          >{{ s.name }}</button>
        </div>
        <div class="toggle-group" role="group" aria-label="Probabilitat">
          <span class="toggle-label">Probabilitat</span>
          <button
            v-for="l in likelihoods"
            :key="String(l.id)"
            type="button"
            class="chip-toggle"
            :class="{ 'is-on': selectedLikelihoods.includes(l.id) }"
            :aria-pressed="selectedLikelihoods.includes(l.id) ? 'true' : 'false'"
            @click="selectedLikelihoods = toggled(selectedLikelihoods, l.id)"
          >{{ l.name }}</button>
        </div>
        <div class="segmented" role="group" aria-label="Cost de les persones">
          <button v-for="c in costs" :key="c.id" type="button" :class="{ 'is-on': cost === c.id }" :aria-pressed="cost === c.id ? 'true' : 'false'" @click="cost = c.id">{{ c.label }}</button>
        </div>
        <div class="segmented" role="group" aria-label="Dades">
          <button v-for="t in dataTypes" :key="t" type="button" :class="{ 'is-on': dataType === t }" :aria-pressed="dataType === t ? 'true' : 'false'" @click="dataType = t">{{ t }}</button>
        </div>
        <div class="segmented" role="group" aria-label="Periodificació">
          <span class="toggle-label seg-label">Periodificació</span>
          <button v-for="o in periodOptions" :key="o.value" type="button" :class="{ 'is-on': periodification === o.value }" :aria-pressed="periodification === o.value ? 'true' : 'false'" @click="periodification = o.value">{{ o.label }}</button>
        </div>
        <b-button icon-left="refresh" :disabled="isLoading" @click="load">Refrescar</b-button>
      </form>

      <template v-if="activeTab === 'global'">
        <div v-if="yearRows.length" class="doc-kpis">
          <div v-for="y in kpiYears" :key="y.year" class="doc-kpi">
            <span>Resultat {{ dataWord }} {{ y.year }}</span>
            <b :class="'has-text-' + sign(y.result)">{{ money(y.result) }}</b>
            <small>Ingressos {{ money(y.incomes) }} · despeses {{ money(y.expenses) }}</small>
          </div>
          <div class="doc-kpi">
            <span>Resultat total</span>
            <b :class="'has-text-' + sign(total.result)">{{ money(total.result) }}</b>
            <small>{{ yearRows.length }} {{ yearRows.length === 1 ? "any" : "anys" }} amb dades</small>
          </div>
        </div>

        <section v-if="yearRows.length" class="report-box">
          <header class="report-box-head">
            <div>
              <h2>Ingressos i despeses per any</h2>
              <span class="has-text-muted">Sobre cada any, el resultat {{ dataWord }}</span>
            </div>
          </header>
          <div class="chart-legend" aria-hidden="true">
            <span><i class="c-inc"></i>Ingressos</span>
            <span v-for="p in parts" :key="p.key"><i :class="p.css"></i>{{ p.label }}</span>
          </div>
          <div class="year-chart" role="img" :aria-label="yearRows.map(y => yearLabel(y.year) + ': resultat ' + money(y.result)).join(', ')">
            <div
              v-for="(y, k) in yearRows"
              :key="y.year"
              class="year-col has-tip"
              :class="{ 'is-hover': hoverYear === y.year }"
              tabindex="0"
              @mouseenter="hoverYear = y.year"
              @mouseleave="hoverYear = null"
              @focus="hoverYear = y.year"
              @blur="hoverYear = null"
              @keydown.esc="hoverYear = null"
            >
              <span class="year-result" :class="'has-text-' + sign(y.result)">{{ (y.result > 0 ? "+" : "") + formatNumber(y.result, 0) + " €" }}</span>
              <div class="year-bars">
                <span class="bar"><i class="c-inc" :style="{ height: h(y.incomes) }"></i></span>
                <span class="bar">
                  <i v-for="p in barParts" :key="p.key" :class="p.css" :style="{ height: h(-y[p.key]) }"></i>
                </span>
              </div>
              <b>{{ yearLabel(y.year) }}</b>
              <small class="has-text-muted">ingr. · desp.</small>
              <div v-if="hoverYear === y.year" class="year-tip" :class="{ 'is-left': k >= yearRows.length / 2 }" role="tooltip">
                <b>{{ yearLabel(y.year) }} <span class="has-text-muted">· {{ dataWord }}</span></b>
                <dl>
                  <dt><i class="dot c-inc"></i>Ingressos</dt><dd>{{ money(y.incomes) }}</dd><dd></dd>
                  <template v-for="p in parts" :key="p.key">
                    <dt><i class="dot" :class="p.css"></i>{{ p.label }}</dt><dd>{{ money(y[p.key]) }}</dd><dd class="has-text-muted">{{ share(y[p.key], y.expenses) }}</dd>
                  </template>
                  <dt class="tip-line">Despeses</dt><dd class="tip-line">{{ money(y.expenses) }}</dd><dd class="tip-line"></dd>
                  <dt class="tip-total">Resultat</dt><dd class="tip-total" :class="'has-text-' + sign(y.result)">{{ money(y.result) }}</dd><dd class="has-text-muted">{{ share(y.result, y.incomes) }}</dd>
                </dl>
                <small class="has-text-muted">% de les despeses; al resultat, marge sobre ingressos</small>
              </div>
            </div>
          </div>
        </section>

        <section class="report-box">
          <header class="report-box-head">
            <div>
              <h2>Resum {{ dataType === "Previsió" ? "de la previsió" : "de l'execució" }}</h2>
              <span class="has-text-muted">Ingressos i despeses per tipus</span>
            </div>
          </header>
          <p v-if="!yearRows.length" class="report-note">No hi ha dades amb aquests filtres.</p>
          <div v-else class="table-wrap">
            <table class="table is-fullwidth forecast-table">
              <thead>
                <tr>
                  <th>Concepte</th>
                  <th v-for="y in yearRows" :key="y.year" class="has-text-right">{{ yearLabel(y.year) }}</th>
                  <th class="has-text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in summaryRows" :key="r.key" :class="r.sub ? 'is-sub' : 'is-group'">
                  <th><i v-if="r.css" class="dot" :class="r.css"></i>{{ r.label }}</th>
                  <td v-for="y in columns" :key="y.year || 'total'" class="has-text-right" :class="{ 'has-text-neg': y[r.key] < 0 }">{{ money(y[r.key]) }}</td>
                </tr>
                <tr>
                  <th>Marge sobre ingressos</th>
                  <td v-for="y in columns" :key="y.year || 'total'" class="has-text-right">{{ y.incomes ? formatNumber((y.result / y.incomes) * 100, 1) + " %" : "—" }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="report-note">
            {{ dataType === "Previsió" ? "Ingressos, factures i IVA no deduïble previstos als projectes, l'any de la seva data prevista." : "Ingressos, factures i IVA no deduïble executats, l'any de la data del document." }}
            {{ cost === "hours" ? (dataType === "Previsió" ? "«Nòmines» és el cost de les hores previstes dels projectes." : "«Nòmines» és el cost de les hores dedicades als projectes.") : "«Nòmines» són les de Despeses › Nòmina, pagades o no." }}
            Els filtres d'estat i probabilitat no afecten les nòmines.
          </p>
        </section>
      </template>

      <section v-else-if="activeTab === 'projectes'" class="report-box by-project">
        <header class="report-box-head">
          <div>
            <h2>Resum per projectes</h2>
            <span class="has-text-muted">Els imports del resum global, projecte per projecte</span>
          </div>
        </header>
        <div class="filter-bar by-project-bar">
          <div class="segmented" role="group" aria-label="Agrupa per">
            <span class="toggle-label seg-label">Agrupa per</span>
            <button v-for="g in groupings" :key="g.id" type="button" :class="{ 'is-on': grouping === g.id }" @click="grouping = g.id">{{ g.label }}</button>
          </div>
          <div v-if="yearRows.length" class="segmented" role="group" aria-label="Any">
            <span class="toggle-label seg-label">Any</span>
            <button v-for="y in yearRows" :key="y.year" type="button" :class="{ 'is-on': byProjectYear === y.year }" @click="byProjectYear = y.year">{{ yearLabel(y.year) }}</button>
            <button v-if="yearRows.length > 1" type="button" :class="{ 'is-on': byProjectYear === 'all' }" @click="byProjectYear = 'all'">Total</button>
          </div>
        </div>
        <forecast-group-table :projects="built" :years="byProjectYears" :grouping="grouping" :figures="figures" :columns="projectColumns">
          <template v-if="cost === 'payroll'" #foot="{ rows, colspan }">
            <tr class="is-sub">
              <th :colspan="colspan"><i class="dot c-pay"></i>Nòmines</th>
              <td class="has-text-right has-text-neg">{{ money(payrollCost) }}</td>
            </tr>
            <tr v-if="uncovered(rows) > 0" class="is-uncovered">
              <th :colspan="colspan">Nòmines que falten per cobrir</th>
              <td class="has-text-right has-text-neg">{{ money(-uncovered(rows)) }}</td>
            </tr>
            <tr v-else class="is-covered">
              <th :colspan="colspan">Les nòmines queden cobertes</th>
              <td class="has-text-right">{{ money(0) }}</td>
            </tr>
          </template>
        </forecast-group-table>
      </section>

      <template v-else>
        <div v-if="cost !== 'hours'" class="notification is-info is-light">Gràfiques disponibles amb el filtre «Hores dedicades» activat.</div>
        <template v-else>
          <div class="filter-bar">
            <label class="filter-select">
              <span>Any</span>
              <b-select v-model="chartYear" aria-label="Any">
                <option value="Tots">Tots</option>
                <option v-for="y in chartYears" :key="y" :value="y">{{ yearLabel(y) }}</option>
              </b-select>
            </label>
          </div>
          <economic-detail-charts :rows="charts" :year="chartYear" :data-type="dataType" :start-month="startMonth" compact />
          <p class="has-text-muted">Les mateixes xifres que a «Ingressos i despeses»: inclouen la periodificació, prevista o executada, sigui quin sigui el filtre de periodificació.</p>
        </template>
      </template>
    </section>
  </div>
</template>

<script>
import moment from "moment";
import TitleBar from "@/components/TitleBar.vue";
import ForecastGroupTable from "@/components/ForecastGroupTable.vue";
import EconomicDetailCharts from "@/components/EconomicDetailCharts.vue";
import service from "@/service/index";
import { loadFiscalSettings } from "@/service/fiscalYear";
import { fiscalYearLabel, fiscalYearOf } from "@/domain/years";
import { stateChips } from "@/domain/projectStateChips";
import { GROUPINGS } from "@/domain/forecastByProject.js";
import {
  COSTS, DATA_TYPES, UNDATED_YEAR, chartRows, filterProjects, reportFigures, reportProjects, reportTotal, reportYears
} from "@/domain/economicReport.js";
import { formatMoney, formatNumber, sign } from "@/helpers/format-number";

const KEY = "EconomicReport.";
const saved = name => {
  try {
    return JSON.parse(localStorage.getItem(KEY + name));
  } catch (e) {
    return null;
  }
};
const save = (name, value) => {
  try {
    localStorage.setItem(KEY + name, JSON.stringify(value));
  } catch (e) {
    // private window: the choice is not remembered
  }
};
// a saved selection without the values that no longer exist; all of them at first
const selection = (stored, ids) => {
  const kept = Array.isArray(stored) ? ids.filter(id => stored.includes(id)) : [];
  return kept.length ? kept : ids;
};
const choice = (stored, values, fallback) => (values.includes(stored) ? stored : fallback);

export default {
  name: "EconomicReport",
  components: { TitleBar, ForecastGroupTable, EconomicDetailCharts },
  data() {
    return {
      isLoading: true,
      projects: [],
      rows: [],
      payrolls: {},
      states: [],
      likelihoods: [],
      selectedStates: [],
      selectedLikelihoods: [],
      costs: COSTS,
      dataTypes: DATA_TYPES,
      groupings: GROUPINGS,
      cost: choice(saved("cost"), COSTS.map(c => c.id), "hours"),
      dataType: choice(saved("dataType"), DATA_TYPES, "Previsió"),
      grouping: choice(saved("grouping"), GROUPINGS.map(g => g.id), "project"),
      periodification: "no",
      periodOptions: [
        { value: "no", label: "No" },
        { value: "prevista", label: "Prevista" },
        { value: "real", label: "Real" }
      ],
      tabs: [
        { id: "global", label: "Resum global" },
        { id: "projectes", label: "Resum per projectes" },
        { id: "grafiques", label: "Gràfiques" }
      ],
      activeTab: "global",
      byProjectYear: null,
      // the year whose tooltip is shown
      hoverYear: null,
      chartYear: null,
      startMonth: 1
    };
  },
  computed: {
    filtered() {
      return filterProjects(this.projects, this.selectedStates, this.selectedLikelihoods);
    },
    built() {
      return reportProjects(this.filtered, this.rows, { dataType: this.dataType, periodification: this.periodification });
    },
    yearRows() {
      return reportYears(this.built, this.payrolls, this.cost);
    },
    total() {
      return reportTotal(this.yearRows);
    },
    columns() {
      return [...this.yearRows, this.total];
    },
    currentYear() {
      return String(fiscalYearOf(moment(), this.startMonth));
    },
    kpiYears() {
      return this.yearRows.filter(y => y.year === this.currentYear || y.year === String(Number(this.currentYear) + 1));
    },
    parts() {
      return [
        { key: "people", label: "Nòmines", css: "c-pay" },
        { key: "invoices", label: "Factures i despeses dels projectes", css: "c-exp" },
        { key: "vat", label: "IVA no deduïble", css: "c-vat" }
      ];
    },
    // the payrolls at the foot of the bar
    barParts() {
      return [...this.parts].reverse();
    },
    summaryRows() {
      return [
        { key: "incomes", label: "Ingressos" },
        { key: "expenses", label: "Despeses" },
        ...this.parts.map(p => ({ ...p, sub: true })),
        { key: "result", label: "Resultat" }
      ];
    },
    dataWord() {
      return this.dataType === "Previsió" ? "previst" : "executat";
    },
    chartMax() {
      return Math.max(1, ...this.yearRows.map(y => Math.max(y.incomes, -y.expenses)));
    },
    byProjectYears() {
      const years = this.yearRows.map(y => y.year);
      if (this.byProjectYear === "all") return years;
      return years.includes(this.byProjectYear) ? [this.byProjectYear] : years.slice(0, 1);
    },
    figures() {
      return reportFigures(this.cost);
    },
    projectColumns() {
      const planned = this.dataType === "Previsió";
      return [
        { key: "incomes", label: planned ? "Ingressos previstos" : "Ingressos executats" },
        { key: "invoices", label: "Factures i despeses" },
        { key: "vat", label: "IVA no deduïble" },
        this.cost === "hours"
          ? { key: "hoursCost", label: "Cost de la dedicació", title: planned ? "Cost de les hores previstes" : "Cost de les hores dedicades" }
          : {
              key: "payrollCover",
              label: "Despesa de nòmines que pot cobrir",
              title: "Ingressos menys factures, despeses i IVA no deduïble; 0 si el projecte té més despeses que ingressos"
            }
      ];
    },
    payrollCost() {
      return this.yearRows.filter(y => this.byProjectYears.includes(y.year)).reduce((acc, y) => acc + y.people, 0);
    },
    chartYears() {
      return [...new Set(this.rows.map(r => String(r.year)))].filter(y => y !== UNDATED_YEAR).sort().reverse();
    },
    charts() {
      return chartRows(this.filtered, this.rows, this.chartYear);
    }
  },
  watch: {
    cost: v => save("cost", v),
    dataType: v => save("dataType", v),
    grouping: v => save("grouping", v),
    selectedStates: v => save("states", v),
    selectedLikelihoods: v => save("likelihoods", v),
    "$route.query.vista": {
      immediate: true,
      handler(vista) {
        this.activeTab = this.tabs.some(t => t.id === vista) ? vista : "global";
      }
    },
    // the current year when it is there, else the last one
    yearRows(rows) {
      const years = rows.map(y => y.year);
      if (this.byProjectYear === "all" || years.includes(this.byProjectYear)) return;
      this.byProjectYear = years.includes(this.currentYear) ? this.currentYear : years[years.length - 1] || null;
    }
  },
  async mounted() {
    const [states, likelihoods, fiscal] = await Promise.all([
      service({ requiresAuth: true, cached: true }).get("project-states").then(r => r.data),
      service({ requiresAuth: true, cached: true }).get("project-likelihoods").then(r => r.data),
      loadFiscalSettings()
    ]);
    this.startMonth = fiscal.startMonth;
    this.states = stateChips(states);
    this.likelihoods = [...likelihoods, { id: null, name: "Sense probabilitat" }];
    this.selectedStates = selection(saved("states"), this.states.map(s => s.id));
    this.selectedLikelihoods = selection(saved("likelihoods"), this.likelihoods.map(l => l.id));
    await this.load();
    this.chartYear = this.chartYears.includes(this.currentYear) ? this.currentYear : "Tots";
  },
  methods: {
    async load() {
      this.isLoading = true;
      try {
        const { data } = await service({ requiresAuth: true }).get("projects/economic-report");
        this.projects = Object.freeze(data.projects || []);
        this.rows = Object.freeze(data.rows || []);
        this.payrolls = data.payrolls_by_year || {};
      } catch (e) {
        this.$buefy.toast.open({ message: "No s'ha pogut carregar l'informe econòmic", type: "is-danger" });
      } finally {
        this.isLoading = false;
      }
    },
    toggled(list, id) {
      return list.includes(id) ? list.filter(x => x !== id) : [...list, id];
    },
    selectTab(id) {
      if (id === this.activeTab) return;
      this.activeTab = id;
      this.$router.replace({ query: { ...this.$route.query, vista: id === "global" ? undefined : id } });
    },
    uncovered(rows) {
      const cover = rows.reduce((acc, r) => acc + r.payrollCover, 0);
      return Math.max(0, -this.payrollCost - cover);
    },
    yearLabel(y) {
      return y === UNDATED_YEAR ? "Sense data" : fiscalYearLabel(y, this.startMonth);
    },
    share(amount, of) {
      return of ? formatNumber((amount / of) * 100, 1) + " %" : "";
    },
    h(amount) {
      return Math.max(0, ((Number(amount) || 0) / this.chartMax) * 100) + "%";
    },
    money: formatMoney,
    formatNumber,
    sign
  }
};
</script>

<style scoped src="../components/previsio.css"></style>
<style scoped>
.year-col.has-tip {
  position: relative;
  border-radius: 8px;
  outline: none;
}
.year-col.is-hover {
  background: var(--a-line-soft);
}
.year-col.has-tip:focus-visible {
  box-shadow: inset 0 0 0 2px var(--a-accent);
}
.year-tip {
  position: absolute;
  top: 1.5rem;
  left: 100%;
  z-index: 5;
  padding: .625rem .75rem;
  background: var(--a-surface);
  border: 1px solid var(--a-line);
  border-radius: 10px;
  box-shadow: 0 8px 24px rgba(16, 32, 30, .14);
  font-size: .8125rem;
  white-space: nowrap;
  pointer-events: none;
}
.year-tip.is-left {
  left: auto;
  right: 100%;
}
.year-tip dl {
  display: grid;
  grid-template-columns: auto auto auto;
  gap: .25rem 1rem;
  margin: .375rem 0;
}
.year-tip dd {
  text-align: right;
}
.year-tip .tip-line {
  font-weight: 700;
}
.year-tip .tip-total {
  font-weight: 800;
}
</style>
