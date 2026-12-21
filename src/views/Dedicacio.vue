<template>
  <div v-if="!isLoading">
    <title-bar :title-stack="titleStack">
      <hours-view-switch />
    </title-bar>
    <section class="section is-main-section">
      <form class="filter-bar" role="search" aria-label="Filtres" @submit.prevent="submit2">
        <!-- emptied, it is «Totes» (0): everybody's hours; null (nobody picked
             on load) loads none (issues/070) -->
        <!-- the same filters as Setmana / Dia and Registre (issues/492); emptied,
             Persona is «Totes» (0): everybody's hours; null (nobody picked on
             load) loads none (issues/070) -->
        <label v-if="canPickPerson" class="filter-select filter-person">
          <span>Persona</span>
          <b-autocomplete
            v-model="userNameSearch"
            placeholder="Totes"
            aria-label="Persona"
            :keep-first="false"
            :open-on-focus="true"
            :data="filteredUsers"
            field="username"
            :clearable="true"
            @select="pickPerson"
          />
        </label>
        <locked-person v-else />
        <label class="filter-select filter-person filter-project">
          <span>Projecte</span>
          <b-autocomplete
            v-model="projectNameSearch"
            placeholder="Tots"
            aria-label="Projecte"
            :keep-first="false"
            :open-on-focus="true"
            :data="filteredProjects"
            field="name"
            :clearable="true"
            @select="(option) => (filters.project = option ? option.id : null)"
          />
        </label>
        <div v-if="scope !== 'range'" class="month-nav">
          <button type="button" class="button" :aria-label="scope === 'year' ? 'Any anterior' : 'Mes anterior'" @click="move(-1)">
            <b-icon icon="chevron-left" />
          </button>
          <span class="month-nav-label">{{ periodLabel }}</span>
          <button type="button" class="button" :aria-label="scope === 'year' ? 'Any següent' : 'Mes següent'" @click="move(1)">
            <b-icon icon="chevron-right" />
          </button>
          <button type="button" class="button" :disabled="isCurrent" @click="goToday">Avui</button>
        </div>
        <div v-else class="filter-dates">
          <b-datepicker
            v-model="filters.date1"
            aria-label="Inici"
            :show-week-number="false"
            :locale="'ca-ES'"
            :first-day-of-week="1"
            icon="calendar-today"
            :editable="true"
            trap-focus
          />
          <span aria-hidden="true">–</span>
          <b-datepicker
            v-model="filters.date2"
            aria-label="Final"
            :show-week-number="false"
            :locale="'ca-ES'"
            :first-day-of-week="1"
            icon="calendar-today"
            :editable="true"
            trap-focus
          />
        </div>
        <div class="segmented" role="group" aria-label="Abast">
          <button v-for="s in scopes" :key="s.key" type="button" :class="{ 'is-on': scope === s.key }" @click="setScope(s.key)">{{ s.label }}</button>
        </div>
        <!-- at the end of the filters, as in Setmana and Dia (issues/492) -->
        <b-button class="filter-end" type="is-primary" title="Afegir dedicació" icon-left="plus" @click="$refs.input.showModal(null)">Afegeix hores</b-button>
      </form>
      <dedication-input
        ref="input"
        @calendar-changed="calendarChanged"
        :users="users"
        :user="filters.user"
        :date1="filters.date1"
        :date2="filters.date2"
        :project="filters.project"
        :projects="projects"
      />
    </section>
  </div>
</template>

<script>
import mapValues from "lodash/mapValues";
import TitleBar from "@/components/TitleBar.vue";
import HoursViewSwitch from "@/components/HoursViewSwitch.vue";
import LockedPerson from "@/components/LockedPerson.vue";
// import HeroBar from '@/components/HeroBar.vue'
import DedicationInput from "@/components/DedicationInput.vue";
import service from "@/service/index";
import { findCurrentUser, currentUserId, hoursPerson, rememberHoursPerson } from "@/domain/currentUser";
import { canPickPerson, storedPermissions } from "@/domain/routeAccess";
import moment from "moment";
import { PERIOD_SCOPES, periodRange, shiftPeriod, periodLabel, isCurrentPeriod } from "@/domain/hoursPeriod.js";
import { mapState } from "pinia"
import { useMainStore } from "@/stores/main.js";

export default {
  name: "Dedicacio",
  components: {
    LockedPerson,
    // HeroBar,
    TitleBar,
    HoursViewSwitch,
    DedicationInput,
  },
  data() {
    return {
      isModalActive: false,
      isLoading: false,
      canPickPerson: canPickPerson(storedPermissions()),
      filters: {
        date1: null,
        date2: null,
        user: null,
        project: null,
      },
      // Mes, Any sencer or Interval (issues/492)
      scope: "month",
      scopes: PERIOD_SCOPES,
      projects: [],
      projectsList: [],
      dedicationTypes: {},
      activityTypes: {},
      users: [],
      usersList: [],
      modalObjectName: "",
      userNameSearch: "",
      projectNameSearch: "",
    };
  },
  computed: {
    ...mapState(useMainStore, ["userName"]),
    titleStack() {
      // one title on the four views of Hores: the switch names the view (issues/492)
      return ["Projectes", "Hores"];
    },
    periodLabel() {
      return periodLabel(this.filters.date1, this.scope);
    },
    isCurrent() {
      return isCurrentPeriod(this.filters.date1, this.scope);
    },
    filteredUsers() {
      return this.users.filter((option) => {
        return (
          option.username
            .toString()
            .toLowerCase()
            .indexOf(this.userNameSearch.toLowerCase()) >= 0
        );
      });
    },
    filteredProjects() {
      return this.projects.filter((option) => {
        return (
          option.name
            .toString()
            .toLowerCase()
            .indexOf(this.projectNameSearch.toLowerCase()) >= 0
        );
      });
    },
  },
  // leaving Mes (another view, the menu, the tour) with changes not saved in
  // the side panel: asked first, as a click on the calendar does (issues/492)
  beforeRouteLeave() {
    const input = this.$refs.input;
    return input && input.leavePanel ? input.leavePanel() : true;
  },
  mounted() {
    this.isLoading = true;
    this.filters.date1 = moment().clone().startOf("month").toDate();
    this.filters.date2 = moment().clone().endOf("month").toDate();
    service({ requiresAuth: true })
      .get("projects/basic?_limit=-1")
      .then((r) => {
        this.projects = [...r.data];
        this.projectsList = JSON.parse(JSON.stringify([...r.data])); //.filter(p => p.project_state !== 2)))
        this.projectsList.unshift({ id: 0, name: "Tots" });
      });
    service({ requiresAuth: true, cached: true })
      .get("dedication-types")
      .then((r) => {
        for (var i in r.data) {
          this.dedicationTypes[r.data[i].id] = r.data[i].name;
        }
      });
    service({ requiresAuth: true, cached: true })
      .get("activity-types/basic?_limit=-1")
      .then((r) => {
        for (var i in r.data) {
          this.activityTypes[r.data[i].id] = r.data[i].name;
        }
      });
    service({ requiresAuth: true, cached: true })
      .get("users")
      .then((r) => {
        this.users = r.data.filter((u) => !u.hidden);
        this.usersList = JSON.parse(
          JSON.stringify(r.data.filter((u) => u.username !== "app"))
        );
        this.usersList.unshift({ id: 0, username: "Totes" });
        // the person picked on another view of Hores («Totes» too), else the one logged in
        const user = this.canPickPerson ? hoursPerson(r.data, { allowAll: true }) : findCurrentUser(r.data);
        if (user && user.id === 0) {
          this.userNameSearch = "";
          this.filters.user = 0;
        } else if (user && user.id) {
          this.userNameSearch = user.username;
          this.filters.user = user.id;
        } else if (!this.canPickPerson) {
          this.filters.user = currentUserId();
        }
        this.isLoading = false;
      });
  },
  methods: {
    submit() {},
    submit2() {},
    reset() {
      this.form = mapValues(this.form, (item) => {
        if (item && typeof item === "object") {
          return [];
        }
        return null;
      });

      this.$buefy.snackbar.open({
        message: "Reset successfully",
        queue: false,
      });
    },
    // emptied: «Totes» (0)
    pickPerson(option) {
      this.filters.user = option ? option.id : 0;
      rememberHoursPerson(this.filters.user);
    },
    setRange({ date1, date2 }) {
      this.filters.date1 = date1;
      this.filters.date2 = date2;
    },
    move(step) {
      this.setRange(shiftPeriod(this.filters.date1, this.scope, step));
    },
    goToday() {
      this.setRange(periodRange(new Date(), this.scope));
    },
    // Interval keeps the dates shown and lets them change; Mes / Any sencer
    // take the month / year of the first one
    setScope(scope) {
      if (scope === this.scope) return;
      this.scope = scope;
      if (scope !== "range") this.setRange(periodRange(this.filters.date1 || new Date(), scope));
    },
    // the calendar's own arrows: it shows a month, so the period is that month
    calendarChanged(data) {
      const first = moment(
        `${data.year}/${data.month}/01`,
        "YYYY/M/DD"
      ).toDate();
      const last = moment(first).clone().endOf("month").toDate();
      if (this.filters.date1 === null || this.filters.date2 === null) {
        return;
      }
      if (
        moment(first).format("YYYYMMDD") !==
          moment(this.filters.date1).format("YYYYMMDD") ||
        moment(last).format("YYYYMMDD") !==
          moment(this.filters.date2).format("YYYYMMDD")
      ) {
        this.filters.date1 = first;
        this.filters.date2 = last;
        this.scope = "month";
      }
    },
  },
};
</script>
<style scoped>
.filter-end {
  margin-left: auto;
}
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .75rem;
  margin-bottom: 1rem;
}
/* as in Setmana / Dia and Registre (issues/492) */
.filter-person {
  min-width: 14rem;
  flex: 0 1 16rem;
}
.filter-project {
  min-width: 11rem;
  flex: 0 1 13rem;
}
.filter-person :deep(.autocomplete) {
  flex: 1;
}
.filter-person :deep(.input) {
  border: 0;
  box-shadow: none;
  font-weight: 700;
}
.month-nav {
  display: inline-flex;
  align-items: center;
  gap: .5rem;
}
.month-nav-label {
  min-width: 8.5rem;
  text-align: center;
  font-weight: 800;
}
.month-nav-label:first-letter {
  text-transform: uppercase;
}
.filter-dates {
  display: flex;
  align-items: center;
  gap: .5rem;
}
.filter-dates :deep(.datepicker) {
  width: 9.5rem;
}
</style>
