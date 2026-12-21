<template>
  <div>
    <section class="xsection">
      <div class="doc-kpis">
        <div class="doc-kpi"><span>Base</span><b>{{ formatMoney(total_base) }}</b></div>
        <div class="doc-kpi"><span>IVA</span><b>{{ formatMoney(total_vat) }}</b></div>
        <div class="doc-kpi"><span>IRPF</span><b>{{ formatMoney(total_irpf) }}</b></div>
        <div class="doc-kpi"><span>Total</span><b>{{ formatMoney(total_total) }}</b></div>
      </div>
      <div class="doc-actions">
      <!-- <pre>{{emitted}}</pre> -->
      <download-excel class="export" 
      :fields="{
        num: 'num',
        num_document_proveidor: 'num_document_proveidor',
        tipus: 'tipus',
        data: 'data',
        venciment: 'venciment',
        pagada: 'pagada',
        proveidor: 'proveidor',
        proveidor_nif: 'proveidor_nif',
        proveidor_adreça: 'proveidor_adreça',
        proveidor_cp: 'proveidor_cp',
        proveidor_ciutat: 'proveidor_ciutat',
        concepte: 'concepte',
        tipologia: 'tipologia',
        projecte: 'projecte',
        base: {
          field: 'base',
          callback: (value) => {
            return excelFormat(value);
          },
        },
        iva: {
          field: 'iva',
          callback: (value) => {
            return excelFormat(value);
          },
        },
        irpf: {
          field: 'irpf',
          callback: (value) => {
            return excelFormat(value);
          },
        },
        total: {
          field: 'total',
          callback: (value) => {
            return excelFormat(value);
          },
        },
        line_concept: 'line_concept',
        line_base: {
          field: 'line_base',
          callback: (value) => {
            return excelFormat(value);
          },
        },
        line_date: 'line_date',
        line_discount: {
          field: 'line_discount',
          callback: (value) => {
            return excelFormat(value);
          },
        },
        line_irpf: {
          field: 'line_irpf',
          callback: (value) => {
            return excelFormat(value);
          },
        },
        line_irpf_pct: {
          field: 'line_irpf_pct',
          callback: (value) => {
            return excelFormat(value);
          },
        },
        line_quantity: {
          field: 'line_quantity',
          callback: (value) => {
            return excelFormat(value);
          },
        },
        line_vat: {
          field: 'line_vat',
          callback: (value) => {
            return excelFormat(value);
          },
        },
        line_vat_pct: {
          field: 'line_vat_pct',
          callback: (value) => {
            return excelFormat(value);
          },
        },
      }"
      :data="emittedCSV" name="despeses">
        <b-button title="Exporta dades" icon-left="download">Exporta</b-button>
      </download-excel>
      <!-- invoices sent by e-mail, waiting for review (issues/493) -->
      <b-button v-if="!worker" tag="router-link" to="/safata-factures" icon-left="inbox-arrow-down-outline"
        :type="inboxPending ? 'is-warning' : null"
        :title="inboxMine ? `${inboxMine} assignada${inboxMine === 1 ? '' : 'es'} a tu` : null"
      ><span v-if="inboxMine" class="new-dot" /><span>Safata{{ inboxPending ? ` (${inboxPending})` : "" }}</span></b-button>
      <b-button @click="navNewDiet" icon-left="plus">Nova dieta</b-button>
      <!-- a worker enters only her own diets (issues/476) -->
      <b-button v-if="!worker" @click="navNewExpense" icon-left="plus">Nova despesa</b-button>
      <b-button v-if="!worker" type="is-primary" @click="navNew" icon-left="plus">Nova factura</b-button>
      </div>

      <div class="has-scroll">
      <b-table :loading="isLoading" :paginated="false" :striped="false" :data="emitted" :row-class="(row, index) =>
          (row.subtotal < 0 && 'has-text-danger has-text-bold') ||
          (row.type == 'Avui' && 'has-text-info')
        ">
        <b-table-column label="Codi" field="code" v-slot="props" sortable sticky>
          <router-link v-if="props.row.id && props.row.type !== 'payrolls'" :to="{
            name: 'document.edit',
            params: { id: props.row.id, type: props.row.type },
          }">
            {{ props.row.code }}
          </router-link>
          <b v-else-if="props.row.code && props.row.type !== 'payrolls'">{{
            props.row.code
          }}</b>
          <router-link v-else :to="{
                name: 'document.edit',
                params: { id: props.row.id, type: props.row.type },
              }">{{ payrollCode(props.row) }}
          </router-link>
          <span class="doc-subline">
            <template v-if="props.row.type === 'received-invoices'">Factura</template>
            <template v-else-if="props.row.type === 'received-expenses' && props.row.document_type">{{ props.row.document_type.name }}</template>
            <template v-else-if="props.row.type === 'payrolls'">Nòmina</template>
            <template v-if="props.row.contact_invoice_number"> · {{ props.row.contact_invoice_number }}</template>
          </span>
        </b-table-column>
        <b-table-column label="Data" field="emitted" v-slot="props" sortable cell-class="is-nowrap">
          {{ formatDate(props.row.emitted) }}
          <span v-if="props.row.paybefore" class="doc-subline" title="Venciment">venç. {{ formatDate(props.row.paybefore) }}</span>
        </b-table-column>
        <b-table-column label="Contacte" field="contact.name" v-slot="props" sortable cell-class="doc-contact">
          <span class="doc-title">{{ props.row.contact_info ? props.row.contact_info.name : props.row.contact ? props.row.contact.name : "—" }}</span>
          <span class="doc-subline">{{ props.row.contact_info ? props.row.contact_info.nif : props.row.contact ? props.row.contact.nif : "" }}</span>
        </b-table-column>

        <b-table-column label="Concepte" field="document_concept" v-slot="props" sortable cell-class="doc-concept">
          <div class="doc-clamp" :title="props.row.document_concept || null">
          <span v-if="props.row.type === 'payrolls'">
            {{ payrollUserName(props.row) }}
          </span>
          <span v-else>
            {{
              props.row.document_concept || (props.row.lines && props.row.lines.length > 0 ? props.row.lines[0].concept : "")
            }}
          </span>
          </div>
        </b-table-column>
        <!-- the expense types of the budget lines it is assigned to (issues/498) -->
        <b-table-column label="Tipologia" field="expense_types" v-slot="props" cell-class="doc-expense-types">
          <div class="doc-clamp" :title="expenseTypesText(props.row) || null">{{ expenseTypesText(props.row) }}</div>
        </b-table-column>
        <b-table-column label="Projecte" field="lines" v-slot="props" sortable cell-class="doc-project">
          <div class="doc-clamp">{{
            props.row.projects && props.row.projects.length
            ? props.row.projects[0].name
            : props.row.project
              ? props.row.project.name
              : "—"
          }}</div>
        </b-table-column>
        <b-table-column label="Base" field="total_base" v-slot="props" sortable numeric cell-class="is-nowrap">
          {{ formatMoney(props.row.total_base) }}
        </b-table-column>
        <b-table-column label="IVA" field="total_vat" v-slot="props" sortable numeric cell-class="is-nowrap">
          {{ formatMoney(props.row.total_vat) }}
        </b-table-column>
        <b-table-column :visible="hasIrpf" label="IRPF" field="total_irpf" v-slot="props" sortable numeric cell-class="is-nowrap">
          {{ formatMoney(-1 * props.row.total_irpf) }}
        </b-table-column>
        <b-table-column label="Total" field="total" v-slot="props" sortable numeric cell-class="is-nowrap doc-total">
          {{ formatMoney(props.row.total) }}
        </b-table-column>
        <b-table-column label="Pagada" field="paid_date" v-slot="props" sortable cell-class="is-nowrap">
          <span v-if="props.row.paid_date || props.row.paid" class="tag is-success is-light">Pagada</span>
          <span v-else-if="isPartiallyPaid(props.row)" class="tag is-info is-light">Parcial</span>
          <span v-else-if="Number(props.row.total) < 0" class="tag">Abonament</span>
          <span v-else-if="isOverdue(props.row)" class="tag is-danger is-light">Vençuda</span>
          <span v-else class="tag is-warning">No pagada</span>
          <span v-if="props.row.paid_date" class="doc-subline">{{ formatDate(props.row.paid_date) }}</span>
          <span v-else-if="props.row.paid" class="doc-subline">sense data</span>
          <span v-else-if="isPartiallyPaid(props.row)" class="doc-subline">pendent {{ formatMoney(pendingAmount(props.row)) }}</span>
          <span v-if="!worker && !props.row.assigned" class="doc-subline doc-unassigned" title="No assignada a cap línia de pressupost de projecte">Sense assignar</span>
        </b-table-column>
      </b-table>
    </div>
    </section>
  </div>
</template>

<script>
import { useNotifications } from "@/stores/notifications";
import service from "@/service/index";
import moment from "moment";
import sumBy from "lodash/sumBy";
import { formatMoney } from "@/helpers/format-number";
import _ from "lodash";
import { format } from "@/helpers/excelFormatter";
import { invoiceExportLineRow } from "@/domain/invoiceExport";
import { expenseTypesText } from "@/domain/expenseTypes";
import { payrollCode, payrollUserName } from "@/domain/payrollLabel";
import { startLoad } from "@/domain/latestLoad.js";
import { isPartiallyPaid, pendingAmount } from "@/domain/partialPayments.js";
import { mapState } from 'pinia'
import { useMainStore } from '@/stores/main.js'
import { isHoursWorker, storedPermissions } from '@/domain/routeAccess'

export default {
  name: "ReceivedInvoices",
  components: {},
  props: {
    titleStack: {
      type: Array,
      default: () => [],
    },
    code: {
      type: String,
      default: '',
    },
    year: {
      type: Number,
      default: null,
    },
    month: {
      type: Number,
      default: null,
    },
    quarter: {
      type: Number,
      default: null,
    },
    contact: {
      type: Number,
      default: null,
    },
    documentType: {
      type: Number,
      default: null,
    },
    project: {
      type: Number,
      default: null,
    },
    paid: {
      type: Number,
      default: null,
    },
    serial: {
      type: Number,
      default: null,
    },
  },
  data() {
    return {
      isLoading: false,
      // a worker: only her own diets, no budget-line assignment (issues/476)
      worker: isHoursWorker(storedPermissions()),
      // invoices of the e-mail inbox still to review (issues/493)
      inboxPending: 0,
      years: [],
      projects: [],
      treasury: [],
      treasuryData: [],
      emitted: [],
      emittedCSV: [],
      received: [],
      tickets: [],
      diets: [],
      emittedGrants: [],
      receivedGrants: [],
      projectIncomes: [],
      projectExpenses: [],
    };
  },
  watch: {
    code: function (newVal, oldVal) {
      this.getData();
    },
    year: function (newVal, oldVal) {
      this.getData();
    },
    month: function (newVal, oldVal) {
      this.getData();
    },
    quarter: function (newVal, oldVal) {
      this.getData();
    },
    contact: function (newVal, oldVal) {
      this.getData();
    },
    documentType: function (newVal, oldVal) {
      this.getData();
    },
    project: function (newVal, oldVal) {
      this.getData();
    },
    paid: function (newVal, oldVal) {
      this.getData();
    },
    serial: function (newVal, oldVal) {
      this.getData();
    },
  },
  computed: {
    // the inbox invoices assigned to her she hasn't opened (issues/462)
    inboxMine() {
      return useNotifications().countOf("inbox");
    },
    // the IRPF column only when some document of the period has it
    hasIrpf() {
      return (this.emitted || []).some(r => Number(r.total_irpf));
    },
    total_base() {
      return sumBy(this.emitted, "total_base").toFixed(2);
    },
    total_vat() {
      return sumBy(this.emitted, "total_vat").toFixed(2);
    },
    total_irpf() {
      return -1 * sumBy(this.emitted, "total_irpf").toFixed(2);
    },
    total_total() {
      return sumBy(this.emitted, "total").toFixed(2);
    },
    ...mapState(useMainStore, ["userName", "user"]),
  },
  async mounted() {
    this.getData();
    this.countInbox();
  },
  methods: {
    expenseTypesText,
    async countInbox() {
      if (this.worker) return;
      try {
        const rows = (await service({ requiresAuth: true }).get("invoice-inboxes?_limit=-1&_where[state]=pending&fields[0]=id")).data;
        this.inboxPending = (Array.isArray(rows) ? rows : (rows && rows.data) || []).length;
      } catch (error) {
        this.inboxPending = 0;
      }
    },
    // collected or paid in several goes (issues/412)
    isPartiallyPaid,
    pendingAmount,
    formatMoney,
    payrollCode,
    payrollUserName,
    // not paid, positive and past its due date ("Venciment")
    isOverdue(row) {
      return !row.paid_date && !row.paid && Number(row.total) > 0 && !!row.paybefore && moment(row.paybefore).isBefore(moment(), "day");
    },
    navNew() {
      this.$router.push("/document/0/received-invoices");
    },
    navNewExpense() {
      this.$router.push("/document/0/received-expenses");
    },
    navNewDiet() {
      this.$router.push("/document/0/received-expenses?document_type=4");
    },
    formatPrice(value) {
      const val = (value / 1).toFixed(2).replace(".", ",");
      return val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    },
    formatDate(value) {
      if (!value) return "";
      return moment(value, "YYYY-MM-DD").format("DD/MM/YYYY");
    },
    async getData() {
      this.isLoading = true;
      // quick filter changes: only the latest load writes the list (issues/279, as 219)
      const isStale = startLoad(this);
      if (!this.year) {
        return;
      }
      // which documents are assigned to a budget line: asked with the lists,
      // not after them (issues/307; the server keeps it)
      const assignedRequest = this.worker
        ? Promise.resolve({ data: { invoices: [], expenses: [] } })
        : service({ requiresAuth: true }).get(`phase-expenses/assigned?_limit=-1`);
      assignedRequest.catch(() => {});

      const from = moment(this.year, "YYYY")
        .startOf("year")
        .format("YYYY-MM-DD");
      const to = moment(this.year, "YYYY").endOf("year").format("YYYY-MM-DD");

      const from2 = this.month
        ? moment(`${this.year}-${this.month}`, "YYYY-M")
          .startOf("month")
          .format("YYYY-MM-DD")
        : from;
      const to2 = this.month
        ? moment(`${this.year}-${this.month}`, "YYYY-M")
          .endOf("month")
          .format("YYYY-MM-DD")
        : to;

      const from3 = this.quarter
        ? moment(`${this.year}`, "YYYY")
          .quarter(this.quarter)
          .startOf("quarter")
          .format("YYYY-MM-DD")
        : from2;
      const to3 = this.quarter
        ? moment(`${this.year}`, "YYYY")
          .quarter(this.quarter)
          .endOf("quarter")
          .format("YYYY-MM-DD")
        : to2;

      const contactQuery = this.contact ? `&[contact_eq]=${this.contact}` : "";
      const contactQueryPayrolls = this.contact
        ? `&[users_permissions_user_eq]=-1`
        : "";

      const projectQuery = this.project ? `&[projects_eq]=${this.project}` : "";

      const paidQuery = this.paid === 1 ? `&[paid_date_null]=false` : (this.paid === 2 ? `&[paid_date_null]=true` : '');
      const paidQuery2 = this.paid === 1 ? `&[paid_eq]=true` : (this.paid === 2 ? `&[paid_eq]=false` : '');

      const serialQuery = this.serial ? `&[serial_eq]=${this.serial}` : "";
      
      const codeQuery = this.code ? `&[code_contains]=${this.code}` : '';

      // «Tipus» filter: only request the kinds it keeps; `_limit=0` returns rows anyway (issues/260)
      const includeInvoices = !this.worker && (!this.documentType || this.documentType === -1);
      // invoices and expenses have a series (filtered by it); payrolls have none,
      // so they are hidden while one is chosen (issues/278, issues/294)
      const includeExpenses = !this.documentType || this.documentType > 0;
      const includePayrolls = !this.worker && (!this.documentType || this.documentType === -2) && !this.serial;
      const typeQuery =
        this.documentType
          ? `&[document_type_eq]=${this.documentType}`
          : "";
      // the lists at once, not one after another (issues/307); `/list` reads
      // only what this screen shows and exports, from the read cache (issues/325)
      const listOf = (include, url) =>
        include ? service({ requiresAuth: true }).get(url).then((r) => r.data) : Promise.resolve([]);
      const invoicesRequest = listOf(
        includeInvoices,
        `received-invoices/list?_limit=-1&_where[emitted_gte]=${from3}&[emitted_lte]=${to3}${contactQuery}${projectQuery}${paidQuery}${serialQuery}${codeQuery}`
      );
      const expensesRequest = listOf(
        includeExpenses,
        `received-expenses/list?_limit=-1&_where[emitted_gte]=${from3}&[emitted_lte]=${to3}${contactQuery}${typeQuery}${projectQuery}${paidQuery}${serialQuery}${codeQuery}`
      );
      const payrollsRequest = listOf(
        projectQuery === "" && includePayrolls,
        `payrolls/list?_limit=-1&_where[emitted_gte]=${from3}&[emitted_lte]=${to3}${contactQueryPayrolls}${paidQuery2}`
      );
      // awaited below, in this order
      [invoicesRequest, expensesRequest, payrollsRequest].forEach((r) => r.catch(() => {}));

      let invoices = await invoicesRequest;

      invoices = invoices.map((element) => {
        return { ...element, type: "received-invoices" };
      });

      let expenses = await expensesRequest;

      expenses = expenses.map((element) => {
        return { ...element, type: "received-expenses" };
      });

      let payrolls = [];
      if (projectQuery === "" && includePayrolls) {
        payrolls = await payrollsRequest;
        payrolls = payrolls.map((element) => {
          return { ...element, type: "payrolls", total_base: element.total };
        });
        
        // Filter payrolls client-side by constructed code (year-month-username)
        if (this.code) {
          payrolls = payrolls.filter((p) => {
            return payrollCode(p).toLowerCase().includes(this.code.toLowerCase());
          });
        }
      }

      const emitted = _.concat(invoices, expenses, payrolls);

      const assignedDocuments = (await assignedRequest).data;

      const emittedWithInfo = emitted.map((e) => {
        return {
          ...e,
          // check if the document is assigned to a project, with assignedDocuments
          assigned: this.assignedToProject(e, assignedDocuments),
        };
      });

      if (isStale()) return;
      this.emitted = emittedWithInfo;

      this.emittedCSV = [];

      this.emitted.forEach((e) => {
        // payrolls have no code nor contact: their «<any>-<mes>-<usuari>» and the worker (issues/277)
        const isPayroll = e.type === "payrolls";
        const worker = isPayroll && e.users_permissions_user
          ? e.users_permissions_user.fullname || e.users_permissions_user.username
          : "";
        this.emittedCSV.push({
          num: isPayroll ? payrollCode(e) : e.code,
          num_document_proveidor: e.contact_invoice_number
            ? e.contact_invoice_number
            : "",
          tipus:
            e.type == "received-invoices"
              ? "Factura"
              : e.type === "received-expenses"
                ? (e.document_type ? e.document_type.name : "")
                : "Nòmina",
          data: this.formatDate(e.emitted),
          venciment: this.formatDate(e.paybefore),
          pagada: this.formatDate(e.paid_date),
          proveidor: isPayroll ? worker || payrollUserName(e) : e.contact ? e.contact.name : "",
          proveidor_nif: e.contact ? e.contact.nif : "",
          proveidor_adreça: e.contact ? e.contact.address : "",
          proveidor_cp: e.contact ? e.contact.postcode : "",
          proveidor_ciutat: e.contact ? e.contact.city : "",
          // proveidor_provincia: e.contact ? e.contact.state : "",
          // proveidor_pais: e.contact ? e.contact.country : "",
          concepte: e.document_concept || (e.lines && e.lines.length > 0 ? e.lines[0].concept : ""),
          tipologia: expenseTypesText(e),
          projecte:
            e.projects && e.projects.length
              ? e.projects[0].name
              : e.project
                ? e.project.name
                : "",
          base: e.total_base,
          iva: e.total_vat,
          irpf: e.total_irpf,
          total: e.total,
          line_concept: "",
          line_base: "",
          line_date: "",
          line_discount: "",
          line_irpf: "",
          line_irpf_pct: "",
          line_quantity: "",
          line_vat: "",
          line_vat_pct: "",
        });
        if (e.lines && e.lines.length) {
          e.lines.forEach(line => {
            this.emittedCSV.push(invoiceExportLineRow(e.code, line))
          })
        }
      });

      // this.emittedCSV = this.emitted.map((e) => {
      //   return {
      //     num: e.code,
      //     num_document_proveidor: e.contact_invoice_number
      //       ? e.contact_invoice_number
      //       : "",
      //     tipus:
      //       e.type == "received-invoices"
      //         ? "Factura"
      //         : e.type === "received-expenses"
      //         ? e.document_type.name
      //         : "Nòmina",
      //     data: this.formatDate(e.emitted),
      //     venciment: this.formatDate(e.paybefore),
      //     cobrada: this.formatDate(e.paid_date),
      //     proveidor: e.contact ? e.contact.name : "",
      //     proveidor_nif: e.contact ? e.contact.nif : "",
      //     proveidor_adreça: e.contact ? e.contact.address : "",
      //     proveidor_cp: e.contact ? e.contact.postcode : "",
      //     proveidor_ciutat: e.contact ? e.contact.city : "",
      //     // proveidor_provincia: e.contact ? e.contact.state : "",
      //     // proveidor_pais: e.contact ? e.contact.country : "",
      //     concepte: e.lines && e.lines.length > 0 ? e.lines[0].concept : "",
      //     projecte:
      //       e.projects && e.projects.length
      //         ? e.projects[0].name
      //         : e.project
      //         ? e.project.name
      //         : "",
      //     base: e.total_base,
      //     iva: e.total_vat,
      //     irpf: e.total_irpf,
      //     total: e.total,
      //     line_concept: "",
      //     line_concept2: "",
      //   };
      // });

      this.isLoading = false;
    },
    zeroPad(num, places) {
      return String(num).padStart(places, "0");
    },
    assignedToProject(invoice, assignedDocuments) {
      let assigned = false;
      if (invoice.type === "received-invoices") {
        assigned = assignedDocuments.invoices.includes(invoice.id);
      } else if (invoice.type === "received-expenses") {
        assigned = assignedDocuments.expenses.includes(invoice.id);
      }
      return assigned;
    },
    excelFormat(value) {
      return format(this.user, value);
    },
  },
};
</script>
<style>
.has-scroll .table-wrapper{
  overflow: auto !important;
}
</style>
