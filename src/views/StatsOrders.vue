<template>
  <div v-if="!isLoading">
    <title-bar :title-stack="titleStack" subtitle="Les comandes de logística per any i mes, en gràfics i en una taula dinàmica que pots agrupar com vulguis." />
    <section class="section is-main-section">
      <form class="filter-bar" role="search" aria-label="Filtres" @submit.prevent>
        <label class="filter-select">
          <span>Any</span>
          <b-select v-model="filters.year" aria-label="Any">
            <option v-for="(year, index) in years" :key="index" :value="year">{{ year.year }}</option>
          </b-select>
        </label>
        <label class="filter-select">
          <span>Mes</span>
          <b-select v-model="filters.month" aria-label="Mes">
            <option v-for="(month, index) in months" :key="index" :value="month">{{ month.name || month.month }}</option>
          </b-select>
        </label>
        <!-- issues/471: the office picks a member; a member sees only her own orders -->
        <label class="filter-select owner-filter">
          <span>Sòcia</span>
          <b-input
            v-if="ownerLocked"
            :model-value="filters.owner ? filters.owner.label : ''"
            icon-right="lock-outline"
            aria-label="Sòcia"
            title="Només hi veus les teves comandes"
            disabled
          />
          <b-autocomplete
            v-else
            v-model="ownerSearch"
            :data="filteredOwners"
            field="label"
            placeholder="Totes"
            aria-label="Sòcia"
            :open-on-focus="true"
            :keep-first="false"
            clearable
            @select="selectOwner"
          >
            <template #empty>Cap sòcia amb aquest nom</template>
          </b-autocomplete>
        </label>
      </form>
      <orders-stats-charts
        v-if="!isLoading && chartRows"
        :rows="chartRows"
        :year="filters.year && filters.year.year"
        :month="filters.month && filters.month.month"
      />
      <orders-pivot :year="filters.year" :month="filters.month" :owner="filters.owner" v-if="!isLoading" @loaded="rows => (chartRows = rows)" />
    </section>
  </div>
</template>

<script>
import TitleBar from "@/components/TitleBar.vue";
import OrdersPivot from "@/components/OrdersPivot.vue";
import OrdersStatsCharts from "@/components/OrdersStatsCharts.vue";
import service from "@/service/index";
import defaultProjectState from "@/service/projectState";
import { loadKendo, waitForJQuery } from "@/helpers/addScript";
import moment from "moment";
import { defaultYear } from "@/domain/years";
import { orderMembers } from "@/domain/routeAccess";
import { reportOwnerLocked, ownerLabel, matchOwners } from "@/domain/ordersReport";

export default {
  name: "StatsOrders",
  components: {
    TitleBar,
    OrdersPivot,
    OrdersStatsCharts
  },
  data() {
    return {
      isLoading: true,
      // rows loaded by the pivot, for the charts
      chartRows: null,
      filters: {
        project_state: null,
        year: null,
        month: null,
        // the member of the «Sòcia» filter, null = all of them (issues/471)
        owner: null
      },
      ownerLocked: true,
      ownerSearch: "",
      owners: [],
      project_states: [],
      years: [],
      months: []
    };
  },
  computed: {
    titleStack() {
      return ["Estadístiques", "Informe de comandes"];
    },
    filteredOwners() {
      // the whole list while the box shows the chosen member
      if (this.filters.owner && this.ownerSearch === this.filters.owner.label) return this.owners;
      return matchOwners(this.owners, this.ownerSearch);
    }
  },
  async mounted() {
    this.isLoading = true;

    this.stopJQueryWait = waitForJQuery(async () => {
      await loadKendo();
      this.getData();
      setTimeout(() => {
        this.isLoading = false;
      }, 250);
    });
  },
  beforeUnmount() {
    this.stopJQueryWait();
  },
  methods: {
    async getData() {
      const api = service({ requiresAuth: true, cached: true });
      this.years = (await api.get("years?_sort=year:DESC")).data;
      if (!this.years.find(y => y.id === 0)) {
        this.years.unshift({ id: 0, year: "Tots" });
      }
      // this year, not the newest one (2027 exists already): issues/335
      this.filters.year = defaultYear(this.years);

      this.months = (await api.get("months")).data;
      if (!this.months.find(m => m.id === 0)) {
        this.months.unshift({ id: 0, month: "Tots" });
      }
      this.filters.month = this.months[moment().month() + 1];

      await this.loadOwners();
      // only now: the pivot needs every filter (issues/043, 471)
      this.isLoading = false;
    },
    // issues/471: who the «Sòcia» filter offers
    async loadOwners() {
      const me = (await service({ requiresAuth: true }).get("users/me")).data;
      const permissions = (me.permissions || []).map(p => p.permission);
      this.ownerLocked = reportOwnerLocked(permissions);
      if (this.ownerLocked) {
        this.filters.owner = { id: me.id, label: ownerLabel(me) };
        return;
      }
      const users = (await service({ requiresAuth: true, cached: true }).get("users?_limit=-1")).data;
      this.owners = orderMembers(users)
        .map(u => ({ id: u.id, label: ownerLabel(u) }))
        .sort((a, b) => a.label.localeCompare(b.label));
      this.filters.owner = null;
    },
    selectOwner(owner) {
      this.filters.owner = owner || null;
    }
  }
};
</script>
<style>
.k-header,
.k-grid-header,
.k-grouping-header,
.k-pager-wrap,
.k-state-highlight,
.k-panelbar .k-tabstrip-items .k-item {
  background-color: var(--a-thead) !important;
  border-color: var(--a-line) !important;
}
.k-pivot-toolbar .k-button {
  background-color: #999 !important;
  border-color: #999 !important;
}
.owner-filter .autocomplete,
.owner-filter .control {
  min-width: 14rem;
}
</style>
