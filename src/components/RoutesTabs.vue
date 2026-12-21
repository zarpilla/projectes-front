<template>
  <!-- The screens about routes share these tabs (mockup A-Log-Rutes) -->
  <nav class="tabs routes-tabs" aria-label="Rutes">
    <ul>
      <li v-for="tab in visibleTabs" :key="tab.to" :class="{ 'is-active': $route.path === tab.to }">
        <router-link :to="tab.to">
          {{ tab.label }}
          <!-- the requests to decide, for the office (issues/490); the answers
               to hers she hasn't seen, for a member (issues/462) -->
          <span v-if="tab.requests && pendingRequests" class="tab-badge" :title="pendingTitle" data-test="tab-requests-badge">{{ pendingRequests }}</span>
        </router-link>
      </li>
    </ul>
  </nav>
</template>

<script>
import { getActivePinia } from "pinia";
import { usePointRequestAlerts } from "@/stores/pointRequestAlerts";
import { useNotifications } from "@/stores/notifications";

// the side menu has one entry, «Poblacions i rutes», for all of them (issues/353)
export const TABS = [
  { to: "/poblacions-rutes", label: "Poblacions i rutes" },
  { to: "/rutes-dies", label: "Rutes i dies" },
  // where there is service, by comarca (issues/356)
  { to: "/mapa-rutes", label: "Mapa" },
  // what an order would cost (issues/361)
  { to: "/simulador-logistic", label: "Simulador" },
  // ask for a delivery point where there is no service yet (issues/357)
  { to: "/consulta-punt-entrega", label: "Consulta i autorització nou punt d'entrega", requests: true },
  { to: "/poblacions-punts-entrega", label: "Poblacions i punts", staff: true },
  // the office creates and disables routes (issues/141)
  { to: "/rutes", label: "Rutes", office: true }
];

/** Whether a path is one of these screens: the menu entry stays highlighted on them. */
export const isRoutesScreenPath = path => TABS.some(tab => tab.to === path);

export default {
  name: "RoutesTabs",
  props: {
    isStaff: {
      type: Boolean,
      default: false
    },
    isOffice: {
      type: Boolean,
      default: false
    }
  },
  computed: {
    // only the office's store is asked (a member has no counter)
    requestAlerts() {
      return this.isOffice && getActivePinia() ? usePointRequestAlerts() : null;
    },
    answers() {
      return getActivePinia() ? useNotifications().countOf("point_request") : 0;
    },
    pendingRequests() {
      return (this.requestAlerts ? this.requestAlerts.count : 0) + this.answers;
    },
    pendingTitle() {
      const parts = [this.requestAlerts ? this.requestAlerts.title : ""];
      if (this.answers) parts.push(`${this.answers} ${this.answers === 1 ? "resposta nova" : "respostes noves"}`);
      return parts.filter(Boolean).join(" · ");
    },
    visibleTabs() {
      return TABS.filter(tab => (!tab.staff || this.isStaff) && (!tab.office || this.isOffice));
    }
  }
};
</script>

<style scoped>
.routes-tabs {
  margin-bottom: 1.25rem;
}
.tab-badge {
  margin-left: .375rem;
  min-width: 1.25rem;
  height: 1.25rem;
  padding: 0 .375rem;
  border-radius: 999px;
  background: var(--a-neg);
  color: #fff;
  font-size: .6875rem;
  font-weight: 800;
  line-height: 1.25rem;
  text-align: center;
}
</style>
