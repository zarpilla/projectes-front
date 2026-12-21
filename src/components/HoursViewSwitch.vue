<template>
  <!-- Mes · Setmana · Dia · Registre: the views behind «Hores» (issues/492).
       The one shown is remembered, so «Hores» in the menu opens it next time. -->
  <hours-clock />
  <nav class="segmented hours-views" aria-label="Vista d'hores">
    <router-link
      v-for="v in views"
      :key="v.id"
      :to="v.path"
      :class="{ 'is-on': v.id === current }"
      :aria-current="v.id === current ? 'page' : null"
      @click="remember(v.id)"
    >{{ v.label }}</router-link>
  </nav>
  <!-- the guided tour of Hores: shown once to each person, again from here (issues/508) -->
  <button type="button" class="button hours-tour-help" title="Ajuda d'Hores" aria-label="Ajuda d'Hores" @click="openTour">
    <b-icon icon="help-circle-outline" />
  </button>
</template>

<script>
import { HOURS_VIEWS, hoursViewOfPath, rememberHoursView, isHoursScreenPath } from '@/domain/hoursCalendar'
import HoursClock from '@/components/HoursClock.vue'
import { useTours } from '@/stores/tours'
import { HOURS_TOUR, hoursTourSteps } from '@/domain/tours'

export default {
  name: 'HoursViewSwitch',
  components: { HoursClock },
  data () {
    return { views: HOURS_VIEWS }
  },
  computed: {
    current () {
      return hoursViewOfPath(this.$route && this.$route.path)
    }
  },
  watch: {
    // Setmana and Dia share one component: switching between them keeps it
    current (id) {
      if (id) rememberHoursView(id)
    }
  },
  mounted () {
    // opening a view (from the menu, a link, a pinned entry) counts as using it
    if (this.current) rememberHoursView(this.current)
    // the first time in Hores: the tour of its views (issues/508)
    const home = this.$route && this.$route.path
    // (not if the person left Hores while the API was asked)
    const stillThere = () => {
      const now = this.$router && this.$router.currentRoute ? this.$router.currentRoute.value : this.$route
      return isHoursScreenPath(now && now.path)
    }
    if (home) useTours().maybeStart(HOURS_TOUR, hoursTourSteps(home), home, stillThere)
  },
  methods: {
    openTour () {
      const home = this.$route.path
      useTours().start(HOURS_TOUR, hoursTourSteps(home), home)
    },
    remember (id) {
      rememberHoursView(id)
    }
  }
}
</script>

<style scoped>
.hours-tour-help {
  width: 2.375rem;
  padding: 0;
  border-radius: 8px;
  color: var(--a-fg-2);
}
.hours-views a {
  display: inline-flex;
  align-items: center;
  height: 2.125rem;
  padding: 0 .875rem;
  border-radius: 7px;
  font-size: .875rem;
  font-weight: 600;
  color: var(--a-fg-2);
  text-decoration: none;
}
.hours-views a.is-on {
  background: var(--a-surface);
  box-shadow: 0 1px 2px rgba(0, 0, 0, .08);
  font-weight: 800;
  color: var(--a-fg);
}
</style>
