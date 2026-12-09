<template>
  <div>
    <title-bar :title-stack="['Informes', 'Aportacions de capital']" subtitle="Les aportacions al capital de la cooperativa informades a les fitxes de Contactes: el total i, per persona, els seus moviments." />
    <section class="section is-main-section">
      <b-loading :is-full-page="false" :model-value="isLoading" :can-cancel="false" />

      <form class="filter-bar" role="search" aria-label="Filtres" @submit.prevent>
        <label class="filter-select">
          <span>Fins a</span>
          <date-field v-model="until" placeholder="Avui" size="is-small" label="Capital fins a aquesta data" />
        </label>
        <b-button v-if="until" size="is-small" type="is-ghost" @click="until = null">Treu la data</b-button>
        <span class="tl-spacer"></span>
        <b-button v-if="report.people.length" size="is-small" @click="toggleAll">
          {{ allOpen ? "Plega-ho tot" : "Desplega-ho tot" }}
        </b-button>
      </form>

      <div class="doc-kpis">
        <div class="doc-kpi">
          <span>Capital aportat{{ until ? " a " + date(until) : "" }}</span>
          <b class="capital-total">{{ money(report.total) }}</b>
          <small>{{ report.people.length }} {{ report.people.length === 1 ? "persona" : "persones" }} · {{ report.count }} {{ report.count === 1 ? "moviment" : "moviments" }}</small>
        </div>
      </div>

      <section class="a-box list-box">
        <p v-if="loaded && !report.people.length" class="box-empty">
          Cap aportació{{ until ? " fins a aquesta data" : "" }}. Les aportacions s'afegeixen a la fitxa de cada contacte, a «Aportacions al capital».
        </p>
        <div v-else-if="report.people.length" class="table-wrap">
          <table class="table is-fullwidth capital-table">
            <thead>
              <tr>
                <th scope="col">Persona</th>
                <th scope="col">Darrer moviment</th>
                <th scope="col" class="has-text-right">Moviments</th>
                <th scope="col" class="has-text-right">Total</th>
              </tr>
            </thead>
            <tbody v-for="p in report.people" :key="p.contact_id">
              <tr class="capital-person">
                <th scope="row">
                  <button
                    type="button"
                    class="capital-toggle"
                    :aria-expanded="isOpen(p) ? 'true' : 'false'"
                    :aria-label="(isOpen(p) ? 'Amaga' : 'Mostra') + ' els moviments de ' + p.name"
                    @click="toggle(p)"
                  >
                    <b-icon :icon="isOpen(p) ? 'chevron-down' : 'chevron-right'" custom-size="default" />
                  </button>
                  <router-link :to="'/contacte/' + p.contact_id" class="capital-name">{{ p.name }}</router-link>
                </th>
                <td>{{ date(p.last_date) }}</td>
                <td class="has-text-right">{{ p.movements.length }}</td>
                <td class="has-text-right"><b>{{ money(p.total) }}</b></td>
              </tr>
              <template v-if="isOpen(p)">
                <tr v-for="m in p.movements" :key="m.id" class="capital-movement">
                  <td class="capital-indent">{{ m.comment || "" }}</td>
                  <td>{{ date(m.date) }}</td>
                  <td></td>
                  <td class="has-text-right" :class="{ 'has-text-danger': m.amount < 0 }">{{ m.amount === null ? "—" : money(m.amount) }}</td>
                </tr>
              </template>
            </tbody>
            <tfoot>
              <tr class="is-total">
                <th scope="row">Total</th>
                <td></td>
                <td class="has-text-right">{{ report.count }}</td>
                <td class="has-text-right"><b>{{ money(report.total) }}</b></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </section>
  </div>
</template>

<script>
// Informes › Aportacions de capital (issues/486)
import moment from "moment";
import service from "@/service/index";
import TitleBar from "@/components/TitleBar.vue";
import DateField from "@/components/DateField.vue";
import { formatMoney } from "@/helpers/format-number";
import { capitalReport } from "@/domain/capitalReport";

export default {
  name: "CapitalContributionsReport",
  components: { TitleBar, DateField },
  data() {
    return {
      rows: [],
      until: null,
      open: [],
      isLoading: false,
      loaded: false
    };
  },
  computed: {
    report() {
      return capitalReport(this.rows, { until: this.until });
    },
    allOpen() {
      return this.report.people.length > 0 && this.report.people.every(p => this.open.includes(p.contact_id));
    }
  },
  async mounted() {
    this.isLoading = true;
    try {
      this.rows = (await service({ requiresAuth: true }).get("contacts/capital")).data || [];
    } catch (e) {
      this.$buefy.snackbar.open({ message: "No s'han pogut carregar les aportacions", type: "is-danger", queue: false });
    } finally {
      this.isLoading = false;
      this.loaded = true;
    }
  },
  methods: {
    money: formatMoney,
    date(value) {
      return value ? moment(value, "YYYY-MM-DD").format("DD/MM/YYYY") : "—";
    },
    isOpen(p) {
      return this.open.includes(p.contact_id);
    },
    toggle(p) {
      this.open = this.isOpen(p) ? this.open.filter(id => id !== p.contact_id) : [...this.open, p.contact_id];
    },
    toggleAll() {
      this.open = this.allOpen ? [] : this.report.people.map(p => p.contact_id);
    }
  }
};
</script>

<style scoped>
.tl-spacer {
  flex: 1;
}
.capital-toggle {
  display: inline-flex;
  align-items: center;
  border: 0;
  padding: 0;
  margin-right: .25rem;
  background: none;
  cursor: pointer;
  color: inherit;
  vertical-align: middle;
}
.capital-movement td {
  color: var(--a-muted, #6b7280);
  font-size: .9em;
}
.capital-indent {
  padding-left: 2.25rem !important;
}
</style>
