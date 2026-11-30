<template>
  <!-- issues/464: under the planning Gantt, the hours planned and what they
       cost per person and year, with the changes not saved yet -->
  <section v-if="rows.length" class="planning-summary" aria-label="Resum de la dedicació">
    <header>
      <h3>Dedicació {{ original ? "original" : "prevista" }} per persona i any</h3>
      <span v-if="failed" class="has-text-danger">No s'ha pogut calcular.</span>
    </header>
    <div class="table-wrap" :class="{ 'is-loading-soft': loading }">
      <table class="table is-fullwidth is-narrow">
        <thead>
          <tr>
            <th scope="col">Persona</th>
            <th v-for="y in table.years" :key="y" scope="col" class="has-text-right">{{ yearLabel(y) }}</th>
            <th scope="col" class="has-text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in table.people" :key="p.user">
            <th scope="row">{{ p.name }}</th>
            <td v-for="y in table.years" :key="y" class="has-text-right">
              <template v-if="p.years[y]">{{ money(p.years[y].cost) }}<small>{{ hours(p.years[y].hours) }}</small></template>
              <template v-else>—</template>
            </td>
            <td class="has-text-right"><b>{{ money(p.cost) }}</b><small>{{ hours(p.hours) }}</small></td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <th v-for="y in table.years" :key="y" class="has-text-right">{{ money(table.totals.years[y].cost) }}<small>{{ hours(table.totals.years[y].hours) }}</small></th>
            <th class="has-text-right">{{ money(table.totals.cost) }}<small>{{ hours(table.totals.hours) }}</small></th>
          </tr>
        </tfoot>
      </table>
    </div>
    <p class="help">
      El cost de cada dia és el de la jornada de la persona que el cobreix. El total és el «Cost de les hores» {{ original ? "original" : "previst" }} del Resum un cop desat el projecte.
    </p>
  </section>
</template>

<script>
import service from "@/service/index";
import { planningNames, planningRows, planningTable } from "@/domain/planningSummary.js";
import { fiscalYearLabel } from "@/domain/years";
import { formatMoney, formatNumber } from "@/helpers/format-number";

export default {
  name: "ProjectPlanningSummary",
  props: {
    phases: { type: Array, default: () => [] },
    users: { type: Array, default: () => [] },
    original: { type: Boolean, default: false },
    // first month of the fiscal year, 1 = calendar year
    startMonth: { type: Number, default: 1 }
  },
  data() {
    return { cells: [], loading: false, failed: false };
  },
  computed: {
    rows() {
      return planningRows(this.phases);
    },
    // the rows as text: the form changes a lot, they only now and then
    key() {
      return JSON.stringify(this.rows);
    },
    table() {
      return planningTable(this.cells, planningNames(this.phases, this.users));
    }
  },
  watch: {
    key() {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.load(), 300);
    }
  },
  mounted() {
    this.load();
  },
  beforeUnmount() {
    clearTimeout(this.timer);
    this.asked = null;
  },
  methods: {
    async load() {
      const key = this.key;
      this.asked = key;
      if (!this.rows.length) {
        this.cells = [];
        return;
      }
      this.loading = true;
      try {
        const { data } = await service({ requiresAuth: true }).post("projects/planning-summary", { rows: this.rows });
        // an answer to older rows
        if (this.asked !== key) return;
        this.cells = data.rows || [];
        this.failed = false;
      } catch (e) {
        if (this.asked === key) this.failed = true;
      } finally {
        if (this.asked === key) this.loading = false;
      }
    },
    yearLabel(y) {
      return fiscalYearLabel(y, this.startMonth);
    },
    money: formatMoney,
    hours: v => formatNumber(v, 2, 2) + " h"
  }
};
</script>

<style scoped>
.planning-summary {
  margin-top: 1rem;
}
.planning-summary header {
  display: flex;
  gap: 1rem;
  align-items: baseline;
  margin-bottom: .5rem;
}
.planning-summary h3 {
  font-weight: 800;
}
.planning-summary table {
  font-variant-numeric: tabular-nums;
}
.planning-summary small {
  display: block;
  font-weight: 400;
  color: var(--a-muted);
}
.table-wrap {
  overflow-x: auto;
}
.is-loading-soft {
  opacity: .6;
}
</style>
