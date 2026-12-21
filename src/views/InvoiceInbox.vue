<template>
  <div>
    <title-bar :title-stack="titleStack" />
    <section class="section is-main-section">
      <div class="inbox-head">
        <div class="inbox-address">
          <template v-if="settings.address">
            Envia les factures (PDF o foto) a
            <a :href="`mailto:${settings.address}`"><b>{{ settings.address }}</b></a>
            <b-button size="is-small" icon-left="content-copy" @click="copyAddress">Copia</b-button>
            <p class="has-text-muted">
              Factures i tiquets de despeses. Es llegeixen cada 5 minuts.
              Al cos del correu, <code>projecte: 2026-001</code> (el codi del projecte) hi deixa el projecte, i
              <code>tipus: despesa</code> diu que és una despesa (si no, és una factura).
            </p>
          </template>
          <p v-else class="has-text-muted">La bústia de factures per correu encara no està activada per a aquesta entitat.</p>
        </div>
        <b-button icon-left="account-check-outline" @click="showSenders = !showSenders">Qui pot enviar</b-button>
      </div>

      <div v-if="showSenders" class="form-box senders-box">
        <p>
          Les usuàries de l'aplicació sempre poden enviar factures des de la seva adreça.
          Afegeix-hi altres adreces (una per línia) o dominis sencers (<code>@gestoria.cat</code>).
          Els correus d'altres remitents no s'importen.
        </p>
        <b-input v-model="sendersText" type="textarea" rows="4" placeholder="factures@proveidora.cat&#10;@gestoria.cat" />
        <div class="buttons mt-2">
          <b-button type="is-primary" :loading="savingSenders" @click="saveSenders">Desa</b-button>
          <b-button @click="showSenders = false">Tanca</b-button>
        </div>
      </div>

      <div class="inbox-filters">
        <!-- issues/462: the ones assigned to her -->
        <b-switch v-model="onlyMine" data-test="only-mine">
          Només les assignades a mi<template v-if="mineCount"> ({{ mineCount }})</template>
        </b-switch>
      </div>

      <b-tabs v-model="tab" class="inbox-tabs">
        <b-tab-item :label="`Pendents${counts.pending ? ` (${counts.pending})` : ''}`" value="pending" />
        <b-tab-item label="Revisades" value="done" />
        <b-tab-item label="Descartades" value="discarded" />
      </b-tabs>

      <div class="has-scroll">
        <b-table :data="shownItems" :loading="isLoading" :striped="false" hoverable default-sort="received_at" default-sort-direction="desc"
          :row-class="row => (isNew(row) ? 'is-new-row' : '')">
          <b-table-column label="Rebuda" field="received_at" sortable v-slot="props">
            <span v-if="isNew(props.row)" class="new-dot" title="Assignada a tu"><span class="is-sr-only">Assignada a tu: </span></span>{{ formatDateTime(props.row.received_at) }}
          </b-table-column>
          <b-table-column label="Tipus" field="kind" sortable v-slot="props">
            <b-tag :type="kindOf(props.row) === 'expense' ? 'is-warning' : null">
              {{ kindLabel(kindOf(props.row)) }}
            </b-tag>
          </b-table-column>
          <b-table-column label="Remitent" field="from_email" sortable v-slot="props">
            <div>{{ props.row.from_email }}</div>
            <small v-if="props.row.subject" class="has-text-muted">{{ props.row.subject }}</small>
          </b-table-column>
          <b-table-column label="Fitxer" field="file_name" v-slot="props">
            <a v-if="props.row.file" :href="fileUrl(props.row.file)" target="_blank" rel="noopener" @click="seen(props.row)">
              <b-icon :icon="isPdf(props.row) ? 'file-pdf-box' : 'file-image-outline'" size="is-small" />
              {{ props.row.file_name }}
            </a>
            <span v-else>{{ props.row.file_name }}</span>
          </b-table-column>
          <b-table-column label="Proveïdora" field="vendor" v-slot="props">
            <span v-if="props.row.contact">{{ props.row.contact.name }}</span>
            <span v-else-if="parsed(props.row).vendor_name" class="has-text-warning-dark">
              {{ parsed(props.row).vendor_name }} <small>(nova)</small>
            </span>
            <span v-if="parsed(props.row).vendor_tax_id" class="has-text-muted"><br><small>{{ parsed(props.row).vendor_tax_id }}</small></span>
          </b-table-column>
          <b-table-column label="Núm." field="invoice_number" v-slot="props">
            {{ parsed(props.row).invoice_number || "" }}
          </b-table-column>
          <b-table-column label="Data" field="invoice_date" v-slot="props">
            {{ formatDate(parsed(props.row).invoice_date) }}
          </b-table-column>
          <b-table-column label="Total" field="total_amount" numeric v-slot="props">
            <span v-if="parsed(props.row).total_amount != null">{{ formatMoney(parsed(props.row).total_amount) }}</span>
          </b-table-column>
          <b-table-column label="Projecte" field="project" v-slot="props">
            <span v-if="props.row.project">{{ props.row.project.name }}</span>
            <span v-else-if="props.row.project_code" class="has-text-danger" :title="`No s'ha trobat el projecte «${props.row.project_code}»`">
              {{ props.row.project_code }}?
            </span>
          </b-table-column>
          <!-- who has to review it: she gets it on her red counter (issues/462) -->
          <b-table-column label="Assignada a" field="assigned_user_id" v-slot="props">
            <b-select
              v-if="props.row.state === 'pending'"
              :key="`assign-${props.row.id}-${props.row.assigned_user_id || 0}-${assignTick}`"
              size="is-small"
              :model-value="props.row.assigned_user_id || null"
              :loading="assigning === props.row.id"
              aria-label="Assignada a"
              data-test="assign-select"
              @update:model-value="value => assign(props.row, value)"
            >
              <option :value="null">Ningú</option>
              <option v-for="u in assignableFor(props.row)" :key="u.id" :value="u.id">{{ personName(u) }}</option>
            </b-select>
            <span v-else-if="props.row.assigned_user_id">{{ personName(userById(props.row.assigned_user_id)) }}</span>
          </b-table-column>
          <b-table-column label="" custom-key="warn" v-slot="props">
            <b-tooltip v-if="props.row.parse_error" :label="props.row.parse_error" type="is-danger" multilined position="is-left">
              <b-icon icon="alert-circle-outline" type="is-danger" />
            </b-tooltip>
          </b-table-column>
          <b-table-column label="" custom-key="actions" cell-class="is-actions-cell" v-slot="props">
            <div class="buttons is-right is-flex-wrap-nowrap">
              <template v-if="props.row.state === 'pending'">
                <b-button size="is-small" type="is-primary" icon-left="file-document-edit-outline" tag="router-link"
                  :to="reviewPath(props.row, kindOf(props.row))" @click="seen(props.row)">Revisa</b-button>
                <!-- on the body: the table scrolls sideways and would cut it -->
                <b-dropdown position="is-bottom-left" aria-role="list" append-to-body>
                  <template #trigger>
                    <b-button size="is-small" icon-right="menu-down" :loading="reparsing === props.row.id"
                      title="Més accions" aria-label="Més accions" />
                  </template>
                  <b-dropdown-item v-for="k in kinds" :key="k" aria-role="listitem" has-link>
                    <router-link :to="reviewPath(props.row, k)">Revisa com a {{ kindLabel(k).toLowerCase() }}</router-link>
                  </b-dropdown-item>
                  <hr class="dropdown-divider">
                  <b-dropdown-item v-if="props.row.parse_error" aria-role="listitem" @click="reparse(props.row)">
                    <b-icon icon="refresh" size="is-small" /> Torna a llegir
                  </b-dropdown-item>
                  <b-dropdown-item aria-role="listitem" @click="setState(props.row, 'discarded')">
                    <b-icon icon="close" size="is-small" /> Descarta
                  </b-dropdown-item>
                </b-dropdown>
              </template>
              <template v-else-if="props.row.state === 'done'">
                <router-link v-if="props.row.received_invoice" :to="`/document/${props.row.received_invoice.id}/received-invoices`">
                  {{ props.row.received_invoice.code || `Factura ${props.row.received_invoice.id}` }}
                </router-link>
                <router-link v-else-if="props.row.received_expense" :to="`/document/${props.row.received_expense.id}/received-expenses`">
                  {{ props.row.received_expense.code || `Despesa ${props.row.received_expense.id}` }}
                </router-link>
              </template>
              <b-button v-else size="is-small" icon-left="undo" @click="setState(props.row, 'pending')">Recupera</b-button>
            </div>
          </b-table-column>
          <template #empty>
            <p class="has-text-muted has-text-centered py-5">{{ emptyText }}</p>
          </template>
        </b-table>
      </div>
    </section>
  </div>
</template>

<script>
import TitleBar from "@/components/TitleBar.vue";
import service from "@/service/index";
import getConfig from "@/config";
import moment from "moment";
import { useNotifications } from "@/stores/notifications";
import { currentUserId } from "@/domain/currentUser";

// who may review the inbox: the full-access users (issues/493, 462)
const REVIEWERS = ["projects", "admin"];

// issues/493: received invoices sent by e-mail to factures+<entitat>@esstrapis.org
export default {
  name: "InvoiceInbox",
  components: { TitleBar },
  data() {
    return {
      isLoading: false,
      tab: "pending",
      items: [],
      counts: { pending: 0 },
      settings: { enabled: false, address: null, senders: "" },
      showSenders: false,
      sendersText: "",
      savingSenders: false,
      reparsing: null,
      kinds: ["invoice", "expense"],
      users: [],
      assigning: null,
      // re-renders the select of a failed assignment
      assignTick: 0,
      onlyMine: false,
      apiUrl: ""
    };
  },
  computed: {
    titleStack() {
      return ["Diners", "Safata de factures"];
    },
    notes() {
      return useNotifications();
    },
    me() {
      return currentUserId();
    },
    // active people who can review it
    assignable() {
      return this.users
        .filter(u => !u.blocked && u.hidden !== true)
        .filter(u => !Array.isArray(u.permissions) || u.permissions.some(p => REVIEWERS.includes(p && p.permission)))
        .slice()
        .sort((a, b) => this.personName(a).localeCompare(this.personName(b), "ca"));
    },
    shownItems() {
      return this.onlyMine ? this.items.filter(i => i.assigned_user_id === this.me) : this.items;
    },
    mineCount() {
      return this.items.filter(i => i.assigned_user_id === this.me).length;
    },
    emptyText() {
      return {
        pending: "No hi ha cap factura per revisar.",
        done: "Encara no s'ha revisat cap factura de la safata.",
        discarded: "No s'ha descartat cap factura."
      }[this.tab];
    }
  },
  watch: {
    // Buefy's tabs (Vue 3) emit update:modelValue, never input: reload on the model
    tab() {
      this.load();
    }
  },
  async mounted() {
    this.apiUrl = (await getConfig()).VUE_APP_API_URL;
    await Promise.all([this.loadSettings(), this.load(), this.loadUsers(), this.notes.load("inbox")]);
  },
  methods: {
    async loadUsers() {
      try {
        this.users = (await service({ requiresAuth: true, cached: true }).get("users?_limit=-1")).data || [];
      } catch (error) {
        this.users = [];
      }
    },
    personName(user) {
      return user ? user.display_name || user.fullname || user.username || `#${user.id}` : "";
    },
    userById(id) {
      return this.users.find(u => u.id === id) || { id };
    },
    // the list, plus whoever it is assigned to now (blocked since, …)
    assignableFor(row) {
      const list = this.assignable;
      if (!row.assigned_user_id || list.some(u => u.id === row.assigned_user_id)) return list;
      return [...list, this.userById(row.assigned_user_id)];
    },
    isNew(row) {
      return this.notes.isNew("inbox", row.id);
    },
    // opening its file or reviewing it is seeing it (issues/462)
    seen(row) {
      if (this.isNew(row)) this.notes.markRead("inbox", row.id);
    },
    async assign(row, value) {
      const id = value ? Number(value) : null;
      if ((row.assigned_user_id || null) === id) return;
      this.assigning = row.id;
      try {
        await service({ requiresAuth: true }).put(`invoice-inboxes/${row.id}`, { assigned_user_id: id });
        this.items = this.items.map(i => (i.id === row.id ? { ...i, assigned_user_id: id } : i));
        // saving it is seeing it: the server took hers away
        this.notes.forget("inbox", row.id);
        this.$buefy.snackbar.open({
          message: id ? `Assignada a ${this.personName(this.userById(id))}` : "Ja no està assignada a ningú",
          queue: false
        });
      } catch (error) {
        // the select had already moved: a new row object puts it back (review of issues/462)
        this.items = this.items.map(i => (i.id === row.id ? { ...i } : i));
        this.assignTick += 1;
        const reason = error && error.data && error.data.error && error.data.error.message;
        this.$buefy.snackbar.open({ message: reason || "No s'ha pogut assignar", type: "is-danger", queue: false });
      } finally {
        this.assigning = null;
      }
    },
    async loadSettings() {
      try {
        this.settings = (await service({ requiresAuth: true }).get("invoice-inboxes/settings")).data;
        this.sendersText = this.settings.senders || "";
      } catch (error) {
        console.error("Inbox settings", error);
      }
    },
    async load() {
      this.isLoading = true;
      try {
        const rows = (
          await service({ requiresAuth: true }).get(
            `invoice-inboxes?_limit=-1&_sort=received_at:DESC&_where[state]=${this.tab}&populate=*`
          )
        ).data;
        this.items = Array.isArray(rows) ? rows : (rows && rows.data) || [];
        if (this.tab === "pending") this.counts.pending = this.items.length;
      } catch (error) {
        this.$buefy.snackbar.open({ message: "No s'ha pogut carregar la safata", type: "is-danger", queue: false });
      } finally {
        this.isLoading = false;
      }
    },
    async setState(row, state) {
      await service({ requiresAuth: true }).put(`invoice-inboxes/${row.id}`, { state });
      this.items = this.items.filter(i => i.id !== row.id);
      this.notes.forget("inbox", row.id);
      if (this.tab === "pending") this.counts.pending = this.items.length;
      this.$buefy.snackbar.open({
        message: state === "discarded" ? "Factura descartada" : "Factura recuperada a pendents",
        queue: false
      });
    },
    async reparse(row) {
      this.reparsing = row.id;
      try {
        const updated = (await service({ requiresAuth: true }).post(`invoice-inboxes/${row.id}/reparse`)).data;
        this.items = this.items.map(i => (i.id === row.id ? { ...i, ...updated } : i));
        this.$buefy.snackbar.open({
          message: updated.parse_error ? updated.parse_error : "Factura llegida",
          type: updated.parse_error ? "is-danger" : null,
          queue: false
        });
      } catch (error) {
        this.$buefy.snackbar.open({ message: "No s'ha pogut tornar a llegir", type: "is-danger", queue: false });
      } finally {
        this.reparsing = null;
      }
    },
    async saveSenders() {
      this.savingSenders = true;
      try {
        this.settings = (await service({ requiresAuth: true }).put("invoice-inboxes/settings", { senders: this.sendersText })).data;
        this.sendersText = this.settings.senders || "";
        this.$buefy.snackbar.open({ message: "Desat", queue: false });
      } catch (error) {
        this.$buefy.snackbar.open({ message: "No s'ha pogut desar", type: "is-danger", queue: false });
      } finally {
        this.savingSenders = false;
      }
    },
    async copyAddress() {
      await navigator.clipboard.writeText(this.settings.address);
      this.$buefy.snackbar.open({ message: "Adreça copiada", queue: false });
    },
    kindLabel(kind) {
      return kind === "expense" ? "Despesa" : "Factura";
    },
    // a diet ticket (a meal) is an expense: the app's «Dieta» is mileage only;
    // items imported as «diet» before that are expenses too (issues/493)
    kindOf(row) {
      return row && (row.kind === "expense" || row.kind === "diet") ? "expense" : "invoice";
    },
    // the form that turns the item into a document (issues/493)
    reviewPath(row, kind) {
      if (kind === "expense" || kind === "diet") return `/document/0/received-expenses?safata=${row.id}`;
      return `/document/0/received-invoices?safata=${row.id}`;
    },
    parsed(row) {
      return row.parsed || {};
    },
    isPdf(row) {
      return /\.pdf$/i.test(row.file_name || "") || (row.file && row.file.mime === "application/pdf");
    },
    fileUrl(file) {
      return /^https?:/.test(file.url) ? file.url : this.apiUrl + file.url;
    },
    formatDateTime(value) {
      return value ? moment(value).format("DD/MM/YYYY HH:mm") : "";
    },
    formatDate(value) {
      if (!value) return "";
      const date = moment(value, ["YYYY-MM-DD", "DD/MM/YYYY", "DD-MM-YYYY"], true);
      return date.isValid() ? date.format("DD/MM/YYYY") : String(value);
    },
    formatMoney(value) {
      const n = Number(value);
      return isNaN(n) ? String(value) : n.toLocaleString("ca-ES", { style: "currency", currency: "EUR" });
    }
  }
};
</script>

<style scoped>
.inbox-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  margin-bottom: 1rem;
}
.inbox-address .button {
  margin-left: .5rem;
  vertical-align: middle;
}
.inbox-address p {
  margin-top: .35rem;
  font-size: .875rem;
}
.senders-box {
  margin-bottom: 1rem;
}
.senders-box p {
  font-size: .875rem;
  margin-bottom: .5rem;
}
.inbox-filters {
  display: flex;
  justify-content: flex-end;
  margin-bottom: .5rem;
}
.inbox-tabs :deep(.tab-content) {
  display: none;
}
</style>
