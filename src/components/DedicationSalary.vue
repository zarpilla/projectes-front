<template>
  <!-- Redesign A: the year's figures as KPIs, then a month table with the payroll
       state and its actions -->
  <div class="salary-view">
    <b-loading
      :is-full-page="true"
      v-if="user"
      v-model="isLoading"
      :can-cancel="false"
    ></b-loading>

    <div class="notification is-warning is-light" v-if="warn">
      Abans de consultar les nòmines cal definir la
      <router-link to="/jornada">jornada laboral</router-link> de tot l'any.
    </div>

    <div v-if="!isLoading && !warn" class="doc-kpis">
      <div v-for="(value, key) in summary" :key="key" class="doc-kpi">
        <span>{{ key }}</span>
        <b>{{ hours(value, /saldo/i.test(key)) }}</b>
      </div>
      <div class="doc-kpi">
        <span>Salari total</span>
        <b>{{ salary(xsalary) }}</b>
      </div>
    </div>

    <!-- without the working day there is nothing to pay yet (issues/128) -->
    <section v-if="!isLoading && !warn" class="a-box list-box">
      <header class="box-head">
        <h2>Nòmines per mes</h2>
        <span class="box-hint">Hores treballades (amb les vacances i els festius personals, com a la nòmina) i teòriques, saldo i salari de cada mes</span>
      </header>
      <div class="table-wrap">
        <table class="table is-fullwidth salary-table">
          <thead>
            <tr>
              <th scope="col">Mes</th>
              <!-- payroll hours: the registered ones plus the vacation and
                   personal festives; Saldo d'hores and Hores anuals call
                   «Hores treballades» the registered ones only (issues/273) -->
              <th scope="col" class="has-text-right" title="Hores registrades més les vacances i els festius personals">Treballades + vacances</th>
              <th scope="col" class="has-text-right">Teòriques</th>
              <th scope="col" class="has-text-right">Saldo</th>
              <th scope="col" class="has-text-right">Saldo acumulat</th>
              <th scope="col" class="has-text-right">Salari</th>
              <th scope="col">Nòmina</th>
              <th scope="col"><span class="is-sr-only">Accions</span></th>
            </tr>
          </thead>
          <tbody>
            <!-- a month's advance, and after June and December the extra
                 payment of a 14-payment period (issues/474) -->
            <tr v-for="row in salaryRows" :key="row.key + (row.extra ? '-extra' : '')" :class="{ 'is-extra': row.extra }">
              <th scope="row" class="month-name">
                {{ monthName(row.key) }}
                <small v-if="row.extra" class="extra-label">Paga extra</small>
              </th>
              <template v-if="!row.extra">
                <td class="has-text-right">{{ hours(row.value.worked) }}</td>
                <td class="has-text-right">{{ hours(row.value.theoricHours) }}</td>
                <td class="has-text-right" :class="'has-text-' + sign(row.value.balance)">{{ hours(row.value.balance, true) }}</td>
                <td class="has-text-right" :class="'has-text-' + sign(row.value.balanceTotal)">{{ hours(row.value.balanceTotal, true) }}</td>
              </template>
              <td v-else colspan="4" class="has-text-muted extra-hint">Meritada de {{ accrualText(row.key) }}</td>
              <td class="has-text-right">
                {{ salary(row.amount) }}
                <template v-if="payrollDiffers(row)">
                  <small class="has-text-muted"> teòric</small>
                  <br />
                  <span class="has-text-danger">{{ salary(payrollOf(row.key, row.extra).total_base) }} <small>a la nòmina</small></span>
                </template>
              </td>
              <td>
                <span v-if="!payrollOf(row.key, row.extra)" class="tag">Sense nòmina</span>
                <span v-else-if="payrollOf(row.key, row.extra).paid" class="tag is-success is-light">Pagada</span>
                <span v-else-if="isPaidInPart(payrollOf(row.key, row.extra))" class="tag is-info is-light" title="Té pagaments parcials: «Paga» hi afegeix el que falta">Pagada en part</span>
                <span v-else class="tag is-warning is-light">Per pagar</span>
              </td>
              <td>
                <div class="row-actions">
                  <b-button
                    v-if="!payrollOf(row.key, row.extra)"
                    size="is-small"
                    type="is-primary"
                    icon-left="plus"
                    @click="createPayroll(row.key, row.amount.toFixed(2), row.extra)"
                  >Crea</b-button>
                  <b-button
                    v-if="payrollOf(row.key, row.extra) && !payrollOf(row.key, row.extra).paid"
                    size="is-small"
                    type="is-primary"
                    @click="payPayroll(row.key, row.extra)"
                  >Paga</b-button>
                  <b-button
                    v-if="payrollOf(row.key, row.extra)"
                    size="is-small"
                    icon-left="eye"
                    title="Mostra la nòmina"
                    aria-label="Mostra la nòmina"
                    @click="viewPayroll(row.key, row.extra)"
                  />
                  <b-button
                    v-if="payrollOf(row.key, row.extra)"
                    size="is-small"
                    icon-left="trash-can"
                    title="Esborra la nòmina"
                    aria-label="Esborra la nòmina"
                    @click="deletePayroll(row.key, payrollDiffers(row), row.extra)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script>
import service from "@/service/index";
// import uniq from 'lodash/uniq'
// import map from 'lodash/map'
import sumBy from "lodash/sumBy";
import moment from "moment";
import { countedFestiveOn, festivesBetween, periodHours } from "@/domain/workdayLog.js";
import { isSalaryDay, periodMonthlySalary, extraPay } from "@/domain/payrollSalary.js";
import { flexiblePayroll } from "@/domain/flexiblePay.js";
import { paymentsSettings, periodPayments, accrualMonths } from "@/domain/payments.js";
import { periodFullTime } from "@/domain/fullTimeHours.js";

const WORKED_LABEL = "Total hores treballades + vacances";
import { startLoad } from "@/domain/latestLoad.js";
import { isPaidInPart } from "@/domain/partialPayments.js";
import { formatNumber, formatMoney, sign } from "@/helpers/format-number";

moment.locale("ca");

export default {
  name: "DedicationSalary",
  components: {},
  props: {
    user: {
      type: Number,
      default: null
    },
    year: {
      type: Number,
      default: null
    },
    // the «Mes» filter: only that month's row; the KPIs stay the year's (issues/449)
    month: {
      type: Number,
      default: null
    }
  },
  data() {
    return {
      activities: [],
      isLoading: false,
      distinctDays: [],
      distinctDaysObj: [],
      distinctTotals: [],
      distinctUsers: [],
      distinctUsersObj: [],
      hoursTotal: 0,
      dailyDedications: [],
      dates: [],
      summary: {},
      months: {},
      monthsDb: [],
      yearsDb: [],
      payrolls: [],
      // the extra payments of the year by month, { 6: 2000 } (issues/474)
      extras: {},
      paymentsSettings: { mode: "twelve", months: [6, 12] },
      warn: false
    };
  },
  computed: {
    // each month's advance, then the extra payment of an extra month (issues/474)
    salaryRows() {
      const rows = [];
      const keys = Object.keys(this.shownMonths).sort((a, b) => Number(a) - Number(b));
      for (const key of keys) {
        const value = this.shownMonths[key];
        rows.push({ key, value, extra: false, amount: value.theoricDays ? value.dailySalary / value.theoricDays : 0 });
        if (this.extras[key]) rows.push({ key, extra: true, amount: this.extras[key] });
      }
      return rows;
    },
    shownMonths() {
      if (!this.month) return this.months;
      const key = String(this.month);
      return this.months[key] ? { [key]: this.months[key] } : {};
    },
    trashObjectName() {
      if (this.trashObject) {
        return this.trashObject.name;
      }

      return null;
    },
    xsalary() {
      const sal = [];
      for (var i in this.months) {
        const m = this.months[i];
        sal.push(m);
      }
      const extras = Object.values(this.extras).reduce((a, v) => a + v, 0);
      return sumBy(sal, s => (s.theoricDays ? s.dailySalary / s.theoricDays : 0)) + extras;
    }
  },
  watch: {
    user: function(newVal, oldVal) {
      this.getActivities();
    },
    year: function(newVal, oldVal) {
      this.getActivities();
    }
  },
  mounted() {
    this.getActivities();
  },
  methods: {
    isPaidInPart,
    // the payroll saved for the month has another base than the theoretical salary
    payrollDiffers(row) {
      const payroll = this.payrollOf(row.key, row.extra);
      return !!payroll && Number(row.amount).toFixed(2) !== Number(payroll.total_base).toFixed(2);
    },
    // the months an extra payment accrues: «gener a juny» (since the other extra one)
    accrualText(key) {
      const end = Number(key);
      const from = ((end - accrualMonths(end, this.paymentsSettings.months) + 12) % 12) + 1;
      return `${this.monthName(from).toLowerCase()} a ${this.monthName(end).toLowerCase()}`;
    },
    sign,
    monthName(key) {
      const names = ["Gener", "Febrer", "Març", "Abril", "Maig", "Juny", "Juliol", "Agost", "Setembre", "Octubre", "Novembre", "Desembre"];
      return names[Number(key) - 1] || key;
    },
    // hours in Catalan format; balances with their sign
    hours(value, signed = false) {
      const number = Number(value) || 0;
      return (signed && number > 0 ? "+" : "") + formatNumber(number, 2, 2) + " h";
    },
    // a month with no theoretical days gives no salary figure (was "NaN €")
    salary(value) {
      return Number.isFinite(Number(value)) ? formatMoney(value) : "—";
    },
    async getActivities() {
      // only the last of overlapping loads may write (issues/219)
      const isStale = startLoad(this);
      this.months = {};
      this.payrolls = [];

      // nothing to show without a year and a person: no spinner left on (issues/078)
      if (!this.year || !this.user) {
        this.summary = {};
        this.isLoading = false;
        return;
      }
      this.isLoading = true;

      const from = moment(this.year, "YYYY")
        .startOf("year")
        .format("YYYY-MM-DD");
      const to = moment(this.year, "YYYY")
        .endOf("year")
        .format("YYYY-MM-DD");

      const query = `activities/total-by-day?_where[date_gte]=${from}&_where[date_lte]=${to}&_where[users_permissions_user.id]=${this.user}&_limit=-1`;

      const payrolls = (
        await service({ requiresAuth: true }).get(
          `payrolls?_limit=-1&_where[users_permissions_user.id]=${this.user}`
        )
      ).data;
      if (isStale()) {
        return;
      }
      this.payrolls = payrolls;

      if (this.monthsDb.length === 0) {
        this.monthsDb = (
          await service({ requiresAuth: true, cached: true }).get("months")
        ).data;
      }
      if (this.yearsDb.length === 0) {
        this.yearsDb = (
          await service({ requiresAuth: true, cached: true }).get("years")
        ).data;
      }

      const loadedActivities = (await service({ requiresAuth: true }).get(query))
        .data;

      const festives = (
        await service({ requiresAuth: true }).get(festivesBetween(from, to))
      ).data.filter(
        f =>
          f.users_permissions_user === null ||
          f.users_permissions_user.id === this.user
      );

      const dailyDedications = (
        await service({ requiresAuth: true }).get(
          `daily-dedications?_limit=-1&_where[users_permissions_user.id]=${this.user}`
        )
      ).data;
      // the months of the extra payments (issues/474)
      const me = (await service({ requiresAuth: true, cached: true }).get("me").catch(() => ({ data: null }))).data;
      if (isStale()) {
        return;
      }

      // everything is built for this load only, then shown at once
      const months = {};
      const summary = {};
      let warn = false;
      var allDates = this.enumerateDaysBetweenDates();
      var balance = 0;
      var balanceToday = 0;
      var balanceTotal = 0;
      var totalWorkedHours = 0;
      var dates = [];
      var laborableDays = 0;
      var salary = 0;
      var theoricHoursTotal = 0;
      allDates.forEach(d => {
        const date = moment(d).format("YYYY-MM-DD");
        const displayDate = moment(d).format("ddd DD/MM/YYYY");
        const week = moment(d).week();
        const month = moment(d).format("M");
        const dailyDedication = dailyDedications.find(
          dd => date >= dd.from && date <= dd.to
        );

        if (!dailyDedication) {
          warn = true;
        }
        const activities = loadedActivities.filter(a => a.date === date);
        // the holiday for everyone before a personal day (issues/246), as the
        // payrolls of Persones › «Crear bestretes» (issues/290)
        const festive = countedFestiveOn(date, festives);
        // the period's weekly distribution, as Saldo d'hores (issues/238)
        const dayHours = periodHours(dailyDedication, date);

        const theoricHours =
          (!festive ||
            (festive &&
              festive.users_permissions_user &&
              festive.users_permissions_user.id)) &&
          dailyDedication
            ? dayHours
            : 0;

        const workedHours =
          sumBy(activities, "hours") +
          (festive &&
          festive.users_permissions_user &&
          festive.users_permissions_user.id
            ? theoricHours
            : 0);
        const dateDescription = festive
          ? festive.festive_type
            ? festive.festive_type.name
            : "FESTIU"
          : "";

        theoricHoursTotal += theoricHours;
        if (!months[month]) {
          months[month] = {
            theoricHours: 0,
            theoricDays: 0,
            worked: 0,
            balance: 0,
            balanceTotal: 0,
            theoricRatio: 0,
            fullTimeHours: 0,
            dailySalary: 0
          };
        }
        months[month].theoricHours += theoricHours;

        if (isSalaryDay(dailyDedication, date, festive)) {
          laborableDays++;
          months[month].theoricDays += 1;
          // each day at its own period's salary, so a month where the
          // period changes is split by days (it took the last day's salary
          // for the whole month, issues/264); a period pays the share of a
          // full week, weekly hours / 40 (it paid each day's hours / 8, so a
          // distribution overpaid, issues/290). Rule in payrollSalary.js,
          // the same as the backend's «Crear bestretes».
          months[month].dailySalary += periodMonthlySalary(dailyDedication);
          // the full-time hours of that day, its period's (issues/475)
          months[month].fullTimeHours += periodFullTime(dailyDedication);
        }

        // the share of a full-time day: 7 h on a 7 h day is 100 % (it was / 8, issues/475)
        months[month].theoricRatio =
          months[month].theoricHours / months[month].fullTimeHours;

        months[month].worked += workedHours;
        months[month].balance =
          months[month].worked - months[month].theoricHours;

        totalWorkedHours += workedHours;
        balance += workedHours - theoricHours;
        if (moment(d).isBefore(moment())) {
          balanceToday += workedHours - theoricHours;
        }
        dates.push({
          date: displayDate,
          dateDescription: dateDescription,
          week: week,
          theoricHours: theoricHours,
          workedHours: workedHours,
          totalWorkedHours: totalWorkedHours,
          balance: balance,
          balanceTotal: balanceTotal,
          balanceToday: balanceToday,
          costByHour: dailyDedication ? dailyDedication.costByHour : 0,
          costByDay: dailyDedication
            ? dailyDedication.costByHour * workedHours
            : 0,
          error: dailyDedication === null
        });
        if (dailyDedication) {
          salary += dailyDedication.costByHour * workedHours;
        }
      });
      dates.reverse();
      for (var m in months) {
        if (parseInt(m) === 1) {
          months[m].balanceTotal += months[m].balance;
        } else {
          months[m].balanceTotal +=
            months[parseInt(m) - 1].balanceTotal + months[m].balance;
        }
      }
      summary[
        "Total hores anuals laborables teòriques"
      ] = theoricHoursTotal.toFixed(2);
      // it adds the vacation and personal festives (what the payroll pays):
      // not the «Hores treballades» of Saldo d'hores (issues/273)
      summary[WORKED_LABEL] = dates[0].totalWorkedHours.toFixed(2);
      summary["Saldo hores anual"] = dates[0].balance.toFixed(2);
      summary["Saldo hores avui"] = dates[0].balanceToday.toFixed(2);

      this.activities = loadedActivities;
      this.dailyDedications = dailyDedications;
      this.warn = warn;
      this.dates = dates;
      this.months = months;
      // the extra payments: only with a period of 14 payments, each accrued
      // over the 6 months up to its month (issues/474)
      this.paymentsSettings = paymentsSettings(me);
      const extras = {};
      if (dailyDedications.some(dd => periodPayments(dd) === 14)) {
        for (const m of this.paymentsSettings.months) {
          const amount = Math.round(extraPay(this.year, m, dailyDedications, this.paymentsSettings.months) * 100) / 100;
          if (amount > 0) extras[String(m)] = amount;
        }
      }
      this.extras = extras;
      this.summary = summary;
      this.isLoading = false;
    },
    enumerateDaysBetweenDates() {
      var dates = [];
      var currDate = moment(this.year, "YYYY").startOf("year");
      const endOfYear = moment(this.year, "YYYY").endOf("year");
      // var lastDate =
      //   endOfYear.diff(moment()) < 0
      //     ? moment(this.year, "YYYY").endOf("year")
      //     : moment().endOf("year");
      // var lastDate = moment()
      dates.push(currDate.clone().toDate());
      while (currDate.add(1, "days").diff(endOfYear) < 0) {
        dates.push(currDate.clone().toDate());
      }
      return dates;
    },
    // the month's advance, or its extra payment (issues/474); rows saved before
    // have no flag: monthly
    payrollOf(month, extra = false) {
      const m = this.monthsDb.find(m => m.month === parseInt(month));
      const y = this.yearsDb.find(y => y.year === parseInt(this.year));
      if (!m || !y) return undefined;
      return this.payrolls.find(
        p =>
          p.year && p.year.id === y.id &&
          p.month && p.month.id === m.id &&
          !!p.extra === !!extra &&
          p.users_permissions_user &&
          p.users_permissions_user.id === this.user
      );
    },
    hasPayroll(month) {
      return this.payrollOf(month);
    },
    payrollDetail(month) {
      return this.payrollOf(month);
    },
    async createPayroll(month, total, extra = false) {
      const m = this.monthsDb.find(m => m.month === parseInt(month));
      const y = this.yearsDb.find(y => y.year === parseInt(this.year));

      const emitted = moment(`${y.year}-${m.month}-01`, "YYYY-MM-DD")
        .endOf("month")
        .format("YYYY-MM-DD");

      // an extra payment after its 14-payment period ended takes that period's rates
      const dailyDedication = this.dailyDedications.find(
        dd => emitted >= dd.from && emitted <= dd.to
      ) || (extra ? [...this.dailyDedications].filter(dd => periodPayments(dd) === 14).sort((a, b) => (a.to < b.to ? 1 : -1))[0] : null);

      const payroll = {
        month: m.id,
        extra: !!extra,
        year: y.id,
        users_permissions_user: this.user,
        total_base: total,
        total: total,
        total_irpf: 0,
        total_vat: 0,
        paid: false,
        emitted: emitted,
        net_base: 0,
        net_date: emitted,
        // an extra payment carries no fixed quota: it's monthly (issues/474)
        ss_base: dailyDedication.pct_quota
          ? (total * dailyDedication.pct_quota) / 100
          : extra ? 0 : dailyDedication.quota,
        ss_date: moment(`${y.year}-${m.month}-01`, "YYYY-MM-DD")
          .add(1, "month")
          .endOf("month")
          .format("YYYY-MM-DD"), // mes següent vençut
        irpf_base: dailyDedication.pct_irpf
          ? (total * dailyDedication.pct_irpf) / 100
          : 0,
        irpf_date: moment(`${y.year}-${m.month}-01`, "YYYY-MM-DD")
          .endOf("quarter")
          .add(20, "day")
          .format("YYYY-MM-DD"),
        other_base: dailyDedication.pct_other
          ? (total * dailyDedication.pct_other) / 100
          : 0,
        other_date: moment(`${y.year}-${m.month}-01`, "YYYY-MM-DD")
          .add(1, "month")
          .endOf("month")
          .format("YYYY-MM-DD")
      };
      // «Retribució flexible» (issues/480): its part pays less IRPF; an
      // ordinary period's advance stays as it was
      const flexible = flexiblePayroll(total, dailyDedication);
      if (flexible) Object.assign(payroll, flexible);

      payroll.net_base =
        parseFloat(payroll.total) -
        parseFloat(payroll.irpf_base) -
        parseFloat(payroll.other_base);
      payroll.total =
        parseFloat(payroll.total) + parseFloat(payroll.ss_base || 0);

      await service({ requiresAuth: true }).post("payrolls", payroll);

      await this.updatePayrolls();
    },
    async viewPayroll(month, extra = false) {
      const payroll = month ? this.payrollOf(month, extra) : null;
      if (payroll) {
        let routeData = this.$router.resolve({
          name: "document.edit",
          params: { id: payroll.id, type: "payrolls" }
        });
        window.open(routeData.href, "_blank");
      }
    },
    async payPayroll(month, extra = false) {
      const payroll = this.payrollOf(month, extra);
      await service({ requiresAuth: true }).put(`payrolls/${payroll.id}`, {
        paid: true,
        paid_date: payroll.net_date || payroll.emitted
      });
      await this.updatePayrolls();
    },
    async deletePayroll(month, warn, extra = false) {
      if (warn) {
        this.$buefy.dialog.confirm({
          message:
            "La nòmina es va modificar manualment. Estàs segura d'esborrar-la?",
          onConfirm: () => this.proceedDeletePayroll(month, extra),
          onCancel: () => {
            return false;
          }
        });
      } else {
        this.proceedDeletePayroll(month, extra);
      }
    },

    async proceedDeletePayroll(month, extra = false) {
      const payroll = this.payrollOf(month, extra);
      await service({ requiresAuth: true }).delete(`payrolls/${payroll.id}`);
      await this.updatePayrolls();
    },

    async updatePayrolls() {
      this.payrolls = (
        await service({ requiresAuth: true }).get(
          `payrolls?_limit=-1&_where[users_permissions_user.id]=${this.user}`
        )
      ).data;
    }
  },
};
</script>
<style scoped>
.salary-view .doc-kpis {
  margin-bottom: 1rem;
}
/* the extra payment row (issues/474) */
.salary-view tr.is-extra {
  background: var(--a-bg-soft, rgba(0, 0, 0, 0.02));
}
.salary-view .extra-label {
  display: block;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--a-text-muted, #6b7280);
}
.salary-view .extra-hint {
  font-size: 0.85rem;
}
.salary-table {
  margin: 0;
  font-variant-numeric: tabular-nums;
}
.salary-table td,
.salary-table th {
  vertical-align: middle;
  white-space: nowrap;
}
.salary-table tr > :first-child {
  padding-left: 1.25rem;
}
.salary-table tr > :last-child {
  padding-right: 1.25rem;
}
.salary-table .month-name {
  text-transform: capitalize;
  font-weight: 700;
}
.row-actions {
  display: flex;
  justify-content: flex-end;
  gap: .375rem;
}
.separator {
  margin-right: 0.5rem;
  display: inline-block;
}
.tag-hours {
  cursor: pointer;
}
.day-label {
  cursor: pointer;
}
</style>
<style>
.card-body {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--a-line-soft);
}
.is-activity {
  cursor: pointer;
}
.is-total {
  background: var(--a-chip);
  text-transform: capitalize;
}
.auxiliar {
  color: var(--a-muted);
}
.projects-bars {
  margin-bottom: 2rem;
}
.projects-bars progress {
  margin-top: 1rem;
}
.view-button {
  margin-left: 0.5rem;
}
.is-striped .card-body:nth-child(2n) {
  background: var(--a-thead);
}
</style>
