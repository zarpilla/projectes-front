<template>
  <div class="impulse-points">
    <div v-if="blocked" class="notification is-warning impulse-blocked" data-test="impulse-blocked">
      <b-icon icon="lock-outline" class="mr-1" />
      {{ blocked }}
    </div>

    <template v-else>
      <div class="contacts-toolbar">
        <b-input
          v-model="search"
          class="contacts-search"
          type="search"
          icon="magnify"
          placeholder="Cerca per nom, població, comarca, sector o sòcia"
          aria-label="Cerca punts"
        />
        <label v-if="staff && memberOptions.length" class="filter-select">
          <span>Com ho veu</span>
          <b-select v-model="previewMember" data-test="impulse-preview">
            <option :value="null">Tots els punts</option>
            <option v-for="m in memberOptions" :key="m.id" :value="m.id">{{ m.name }}</option>
          </b-select>
        </label>
        <div class="segmented" role="group" aria-label="Vista">
          <button type="button" :class="{ 'is-on': !full }" :aria-pressed="!full ? 'true' : 'false'" data-test="impulse-compact" @click="full = false">Vista reduïda</button>
          <button type="button" :class="{ 'is-on': full }" :aria-pressed="full ? 'true' : 'false'" data-test="impulse-full" @click="full = true">Vista completa</button>
        </div>
        <span class="contacts-count">{{ shown.length }} {{ shown.length === 1 ? "punt" : "punts" }}</span>
        <div class="contacts-actions">
          <download-excel class="export" :data="shown" :escapeCsv="false" name="impuls-comercialitzacio" :fields="exportFields">
            <b-button title="Descarrega el llistat amb tots els camps" icon-left="download" data-test="impulse-export">Exporta</b-button>
          </download-excel>
        </div>
      </div>
      <p class="impulse-note has-text-muted">
        Punts on s'ha lliurat alguna comanda les últimes {{ weeks }} setmanes.
        Recurrència: la part d'aquestes setmanes amb algun lliurament.
      </p>

      <div class="card has-table contacts-card">
        <!-- remounted on a change of view: Buefy puts the columns shown later at
             the end, and the full view has them in the order of the file -->
        <b-table
          :key="full ? 'full' : 'compact'"
          :loading="isLoading"
          :paginated="true"
          :per-page="50"
          pagination-position="bottom"
          :striped="false"
          :mobile-cards="false"
          :data="shown"
          aria-next-label="Pàgina següent"
          aria-previous-label="Pàgina anterior"
          aria-page-label="Pàgina"
          aria-current-label="Pàgina actual"
        >
          <b-table-column label="Dia" field="main_weekday" sortable v-slot="props">
            <!-- the day of the point's main route goes first (issues/489, Joel 2026-12-16) -->
            <span class="nowrap" data-test="impulse-main-day" :title="props.row.main_from_route ? 'Dia de la ruta principal del punt' : null">{{ props.row.main_day || "—" }}</span>
            <span v-if="full && props.row.other_days" class="contact-subline">També {{ props.row.other_days }}</span>
          </b-table-column>
          <b-table-column v-if="full" label="ID" field="id" sortable numeric v-slot="props">
            {{ props.row.id }}
          </b-table-column>
          <b-table-column label="Establiment" field="name" sortable v-slot="props">
            <span class="contact-name">{{ props.row.name || "(sense nom)" }}</span>
            <span v-if="full && props.row.legal_name && props.row.legal_name !== props.row.name" class="contact-subline">{{ props.row.legal_name }}</span>
          </b-table-column>
          <b-table-column label="Població" field="city" sortable v-slot="props">
            {{ props.row.city || "—" }}
            <span v-if="full && props.row.postcode" class="contact-subline">{{ props.row.postcode }}</span>
          </b-table-column>
          <b-table-column v-if="full" label="Comarca" field="comarca" sortable v-slot="props">
            {{ props.row.comarca || "—" }}
          </b-table-column>
          <b-table-column v-if="full" label="Zona" field="tariff_zone" sortable v-slot="props">
            {{ props.row.tariff_zone || "—" }}
          </b-table-column>
          <b-table-column label="Recurrència" field="weeks_pct" sortable v-slot="props">
            <span class="tag" :class="recurrenceClass(props.row.recurrence)" :title="`${props.row.weeks_visited} de ${weeks} setmanes (${props.row.weeks_pct} %), ${props.row.visits} ${props.row.visits === 1 ? 'visita' : 'visites'}`">{{ props.row.recurrence_name }}</span>
          </b-table-column>
          <b-table-column label="Sector" field="sector" sortable v-slot="props">
            {{ props.row.sector || "—" }}
          </b-table-column>
          <b-table-column v-if="full" label="Adreça" field="address" sortable v-slot="props">
            <span class="impulse-address">{{ props.row.address || "—" }}</span>
          </b-table-column>
          <b-table-column v-if="full" label="Horaris" field="opening_hours" sortable v-slot="props">
            <span class="nowrap">{{ props.row.opening_hours || "—" }}</span>
          </b-table-column>
          <b-table-column label="Sòcies" field="members_count" sortable :numeric="!full" v-slot="props">
            <span class="impulse-members" :title="props.row.members_names" data-test="impulse-members">{{ props.row.members_count }}</span>
            <span v-if="full" class="contact-subline impulse-member-names">{{ props.row.members_names }}</span>
          </b-table-column>
          <template #empty>
            <p v-if="!isLoading" class="has-text-muted has-text-centered py-5">{{ search.trim() ? "Cap punt coincideix amb la cerca." : "No hi ha cap punt amb lliuraments en aquest període." }}</p>
          </template>
        </b-table>
      </div>
    </template>
  </div>
</template>

<script>
import service from "@/service/index";
import { DISABLED_MESSAGE, EXPORT_FIELDS, decoratePoints, searchPoints } from "@/domain/commercialImpulse.js";

export default {
  name: "CommercialImpulsePoints",
  props: {
    // the office and the drivers: every point, and «Com ho veu» a member
    staff: { type: Boolean, default: false },
    // [{ id, name }] of the members with access, for «Com ho veu»
    members: { type: Array, default: () => [] }
  },
  data() {
    return {
      isLoading: false,
      blocked: "",
      points: [],
      weeks: 13,
      search: "",
      full: false,
      previewMember: null,
      exportFields: EXPORT_FIELDS
    };
  },
  computed: {
    shown() {
      return searchPoints(this.points, this.search);
    },
    memberOptions() {
      return this.members;
    }
  },
  watch: {
    previewMember() {
      this.load();
    }
  },
  mounted() {
    this.load();
  },
  methods: {
    recurrenceClass(recurrence) {
      return recurrence === "weekly" ? "is-success is-light" : recurrence === "fortnightly" ? "is-info is-light" : "";
    },
    async load() {
      this.isLoading = true;
      try {
        const member = this.staff && this.previewMember ? `?member=${this.previewMember}` : "";
        const data = (await service({ requiresAuth: true }).get(`commercial-impulse/points${member}`)).data;
        this.blocked = "";
        this.weeks = data.weeks;
        this.points = decoratePoints(data.points);
      } catch (e) {
        const res = e && e.response;
        if (res && res.status === 403) {
          this.blocked = (res.data && res.data.error && res.data.error.message !== "Forbidden" && res.data.error.message) || DISABLED_MESSAGE;
          this.points = [];
        } else {
          throw e;
        }
      } finally {
        this.isLoading = false;
      }
    }
  }
};
</script>

<style scoped>
/* the toolbar and the table of «Punts d'entrega» (ContactsTable) */
.contacts-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .75rem;
  margin-bottom: 1rem;
}
.contacts-search {
  flex: 1 1 18rem;
  max-width: 24rem;
}
.contacts-count {
  color: var(--a-muted);
  font-weight: 700;
}
.contacts-actions {
  margin-left: auto;
  display: flex;
  flex-wrap: wrap;
  gap: .5rem;
}
.contacts-actions .export {
  display: inline-flex;
}
.contacts-toolbar :deep(.filter-select select) {
  max-width: 14rem;
}
.contact-name {
  display: block;
  font-weight: 700;
  color: var(--a-fg);
}
.contact-subline {
  display: block;
  color: var(--a-muted);
  font-size: .8125rem;
}
.impulse-note {
  font-size: .8125rem;
  margin: -.25rem 0 .75rem;
}
.impulse-blocked {
  display: flex;
  align-items: center;
  gap: .25rem;
}
.impulse-members {
  cursor: help;
  border-bottom: 1px dotted currentColor;
}
.impulse-member-names {
  max-width: 16rem;
  white-space: normal;
}
.impulse-address {
  display: inline-block;
  max-width: 16rem;
}
.nowrap {
  white-space: nowrap;
}
</style>
