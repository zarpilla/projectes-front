<template>
  <b-modal v-model="isModalActive" has-modal-card @cancel="cancel">
    <div class="modal-card modal-card-dedication">
      <header class="modal-card-head">
        <p class="modal-card-title">Jornada</p>
      </header>
      <form @submit.prevent="submit">
        <section class="modal-card-body">
          <b-field label="Període" class="datepickers" horizontal>
            <b-datepicker
              v-model="form.from"
              :show-week-number="false"
              :locale="'ca-ES'"
              :first-day-of-week="1"
              icon="calendar-today"
              :editable="true"
              trap-focus
            >
            </b-datepicker>
            <b-datepicker
              v-model="form.to"
              :show-week-number="false"
              :locale="'ca-ES'"
              :first-day-of-week="1"
              icon="calendar-today"
              :editable="true"
              trap-focus
            >
            </b-datepicker>
          </b-field>
          <b-field label="Persona" horizontal>
            <b-autocomplete
              v-model="userNameSearch"
              placeholder="Persona"
              :keep-first="false"
              :open-on-focus="true"
              :data="filteredUsers"
              field="username"
              @select="
                (option) =>
                  (form.users_permissions_user = option ? option.id : null)
              "
              :clearable="false"
              :disabled="true"
            >
            </b-autocomplete>
          </b-field>

          <b-field label="Hores" horizontal message="Hores diaries de treball (el total de la setmana dividit entre 5)">
            <b-input
              :model-value="decimalText(form.hours)"
              placeholder="Hores"
              name="hours"
              required
              @update:model-value="v => fixDecimals('hours', v)"
            />
          </b-field>

          <b-field label="Distribució setmanal" horizontal>
            <weekly-hours-input v-model="form.hoursperday" :hours="form.hours" />
          </b-field>

          <!-- the hours of a full-time day: the entity's, or one of «Hores de
               jornada laboral» when they differ by person (issues/475) -->
          <b-field
            v-if="fullTime.mixed"
            label="Jornada completa"
            horizontal
            message="Les hores d'un dia a jornada completa (100 %) d'aquesta persona. Es configuren a Taules auxiliars › Hores de jornada laboral."
          >
            <b-select v-model="scheduleChoice" expanded aria-label="Jornada completa">
              <option :value="null">Per defecte · {{ hoursText(fullTime.defaultHours) }} h</option>
              <option v-for="s in fullTime.schedules" :key="s.id" :value="s.id">{{ s.name }} · {{ hoursText(s.hours) }} h</option>
            </b-select>
          </b-field>

          <!-- 12 payments (prorated) or 14 (two extra ones), issues/474: shown
               when the entity pays 14 or lets each person choose -->
          <b-field
            v-if="showPayments"
            label="Pagues"
            horizontal
            :message="form.payments === 14 ? 'El salari base és cada una de les 14 pagues: les bestretes mensuals més dues pagues extres (' + extraMonthsText + ').' : 'Les pagues extres prorratejades dins de les 12 bestretes.'"
          >
            <b-select v-model.number="form.payments" expanded aria-label="Pagues">
              <option :value="12">12 pagues (extres prorratejades)</option>
              <option :value="14">14 pagues</option>
            </b-select>
          </b-field>

          <b-field
            label="Salari base (€)"
            horizontal
            :message="'Salari base mensual a jornada completa (si es fessin ' + hoursText(formFullTime) + ' h al dia)' + (form.payments === 14 ? ', cada una de les 14 pagues' : '')"
          >
            <b-input
              :model-value="decimalText(form.monthly_salary)"
              placeholder="Salari base mensual jornada completa (€)"
              name="monthly_salary"
              @update:model-value="v => fixDecimals('monthly_salary', v)"
            />
          </b-field>

          <!-- retribució flexible (issues/480): a part of the base salary
               exempt from IRPF in full or in part; ordinary = as before -->
          <b-field label="Retribució" horizontal>
            <b-radio v-model="form.remuneration" name="remuneration" native-value="ordinaria">
              Retribució ordinària
            </b-radio>
            <b-radio v-model="form.remuneration" name="remuneration" native-value="flexible">
              Retribució flexible
            </b-radio>
          </b-field>

          <b-field
            v-if="form.remuneration === 'flexible'"
            label="Retribució flexible"
            horizontal
            :message="flexibleMessage"
          >
            <b-field label="Import mensual (€)" label-position="on-border">
              <b-input
                :model-value="decimalText(form.flexible_amount)"
                placeholder="Import de retribució flexible (€)"
                name="flexible_amount"
                aria-label="Import de retribució flexible"
                @update:model-value="v => fixDecimals('flexible_amount', v)"
              />
            </b-field>
            <b-field label="% exempt d'IRPF" label-position="on-border">
              <b-input
                :model-value="decimalText(form.pct_flexible_exempt)"
                placeholder="% exempt d'IRPF"
                name="pct_flexible_exempt"
                aria-label="% exempt d'IRPF"
                @update:model-value="v => fixDecimals('pct_flexible_exempt', v)"
              />
            </b-field>
          </b-field>

          <b-field label="Seguretat Social" horizontal>
            <b-radio
              v-model="form.scheme"
              name="name"
              @update:model-value="schemeChanged('autonoma')"
              native-value="autonoma"
            >
              Treballadora Autònoma
            </b-radio>
            <b-radio
              v-model="form.scheme"
              name="name"
              native-value="general"
              @update:model-value="schemeChanged('general')"
            >
              Règim General
            </b-radio>
          </b-field>

          <b-field
            label="Quota (€ / %)"
            horizontal
            message="Quota S.S. mensual soportada per la cooperativa"
          >
            <b-input
              :model-value="decimalText(form.quota)"
              placeholder="Quota fixa €"
              name="quota"
              @update:model-value="v => fixDecimals('quota', v)"
              message="soportada per la cooperativa (€)"
            />
            <b-input
              :model-value="decimalText(form.pct_quota)"
              placeholder="Quota %"
              name="pct_quota"
              @update:model-value="v => fixDecimals('pct_quota', v)"
              message="soportada per la cooperativa (%)"
            />
          </b-field>
          <!-- 
            <b-field label="Quota (%)" horizontal message="Quota S.S. mensual soportada per la cooperativa sobre el salari base">
              <b-input
                v-model="form.pct_quota"
                placeholder="Cuota"
                name="pct_quota"
                @update:model-value="fixDecimals('pct_quota', form.pct_quota)"
                message="soportada per la cooperativa (%)"
              />
            </b-field> -->

          <b-field
            label="% IRPF"
            horizontal
            :message="irpfMessage"
          >
            <b-input
              :model-value="decimalText(form.pct_irpf)"
              placeholder="% IRPF"
              name="pct_irpf"
              @update:model-value="v => fixDecimals('pct_irpf', v)"
            />
          </b-field>

          <b-field
            label="% Altres"
            horizontal
            message="Contingències, atur... Percentatge sobre el salari base mensual"
          >
            <b-input
              :model-value="decimalText(form.pct_other)"
              placeholder="% Altres"
              name="pct_other"
              @update:model-value="v => fixDecimals('pct_other', v)"
            />
          </b-field>

          <b-field
            label="Cost/hora"
            horizontal
            message="Cost soportat per la cooperativa"
            v-if="!isLoading1"
          >
            <div class="readonly-fake cost-by-hour">
              {{ form.costByHour ? formatMoney(form.costByHour) : "" }}
            </div>
            <!-- <b-input
                v-model="form.costByHour"
                placeholder="Cost"
                name="cost"
                :disabled="true"
              /> -->
          </b-field>
        </section>
        <footer class="modal-card-foot">
          <button class="button" type="button" @click="cancel">
            Cancel·la
          </button>
          <button class="button" type="button" @click="trashModal(form)">
            Esborra
          </button>
          <button
            class="button is-primary"
            :disabled="!enabled"
            native-type="submit"
          >
            D'acord
          </button>
        </footer>
      </form>
    </div>
    <!-- <div>
      {{ dedicationObject }}
    </div> -->

    <modal-box
      :is-active="isDeleteModalActive"
      :trash-object-name="trashObjectName"
      @confirm="trashConfirm"
      @cancel="trashCancel"
    />
  </b-modal>
</template>

<script>
import service from "@/service/index";
import { mapState } from "pinia"
import { useMainStore } from "@/stores/main.js";
import ModalBox from "@/components/ModalBox.vue";
import WeeklyHoursInput from "@/components/WeeklyHoursInput.vue";
import moment from "moment";
import { formatMoney } from "@/helpers/format-number";
import { FALLBACK, yearHoursFor } from "@/domain/fullTimeHours.js";
import { periodPayments, newPeriodPayments } from "@/domain/payments.js";
import { annualIrpf, flexibleBase, isFlexible } from "@/domain/flexiblePay.js";

// the Seguretat Social scheme of a new period, until another radio is picked
const DEFAULT_SCHEME = "autonoma";

export default {
  name: "ModalBoxWorkingDay",
  emits: ["cancel", "delete", "submit"],
  components: { ModalBox, WeeklyHoursInput },
  props: {
    isActive: {
      type: Boolean,
      default: false,
    },
    dedicationObject: {
      type: Object,
      default: null,
    },
    users: {
      type: Array,
      default: [],
    },
    quotes: {
      type: Object,
      default: { id: 0 },
    },
    years: {
      type: Array,
      default: [],
    },
    // { defaultHours, mixed, schedules }: Configuració general and
    // «Hores de jornada laboral» (issues/475)
    fullTime: {
      type: Object,
      default: () => ({ defaultHours: FALLBACK, mixed: false, schedules: [] }),
    },
    // { mode: twelve | fourteen | mixed, months }: Configuració general ›
    // «Pagues» (issues/474)
    payments: {
      type: Object,
      default: () => ({ mode: "twelve", months: [6, 12] }),
    },
  },
  data() {
    return {
      isModalActive: false,
      isLoading1: false,
      isLoading2: false,
      hasDedications: false,
      hasActivities: false,
      form: {
        from: null,
        to: null,
        users_permissions_user: null,
        hours: null,
        costByHour: null,
        monthly_salary: null,
        scheme: "",
        quota: 0,
        pct_irpf: 0,
        pct_other: 0,
        hoursperday: "",
        full_time_hours: null,
        work_schedule: null,
        payments: 12,
        remuneration: "ordinaria",
        flexible_amount: null,
        pct_flexible_exempt: null,
      },
      trashObject: null,
      isDeleteModalActive: false,
      userNameSearch: "",
      initializing: true,
      initialCostByHour: null,
      dirty: false
    };
  },
  computed: {
    ...mapState(useMainStore, ["userName"]),
    enabled() {
      return this.form.from && this.form.to;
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
    trashObjectName() {
      if (this.trashObject) {
        return this.trashObject.name;
      }

      return null;
    },
    // the full-time hours of the period being edited (issues/475)
    formFullTime() {
      return Number(this.form.full_time_hours) > 0 ? Number(this.form.full_time_hours) : FALLBACK;
    },
    // the schedule picked, null for the entity's default
    scheduleChoice: {
      get() {
        return this.form.work_schedule || null;
      },
      set(id) {
        const schedule = (this.fullTime.schedules || []).find(s => s.id === id);
        this.form.work_schedule = schedule ? schedule.id : null;
        this.form.full_time_hours = schedule ? Number(schedule.hours) : this.fullTime.defaultHours;
        this.form.costByHour = this.calcCostByHour();
      },
    },
    // a 14-payment period stays editable when the entity went back to 12
    showPayments() {
      return (this.payments && this.payments.mode !== "twelve") || this.form.payments === 14;
    },
    extraMonthsText() {
      const names = ["gener", "febrer", "març", "abril", "maig", "juny", "juliol", "agost", "setembre", "octubre", "novembre", "desembre"];
      return ((this.payments && this.payments.months) || [6, 12]).map(m => names[m - 1]).join(" i ");
    },
    // the flexible part of each payment and the year's IRPF (issues/480)
    flexibleMessage() {
      const { payments } = annualIrpf(this.form);
      const base = flexibleBase(this.form);
      const each = payments === 14 && base ? ` (${formatMoney(base)} a cada una de les 14 pagues)` : "";
      return "Part del salari base exempta d'IRPF del tot o en part: no redueix el salari brut ni la base de la Seguretat Social, només la retribució subjecta a IRPF" + each + ".";
    },
    irpfMessage() {
      if (!isFlexible(this.form) || !Number(this.form.pct_irpf)) return "Percentatge sobre el salari base mensual";
      const year = annualIrpf(this.form);
      return `Percentatge sobre el salari base mensual. Amb la retribució flexible, a jornada completa: ${formatMoney(year.perPayment)} per paga, ${formatMoney(year.flexible)} l'any (ordinària: ${formatMoney(year.ordinary)}).`;
    },
    costByHourDisplay() {
      return this.form.costByHour.toFixed(2);
    },
  },
  watch: {
    isActive(newValue) {
      if (newValue && !this.isModalActive) {
        this.isModalActive = newValue;
        this.show();
      } else if (!newValue && !this.isModalActive) {
        this.isModalActive = newValue;
        this.cancel();
      } else {
        this.isModalActive = newValue;
      }
    },
    dedicationObject(newValue) {},
    // 12 or 14 payments change the cost per hour (issues/474)
    "form.payments"() {
      if (!this.initializing) this.form.costByHour = this.calcCostByHour();
    },
    form: {
      handler(newVal, oldVal) {        
        this.dirty = true;
      },
      deep: true
    }
  },
  methods: {
    formatMoney,
    calcCostByHour() {
      const yyyy = moment(this.form.from).format("YYYY");
      const year = this.years.find((y) => y.year.toString() === yyyy);
      // the year's hours are those of the default full-time day: a period of
      // another one has them in proportion, as the API (issues/475)
      const hours = yearHoursFor(year && year.working_hours ? year.working_hours : 1764, { full_time_hours: this.formFullTime }, this.fullTime.defaultHours);
      const quota = this.form.quota ? this.form.quota : 0;
      const pct_quota = this.form.pct_quota
        ? (this.form.pct_quota * this.form.monthly_salary) / 100
        : 0;
      // the salary and its percentage quota 12 or 14 times, the fixed quota
      // monthly: 12 (issues/474, as the API's dedication-cost)
      const n = periodPayments(this.form);
      const yearly = (parseFloat(this.form.monthly_salary) + parseFloat(pct_quota)) * n + parseFloat(quota) * 12;
      const costByHour = yearly / hours;
      this.form.costByHour = costByHour;
      return costByHour
    },
    show() {
      this.isLoading1 = true;
      this.isLoading2 = true;
      this.initializing = true;

      if (this.dedicationObject) {
        this.initialCostByHour = this.dedicationObject._dedication.costByHour;

        this.form.id = this.dedicationObject._dedication.id;
        this.form.from = this.dedicationObject._dedication.from
          ? moment(
              this.dedicationObject._dedication.from,
              "YYYY-MM-DD"
            ).toDate()
          : null;
        this.form.to = this.dedicationObject._dedication.to
          ? moment(this.dedicationObject._dedication.to, "YYYY-MM-DD").toDate()
          : null;
        this.form.costByHour = this.dedicationObject._dedication.costByHour;
        this.form.monthly_salary =
          this.dedicationObject._dedication.monthly_salary;
        this.form.costByHour = (this.form.monthly_salary * 12) / 1864;
        this.form.hours = this.dedicationObject._dedication.hours;
        this.form.users_permissions_user = this.dedicationObject._dedication
          .users_permissions_user
          ? this.dedicationObject._dedication.users_permissions_user.id
          : null;
        this.userNameSearch = this.dedicationObject._dedication
          .users_permissions_user
          ? this.dedicationObject._dedication.users_permissions_user.username
          : "";
        this.form.scheme = this.dedicationObject._dedication.scheme;
        this.form.quota = this.dedicationObject._dedication.quota;
        this.form.pct_quota = this.dedicationObject._dedication.pct_quota;
        this.form.pct_irpf = this.dedicationObject._dedication.pct_irpf;
        this.form.pct_other = this.dedicationObject._dedication.pct_other;
        this.form.hoursperday = this.dedicationObject._dedication.hoursperday;
        // a new period from the person's row or dragged on the chart comes
        // here without an id: the entity's full-time day and payments
        const isNew = !this.dedicationObject._dedication.id;
        // saved before issues/475: none, 8 h
        this.form.full_time_hours = isNew
          ? this.fullTime.defaultHours
          : this.dedicationObject._dedication.full_time_hours || FALLBACK;
        const schedule = this.dedicationObject._dedication.work_schedule;
        this.form.work_schedule = schedule ? (schedule.id || schedule) : null;
        // saved before issues/474: none, 12
        this.form.payments = isNew ? newPeriodPayments(this.payments) : periodPayments(this.dedicationObject._dedication);
        // saved before issues/480: none, ordinary
        this.form.remuneration = this.dedicationObject._dedication.remuneration === "flexible" ? "flexible" : "ordinaria";
        this.form.flexible_amount = this.dedicationObject._dedication.flexible_amount ?? null;
        this.form.pct_flexible_exempt = this.dedicationObject._dedication.pct_flexible_exempt ?? null;
      } else {
        this.form.from = null;
        this.form.to = null;
        this.form.users_permissions_user = null;
        this.form.hours = 0;
        this.form.costByHour = 0;
        this.form.monthly_salary = 0;
        this.form.scheme = DEFAULT_SCHEME;
        this.form.quota = 0;
        this.form.pct_quota = 0;
        this.form.pct_irpf = 0;
        this.form.pct_other = 0;
        this.form.id = 0;
        this.form.hoursperday = "";
        // a new period: the entity's full-time day (issues/475)
        this.form.full_time_hours = this.fullTime.defaultHours;
        this.form.work_schedule = null;
        this.form.payments = newPeriodPayments(this.payments);
        this.form.remuneration = "ordinaria";
        this.form.flexible_amount = null;
        this.form.pct_flexible_exempt = null;
      }

      this.initializing = false;
      // a new period (from the person's row or dragged on the chart) came without
      // a scheme and was saved with NULL unless a radio was clicked (issues/300):
      // the default one, with its quotas, as clicking it does
      if (!this.form.id && !this.form.scheme) {
        this.form.scheme = DEFAULT_SCHEME;
        this.setQuotes(DEFAULT_SCHEME);
      }
      this.form.costByHour = this.calcCostByHour();
      this.isLoading1 = false;
      setTimeout(() => this.dirty = false, 100)
    },
    cancel() {
      this.isModalActive = false;
      this.$emit("cancel");
    },
    submit() {
      if (!this.dirty) {
        this.cancel()
        return
      }
      // the API refuses them too: a period ending before it starts, or with
      // negative hours, was saved and counted everywhere (issues/225)
      const periodError = this.periodError();
      if (periodError) {
        this.$buefy.toast.open({ message: periodError, type: "is-danger" });
        return;
      }
      if (!this.validateHousPerDay()) {
        this.$buefy.toast.open({
          message: "La suma de les hores diàries no coincideix amb les hores totals o el format és incorrecte",
          type: "is-danger",
        });
        return;
      }
      // this.form.id = this.dedicationObject.id
      this.form._dedication = this.dedicationObject._dedication;
      this.form.costByHour = this.calcCostByHour();
      // a copy: the parent formats the dates as strings before saving, which
      // the datepickers bound to this.form can't render (issues/008)
      this.$emit("submit", { ...this.form });
    },
    trashModal(trashObject) {
      this.trashObject = trashObject;
      this.isDeleteModalActive = true;
    },
    trashCancel() {
      this.isDeleteModalActive = false;
    },
    async trashConfirm() {
      this.isDeleteModalActive = false;
      this.isModalActive = true;
      this.$emit("delete", this.form);
    },
    // decimal comma on screen, a dot in the form and the API, as Cost/hora
    // shows it (issues/257)
    hoursText(value) {
      return String(Number(value) || 0).replace(".", ",");
    },
    decimalText(value) {
      return value === null || value === undefined ? value : String(value).replace(".", ",");
    },
    fixDecimals(field, value) {
      this.form[field] = value && value.toString().includes(",") ? value.toString().replace(",", ".") : value;
      this.form.costByHour = this.calcCostByHour();
      // this.isLoading1 = true
      //setTimeout(() => this.isLoading1 = false, 50)
      // if (this.field === 'monthly_salary') {
      //   this.form.costByHour = value * 12 /1864
      // }
    },
    schemeChanged(newSchema) {
      this.setQuotes(newSchema);
    },
    setQuotes(scheme) {
      if (this.quotes && this.quotes.id && !this.initializing) {
        this.form.quota = this.quotes[`${scheme}_quota`];
        this.form.pct_quota = this.quotes[`${scheme}_pct_quota`];
        this.form.pct_irpf = this.quotes[`${scheme}_pct_irpf`];
        this.form.pct_other = this.quotes[`${scheme}_pct_other`];
        const monthly_salary = this.form.monthly_salary;
        this.form.monthly_salary = 0;
        this.form.monthly_salary = monthly_salary;
        this.form.costByHour = this.calcCostByHour();
      }
    },
    periodError() {
      if (!this.form.from || !this.form.to) {
        return "Cal indicar l'inici i el final del període";
      }
      // retribució flexible (issues/480), as the API refuses it
      if (this.form.remuneration === "flexible") {
        const amount = this.form.flexible_amount;
        if (amount !== null && amount !== undefined && amount !== "" && !(Number(amount) >= 0)) {
          return "L'import de retribució flexible ha de ser 0 o més";
        }
        const exempt = this.form.pct_flexible_exempt;
        if (exempt !== null && exempt !== undefined && exempt !== "" && !(Number(exempt) >= 0 && Number(exempt) <= 100)) {
          return "El % exempt d'IRPF ha de ser entre 0 i 100";
        }
      }
      if (moment(this.form.to).format("YYYY-MM-DD") < moment(this.form.from).format("YYYY-MM-DD")) {
        return "El final del període no pot ser anterior a l'inici";
      }
      const hours = this.form.hours;
      if (hours !== null && hours !== undefined && hours !== "" && !(Number(hours) >= 0)) {
        return "Les hores han de ser 0 o més";
      }
      return null;
    },
    validateHousPerDay() {
      if (!this.form.hoursperday) {
        return true;
      }
      const hoursperday = this.form.hoursperday.split(",");
      if (hoursperday.length !== 7) {
        return false;
      }
      const sum = hoursperday.reduce((acc, curr) => {
        return acc + parseFloat(curr);
      }, 0);
      // to the hundredth: 4+4+4+4+5.1 is 21.1 but 4.22 × 5 is 21.099999… (issues/300)
      return Math.round(sum * 100) === Math.round(Number(this.form.hours) * 5 * 100);
    }
  },
};
</script>
<style>
.modal-card-dedication .field:not(:last-child) {
  margin-bottom: 1rem;
}
.modal-card-dedication .datepickers .field {
  margin-bottom: 0;
}
.modal-card-dedication .modal-card-body {
  max-height: calc(100vh - 200px);
}
</style>
