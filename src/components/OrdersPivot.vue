<template>
  <div>
    <!-- Pivot Views Component -->
    <pivot-views
      :pivot-views="pivotViews"
      :selected-view-id="selectedViewId"
      :show-save-modal="showSaveViewModal"
      :view-name="newViewName"
      @apply-view="applyPivotView"
      @apply-default="applyDefaultView"
      @save-view="showSaveView"
      @delete-view="deletePivotView"
      @close-save-modal="showSaveViewModal = false"
      @confirm-save="saveCurrentView"
      @update:viewName="newViewName = $event"
    />
    
    <div id="project-stats" v-show="!pivotEmpty"></div>
    <!-- with no rows the pivot drew an empty frame (issues/108) -->
    <p v-if="pivotEmpty" class="pivot-empty">No hi ha dades per a aquests filtres.</p>
    <download-excel name="estadistiques-comandes" class="export" 
      :fields="{
        id: 'id',
        count: 'count',
        owner: 'owner',
        contact_id: 'contact_id',
        contact: 'contact',
        city: 'city',
        units: 'units',
        kilograms: {
          field: 'kilograms',
          callback: (value) => {
            return this.excelFormat(value);
          },
        },
        created_at: 'created_at',
        route: 'route',
        refrigerated: 'refrigerated',
        fragile: 'fragile',
        route_rate: 'route_rate',
        price: {
          field: 'price',
          callback: (value) => {
            return this.excelFormat(value);
          },
        },
        pickup: 'pickup',
        delivery_type: 'delivery_type',
        status: 'status',
        lastmile: 'lastmile',
        date: 'date',
        month: 'month',
        year: 'year',
        multidelivery: 'multidelivery',
        pickup_discount: 'pickup_discount'
      }"
      :data="pivotData">
      <b-button title="Exporta dades" icon-left="download">Exporta</b-button>
    </download-excel>
    <b-loading
        :is-full-page="true"
        v-model="isLoading"
        :can-cancel="false"
      ></b-loading>
    <!-- <pre>
      {{ pivotData }}
    </pre> -->
  </div>
</template>

<script>
import service from '@/service/index'
// import sumBy from 'lodash/sumBy'
import moment from 'moment'
import configPivot from '@/service/configStatsOrder'
import sortBy from 'lodash/sortBy'
import { format } from '@/helpers/excelFormatter'
import { mapState } from 'pinia'
import { useMainStore } from '@/stores/main.js'
import PivotViews from '@/components/PivotViews.vue'
import pivotViewsMixin from '@/mixins/pivotViewsMixin.js'
import { ownerQuery } from '@/domain/ordersReport'

moment.locale('ca')

export default {
  name: 'OrdersPivot',
  components: { PivotViews },
  mixins: [pivotViewsMixin],
  emits: ['loaded'],
  props: {
    year: {
      type: Number,
      default: 0
    },
    month: {
      type: Number,
      default: 0
    },
    // the «Sòcia» filter, null = every member (issues/471)
    owner: {
      type: Object,
      default: null
    }
  },
  data () {
    return {
      orders: [],
      pivotData: [],
      pivotEmpty: false,
      isLoading: false,
      pivotIdentifier: 'orders-pivot'
    }
  },
  computed: {
    ...mapState(useMainStore, ["userName", "user"]),
  },
  watch: {
    year: function (newVal, oldVal) {
      this.getData()
    },
    month: function (newVal, oldVal) {
      this.getData()
    },
    owner: function (newVal, oldVal) {
      if ((newVal && newVal.id) !== (oldVal && oldVal.id)) this.getData()
    }
  },
  mounted () {
    this.getData()
  },
  methods: {
    async getData () {
      // both filters are needed for the query (issues/043)
      if (!this.year || !this.month) return
      this.isLoading = true
      const qYear = this.year.id === 0 ? '' : `&year=${this.year.year}`
      const qMonth = this.month.id === 0 ? '' : `&month=${this.month.month}`
      this.orders = (await service({ requiresAuth: true }).get(`orders/infoall?_limit=-1${qYear}${qMonth}${ownerQuery(this.owner)}`)).data      
      this.pivotData = Object.freeze(sortBy(this.orders, ['id'], ['asc']))
      this.pivotEmpty = this.pivotData.length === 0
      // the container was hidden (v-show) if the last filters had no rows: Kendo
      // measured it at 0 px and drew a broken table, so draw once it is shown again
      await this.$nextTick()
      this.$emit('loaded', this.pivotData)
      configPivot.dataSource.data = this.pivotData
      this.initializePivotWithViews('#project-stats', configPivot)
      this.isLoading = false
      
    },
    applyDefaultView() {
      this.selectedViewId = null
      if (this.pivotGridInstance) {
        // Reset to default configuration
        const dataSource = this.pivotGridInstance.dataSource
        const defaultConfig = configPivot.dataSource
        
        dataSource.columns(defaultConfig.columns || [])
        dataSource.rows(defaultConfig.rows || [])
        dataSource.measures(defaultConfig.measures || [])
        // Note: Kendo Pivot Grid doesn't support filters() method
        // dataSource.filters([])
        
        this.selectedViewId = null
      }
    },
    excelFormat(value) {
      return format(this.user, value);
    }
  },
}
</script>
<style>
.card-body{
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--a-line-soft);
}
.is-activity{
  cursor: pointer;
}
.is-total{
  background: var(--a-chip);
  text-transform: capitalize;
}
.auxiliar{
  color:var(--a-muted);
}
.projects-bars{
  margin-bottom: 2rem;
}
.projects-bars progress{
  margin-top: 1rem;
}
.view-button{
  margin-left: 0.5rem;
}
.export-button{
  margin-top: 1rem;
}
</style>
