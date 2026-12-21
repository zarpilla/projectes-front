<template>
  <!-- «Reemborsaments» (issues/510): what the cooperative owes to the people
       who paid its invoices and expenses with their own money, and their
       diets. Ticked ones are marked reimbursed on a date and an account, or
       «dins de la nòmina». -->
  <div class="reimbursements-page tax-page">
    <b-loading :is-full-page="true" v-model="isLoading" :can-cancel="false" />

    <form class="filter-bar" role="search" aria-label="Filtres" @submit.prevent>
      <label class="filter-select">
        <span>Persona</span>
        <b-select v-model="person" aria-label="Persona">
          <option :value="null">Totes</option>
          <option v-for="u in people" :key="u.id" :value="u.id">{{ u.name }}</option>
        </b-select>
      </label>
      <label class="filter-select">
        <span>Estat</span>
        <b-select v-model="state" aria-label="Estat">
          <option value="pending">Pendents</option>
          <option value="reimbursed">Reemborsats</option>
          <option value="all">Tots</option>
        </b-select>
      </label>
      <label class="filter-select">
        <span>Pagat des de</span>
        <b-datepicker v-model="from" :first-day-of-week="1" :locale="'ca-ES'" icon="calendar-today" placeholder="—" editable trap-focus />
      </label>
      <label class="filter-select">
        <span>fins a</span>
        <b-datepicker v-model="to" :first-day-of-week="1" :locale="'ca-ES'" icon="calendar-today" placeholder="—" editable trap-focus />
      </label>
      <b-button size="is-small" @click="lastMonth">Mes passat</b-button>
      <download-excel class="export" name="reemborsaments" :fields="exportFields" :fetch="exportData">
        <b-button size="is-small" icon-left="download">Excel</b-button>
      </download-excel>
    </form>

    <div class="doc-kpis">
      <div class="doc-kpi">
        <span>Pendent de reemborsar</span>
        <b :class="totals.pending ? 'has-text-danger' : ''">{{ money(totals.pending) }}</b>
        <small>{{ totals.pendingCount }} {{ totals.pendingCount === 1 ? "document" : "documents" }}</small>
      </div>
      <div class="doc-kpi">
        <span>Reemborsat</span>
        <b>{{ money(totals.reimbursed) }}</b>
        <small>a la llista</small>
      </div>
      <div class="doc-kpi">
        <span>Persones</span>
        <b>{{ groups.length }}</b>
        <small>a la llista</small>
      </div>
    </div>

    <section v-if="groups.length" class="a-box list-box">
      <header class="box-head">
        <h2>Per persona</h2>
        <span class="box-hint">El que s'ha de retornar a cada persona. Tria'n una per veure'n només els documents.</span>
      </header>
      <div class="table-wrap">
        <table class="table is-fullwidth reimbursement-people">
          <thead>
            <tr>
              <th scope="col">Persona</th>
              <th scope="col" class="has-text-right">Documents</th>
              <th scope="col" class="has-text-right">Pendent</th>
              <th scope="col" class="has-text-right">Reemborsat</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="g in groups" :key="g.user.id" class="is-clickable" @click="person = g.user.id">
              <th scope="row">{{ g.user.name }}</th>
              <td class="has-text-right">{{ g.rows.length }}</td>
              <td class="has-text-right"><b>{{ money(g.pending) }}</b></td>
              <td class="has-text-right">{{ money(g.reimbursed) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <div v-if="checkedRows.length" class="a-box reimburse-bar">
      <span class="reimburse-count">
        {{ checkedRows.length }} {{ checkedRows.length === 1 ? "document" : "documents" }} · <b>{{ money(checkedTotal) }}</b>
      </span>
      <template v-if="checkedPending">
        <b-datepicker v-model="markDate" :max-date="today" :first-day-of-week="1" :locale="'ca-ES'" icon="calendar-today" placeholder="Data" editable trap-focus aria-label="Data del reemborsament" />
        <b-checkbox v-model="inPayroll">Dins de la nòmina</b-checkbox>
        <b-select v-if="!inPayroll" v-model="bankAccount" placeholder="Compte" aria-label="Compte bancari">
          <option :value="null">Compte per defecte</option>
          <option v-for="a in bankAccounts" :key="a.id" :value="a.id">{{ a.name }}</option>
        </b-select>
        <b-button type="is-primary" :loading="saving" :disabled="!markDate" @click="mark">Marcar com a reemborsat</b-button>
      </template>
      <b-button v-else :loading="saving" @click="unmark">Torna'ls a pendents</b-button>
      <b-button type="is-text" @click="checkedRows = []">Treu la selecció</b-button>
    </div>

    <section class="a-box list-box">
      <header class="box-head">
        <h2>Documents</h2>
        <span class="box-hint">Factures i despeses amb «Pagat per», i les dietes. Marca les pendents per reemborsar-les (cada persona surt a Tresoreria en una línia); les reemborsades, per tornar-les a pendents.</span>
      </header>
      <b-table
        v-model:checked-rows="checkedRows"
        :data="rows"
        :paginated="false"
        :striped="false"
        :checkable="true"
        :header-checkable="false"
        :is-row-checkable="isCheckable"
        :custom-is-checked="sameRow"
        default-sort="paid_on"
        class="reimbursement-documents"
      >
        <b-table-column sortable searchable label="Persona" field="user.name" v-slot="props">
          {{ props.row.user.name }}
        </b-table-column>
        <b-table-column sortable label="Tipus" field="kind" v-slot="props">
          {{ kindLabel(props.row) }}
        </b-table-column>
        <b-table-column sortable searchable label="Document" field="code" v-slot="props">
          <router-link :to="props.row.to">{{ props.row.code || "—" }}</router-link>
        </b-table-column>
        <b-table-column sortable searchable label="Proveïdora" field="contact" v-slot="props">
          {{ props.row.contact || "—" }}
        </b-table-column>
        <b-table-column searchable label="Concepte" field="concept" v-slot="props">
          {{ props.row.concept || "" }}
        </b-table-column>
        <b-table-column sortable label="Pagat" field="paid_on" v-slot="props">
          {{ date(props.row.paid_on) }}
        </b-table-column>
        <b-table-column sortable numeric label="Import" field="amount" v-slot="props">
          <b>{{ money(props.row.amount) }}</b>
        </b-table-column>
        <b-table-column sortable label="Estat" field="reimbursed" v-slot="props">
          <span v-if="props.row.reimbursed" class="tag is-success is-light">
            Reemborsat {{ date(props.row.reimbursed_date) }}{{ props.row.reimbursed_in_payroll ? " (nòmina)" : props.row.bank_account ? ` · ${props.row.bank_account.name}` : "" }}
          </span>
          <span v-else-if="props.row.partial" class="tag is-warning is-light" title="Dieta pagada en part: es tanca des de la seva fitxa">Pagada en part</span>
          <span v-else class="tag is-warning is-light">Pendent</span>
        </b-table-column>
        <template #empty>
          <p class="box-empty">No hi ha res {{ state === "reimbursed" ? "reemborsat" : "pendent de reemborsar" }}.</p>
        </template>
      </b-table>
    </section>
  </div>
</template>

<script>
import moment from "moment";
import service from "@/service/index";
import { formatMoney } from "@/helpers/format-number";
import { groupByPerson, markPayload, exportRows, EXPORT_FIELDS, kindLabel, peopleFilter } from "@/domain/reimbursements";

const day = d => (d ? moment(d).format("YYYY-MM-DD") : null);

export default {
  name: "ReimbursementsTable",
  data() {
    const query = (this.$route && this.$route.query) || {};
    return {
      isLoading: false,
      saving: false,
      rows: [],
      users: [],
      bankAccounts: [],
      person: Number(query.persona) || null,
      state: "pending",
      from: null,
      to: null,
      checkedRows: [],
      markDate: new Date(),
      today: new Date(),
      inPayroll: false,
      bankAccount: null,
      exportFields: EXPORT_FIELDS
    };
  },
  computed: {
    // anyone owed something stays in the filter, blocked or hidden too
    people() {
      return peopleFilter(this.users, this.rows);
    },
    groups() {
      return groupByPerson(this.rows);
    },
    totals() {
      const pending = this.rows.filter(r => !r.reimbursed);
      const sum = list => Math.round(list.reduce((s, r) => s + (r.amount || 0), 0) * 100) / 100;
      return {
        pending: sum(pending),
        pendingCount: pending.length,
        reimbursed: sum(this.rows.filter(r => r.reimbursed))
      };
    },
    checkedTotal() {
      return Math.round(this.checkedRows.reduce((s, r) => s + (r.amount || 0), 0) * 100) / 100;
    },
    checkedPending() {
      return this.checkedRows.length > 0 && !this.checkedRows[0].reimbursed;
    },
    filters() {
      return [this.person, this.state, day(this.from), day(this.to)].join("|");
    }
  },
  watch: {
    // a «Reemborsament a <persona>» link of Tresoreria with the tab open
    "$route.query.persona"(value) {
      this.person = Number(value) || null;
    },
    filters() {
      this.checkedRows = [];
      this.load();
    }
  },
  async mounted() {
    await Promise.all([this.loadPeople(), this.load()]);
  },
  methods: {
    kindLabel,
    money(v) {
      return formatMoney(v || 0);
    },
    date(d) {
      return d ? moment(d, "YYYY-MM-DD").format("DD/MM/YYYY") : "—";
    },
    sameRow(a, b) {
      return a.kind === b.kind && a.id === b.id;
    },
    // a selection is all pending or all reimbursed; a diet paid in part is closed from its form
    isCheckable(row) {
      if (row.partial) return false;
      const first = this.checkedRows[0];
      return !first || first.reimbursed === row.reimbursed;
    },
    lastMonth() {
      const start = moment().subtract(1, "month").startOf("month");
      this.from = start.toDate();
      this.to = start.clone().endOf("month").toDate();
    },
    async loadPeople() {
      const api = service({ requiresAuth: true, cached: true });
      const [users, accounts] = await Promise.all([
        api.get("users?_limit=-1").then(r => r.data).catch(() => []),
        api.get("bank-accounts").then(r => r.data).catch(() => [])
      ]);
      this.users = users || [];
      this.bankAccounts = accounts || [];
    },
    query() {
      const params = new URLSearchParams({ state: this.state });
      if (this.person) params.set("user", this.person);
      if (this.from) params.set("from", day(this.from));
      if (this.to) params.set("to", day(this.to));
      return params.toString();
    },
    async load() {
      this.isLoading = true;
      try {
        const { data } = await service({ requiresAuth: true }).get(`treasuries/reimbursements?${this.query()}`);
        this.rows = data || [];
      } catch (err) {
        this.$buefy.snackbar.open({ message: "No s'han pogut carregar els reemborsaments", type: "is-danger", queue: false });
      } finally {
        this.isLoading = false;
      }
    },
    exportData() {
      return exportRows(this.rows);
    },
    async send(path, body, done) {
      this.saving = true;
      try {
        const { data } = await service({ requiresAuth: true }).post(path, body);
        const skipped = (data.skipped || []).length;
        const validated = (data.skipped || []).filter(s => s.reason === "validated").length;
        const why = validated ? ` (${validated} validats a Tresoreria: treu-ne la validació allà)` : "";
        this.$buefy.snackbar.open({
          message: `${done(data.count)}${skipped ? `; ${skipped} no s'han pogut canviar${why}` : ""}`,
          type: skipped ? "is-warning" : "is-success",
          queue: false
        });
        this.checkedRows = [];
        await this.load();
      } catch (err) {
        const message = err && err.response && err.response.data && err.response.data.error && err.response.data.error.message;
        this.$buefy.snackbar.open({ message: message || "Error", type: "is-danger", queue: false });
      } finally {
        this.saving = false;
      }
    },
    mark() {
      const body = markPayload(this.checkedRows, { date: this.markDate, bankAccount: this.bankAccount, inPayroll: this.inPayroll });
      return this.send("treasuries/reimbursements/mark", body, n => `${n} ${n === 1 ? "document reemborsat" : "documents reemborsats"}`);
    },
    unmark() {
      const body = { documents: this.checkedRows.map(r => ({ kind: r.kind, id: r.id })) };
      return this.send("treasuries/reimbursements/unmark", body, n => `${n} ${n === 1 ? "document torna" : "documents tornen"} a pendent`);
    }
  }
};
</script>

<style scoped>
.reimburse-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.reimburse-count {
  margin-right: auto;
}
.filter-bar .export {
  margin-left: auto;
}
</style>
