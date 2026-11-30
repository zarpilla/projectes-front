<template>
  <!-- A table of projects, or of their states, types or scopes that open into
       their projects (a scope into its types), sortable: «Resum periodificacions»
       of Previsió econòmica (issues/467) and Informe econòmic (issues/465).
       The slot `foot` adds rows under the total. -->
  <div class="table-wrap">
    <table class="table is-fullwidth forecast-table by-project-table">
      <thead>
        <tr>
          <th
            v-for="c in allColumns"
            :key="c.key"
            :class="{ 'has-text-right': c.key !== 'label', sorted: sort.key === c.key }"
            :title="c.title"
            :aria-sort="ariaSort(c.key)"
          >
            <button type="button" class="col-sort" @click="sortBy(c.key)">
              {{ c.label }}<span v-if="sort.key === c.key" aria-hidden="true">{{ sort.dir === "asc" ? " ↑" : " ↓" }}</span>
            </button>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!rows.length">
          <td :colspan="allColumns.length" class="has-text-muted">{{ emptyText }}</td>
        </tr>
        <template v-for="r in rows" :key="r.key">
          <tr :class="{ 'is-expandable': grouped }">
            <th>
              <button
                v-if="grouped"
                type="button"
                class="group-toggle"
                :aria-expanded="open[r.key] ? 'true' : 'false'"
                @click="open = { ...open, [r.key]: !open[r.key] }"
              >
                <b-icon :icon="open[r.key] ? 'chevron-down' : 'chevron-right'" size="is-small" />
                <span :class="{ 'has-text-muted': r.none }">{{ r.label }}</span>
              </button>
              <router-link v-else :to="{ name: 'project.edit', params: { id: r.projectId } }">{{ r.label }}</router-link>
            </th>
            <td v-if="grouped" class="has-text-right">{{ r.projects }}</td>
            <td v-for="c in columns" :key="c.key" class="has-text-right" :class="{ 'has-text-neg': r[c.key] < 0 }">{{ money(r[c.key]) }}</td>
          </tr>
          <template v-if="open[r.key]">
            <tr v-for="c in children(r.key)" :key="r.key + '/' + c.key" class="is-child">
              <th>
                <router-link v-if="c.projectId" :to="{ name: 'project.edit', params: { id: c.projectId } }">{{ c.label }}</router-link>
                <span v-else :class="{ 'has-text-muted': c.none }">{{ c.label }}</span>
              </th>
              <td class="has-text-right">{{ c.projectId ? "" : c.projects }}</td>
              <td v-for="col in columns" :key="col.key" class="has-text-right" :class="{ 'has-text-neg': c[col.key] < 0 }">{{ money(c[col.key]) }}</td>
            </tr>
          </template>
        </template>
      </tbody>
      <tfoot v-if="rows.length">
        <tr class="is-group">
          <th>Total</th>
          <td v-if="grouped" class="has-text-right">{{ rows.reduce((a, r) => a + r.projects, 0) }}</td>
          <td v-for="c in columns" :key="c.key" class="has-text-right" :class="{ 'has-text-neg': total(c.key) < 0 }">{{ money(total(c.key)) }}</td>
        </tr>
        <slot name="foot" :rows="rows" :colspan="allColumns.length - 1" />
      </tfoot>
    </table>
  </div>
</template>

<script>
import { GROUPINGS, forecastRows, forecastChildRows, sortForecastRows, defaultSortDir } from "@/domain/forecastByProject.js";
import { formatMoney } from "@/helpers/format-number";

export default {
  name: "ForecastGroupTable",
  props: {
    projects: { type: Array, default: () => [] },
    years: { type: Array, default: () => [] },
    grouping: { type: String, default: "project" },
    // (project, years) → the amounts of a row, by column key
    figures: { type: Function, required: true },
    // [{ key, label, title? }], the amounts
    columns: { type: Array, required: true },
    emptyText: { type: String, default: "Cap projecte amb imports." }
  },
  data() {
    return { open: {}, sort: { key: null, dir: null } };
  },
  computed: {
    grouped() {
      return this.grouping !== "project";
    },
    allColumns() {
      const label = (GROUPINGS.find(g => g.id === this.grouping) || GROUPINGS[0]).label;
      return [{ key: "label", label }, ...(this.grouped ? [{ key: "projects", label: "Projectes" }] : []), ...this.columns];
    },
    rows() {
      const rows = forecastRows(this.projects, this.years, this.grouping, this.figures);
      const { key, dir } = this.sort;
      return this.allColumns.some(c => c.key === key) ? sortForecastRows(rows, key, dir) : rows;
    }
  },
  watch: {
    grouping() {
      this.open = {};
    }
  },
  methods: {
    children(groupKey) {
      const rows = forecastChildRows(this.projects, this.years, this.grouping, groupKey, this.figures);
      const { key, dir } = this.sort;
      // «Projectes» means nothing per project
      if (!this.allColumns.some(c => c.key === key) || (key === "projects" && this.grouping !== "scope")) return rows;
      return sortForecastRows(rows, key, dir);
    },
    sortBy(key) {
      const { key: current, dir } = this.sort;
      this.sort = current === key ? { key, dir: dir === "asc" ? "desc" : "asc" } : { key, dir: defaultSortDir(key) };
    },
    ariaSort(key) {
      if (this.sort.key !== key) return null;
      return this.sort.dir === "asc" ? "ascending" : "descending";
    },
    total(key) {
      return this.rows.reduce((acc, r) => acc + r[key], 0);
    },
    money: formatMoney
  }
};
</script>
<style scoped src="./previsio.css"></style>
