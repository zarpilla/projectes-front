<template>
  <section class="report-box impulse-members-box">
    <header class="report-box-head">
      <h2>Accés de les sòcies</h2>
      <span class="has-text-muted">Cada sòcia veu i descarrega els punts dels seus filtres: dies, sectors, recurrència i comarques (han de complir-los tots; si un no en té cap, no filtra).</span>
    </header>
    <div class="table-wrap">
      <table class="table is-fullwidth impulse-members-table">
        <thead>
          <tr>
            <th>Sòcia</th>
            <th>Activa</th>
            <th>Filtres</th>
            <th v-if="canEdit"><span class="is-sr-only">Accions</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in rows" :key="m.id" :data-test="`impulse-member-${m.id}`">
            <th scope="row">{{ m.name }}</th>
            <td>
              <b-switch
                :model-value="m.filters.enabled"
                :disabled="!canEdit || isSaving"
                size="is-small"
                :aria-label="`Impuls comercialització per a ${m.name}`"
                @update:model-value="value => setEnabled(m, value)"
              />
            </td>
            <td class="has-text-muted">{{ summary(m.filters) }}</td>
            <td v-if="canEdit" class="has-text-right">
              <b-button size="is-small" icon-left="filter-variant" :disabled="isSaving" @click="edit(m)">Filtres</b-button>
            </td>
          </tr>
          <tr v-if="!rows.length">
            <td colspan="4" class="has-text-muted has-text-centered">Cap sòcia.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <b-modal v-model="isModalActive" has-modal-card :can-cancel="['escape', 'outside']">
      <div v-if="editing" class="modal-card impulse-filters-modal">
        <header class="modal-card-head">
          <p class="modal-card-title">Filtres de {{ editing.name }}</p>
        </header>
        <section class="modal-card-body">
          <b-field label="Dies de repartiment">
            <div class="impulse-checks">
              <b-checkbox v-for="[n, short, name] in weekdays" :key="n" v-model="draft.weekdays" :native-value="n" :title="name">{{ short }}</b-checkbox>
            </div>
          </b-field>
          <b-field label="Recurrència">
            <div class="impulse-checks">
              <b-checkbox v-for="[key, name] in recurrences" :key="key" v-model="draft.recurrences" :native-value="key">{{ name }}</b-checkbox>
            </div>
          </b-field>
          <b-field label="Sectors">
            <div class="impulse-checks">
              <b-checkbox v-for="s in sectors" :key="s.id" v-model="draft.sectors" :native-value="s.id">{{ s.name }}</b-checkbox>
            </div>
          </b-field>
          <b-field label="Comarques">
            <b-taginput
              v-model="draftComarques"
              :data="comarcaSuggestions"
              autocomplete
              field="name"
              icon="map-marker-outline"
              placeholder="Escriu una comarca"
              :open-on-focus="true"
              data-test="impulse-comarques"
              @typing="text => (comarcaText = text)"
            />
          </b-field>
          <p class="has-text-muted is-size-7">Sense res marcat en un apartat, aquell apartat no filtra.</p>
        </section>
        <footer class="modal-card-foot">
          <b-button @click="isModalActive = false">Cancel·la</b-button>
          <b-button type="is-primary" :loading="isSaving" data-test="impulse-filters-save" @click="saveDraft">Desa</b-button>
        </footer>
      </div>
    </b-modal>
  </section>
</template>

<script>
import service from "@/service/index";
import { WEEKDAYS, RECURRENCES, emptyFilters, filtersSummary } from "@/domain/commercialImpulse.js";
import { normalizeName } from "@/domain/cityRoutes.js";

export default {
  name: "CommercialImpulseMembers",
  props: {
    // [{ id, name }] of the members
    members: { type: Array, default: () => [] },
    canEdit: { type: Boolean, default: false }
  },
  emits: ["saved"],
  data() {
    return {
      settings: null,
      sectors: [],
      isSaving: false,
      isModalActive: false,
      editing: null,
      draft: emptyFilters(),
      draftComarques: [],
      comarcaText: "",
      weekdays: WEEKDAYS,
      recurrences: RECURRENCES
    };
  },
  computed: {
    comarques() {
      return (this.settings && this.settings.comarques) || [];
    },
    rows() {
      const saved = (this.settings && this.settings.members) || {};
      return this.members.map(m => ({ ...m, filters: { ...emptyFilters(), ...(saved[String(m.id)] || {}) } }));
    },
    comarcaSuggestions() {
      const text = normalizeName(this.comarcaText);
      const chosen = new Set(this.draftComarques.map(c => c.code));
      return this.comarques.filter(c => !chosen.has(c.code) && normalizeName(c.name).includes(text));
    }
  },
  async mounted() {
    const api = service({ requiresAuth: true });
    const [settings, sectors] = await Promise.all([
      api.get("commercial-impulse/settings").then(r => r.data),
      service({ requiresAuth: true, cached: true }).get("sectors?_limit=-1&_sort=name:ASC").then(r => r.data).catch(() => [])
    ]);
    this.settings = settings;
    this.sectors = sectors || [];
  },
  methods: {
    summary(filters) {
      return filtersSummary(filters, { sectors: this.sectors, comarques: this.comarques });
    },
    edit(member) {
      this.editing = member;
      this.draft = JSON.parse(JSON.stringify(member.filters));
      this.draftComarques = this.comarques.filter(c => member.filters.comarques.includes(c.code));
      this.comarcaText = "";
      this.isModalActive = true;
    },
    setEnabled(member, enabled) {
      return this.save(member.id, { ...member.filters, enabled });
    },
    async saveDraft() {
      const filters = { ...this.draft, comarques: this.draftComarques.map(c => c.code) };
      await this.save(this.editing.id, filters);
      this.isModalActive = false;
    },
    async save(memberId, filters) {
      this.isSaving = true;
      try {
        const members = { ...((this.settings && this.settings.members) || {}), [String(memberId)]: filters };
        const { data } = await service({ requiresAuth: true }).put("commercial-impulse/settings", { members });
        this.settings = data;
        this.$emit("saved", data);
        this.$buefy.snackbar.open({ message: "Desat", queue: false });
      } finally {
        this.isSaving = false;
      }
    }
  }
};
</script>

<style scoped>
.impulse-members-box {
  background: var(--a-surface);
  border: 1px solid var(--a-line);
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 1.5rem;
}
.report-box-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: .875rem 1.25rem;
  border-bottom: 1px solid var(--a-line);
}
.report-box-head h2 {
  font-size: 1rem;
  font-weight: 800;
  white-space: nowrap;
}
.report-box-head > span {
  font-size: .8125rem;
}
.table-wrap {
  overflow-x: auto;
}
.impulse-members-table {
  font-size: .875rem;
}
.impulse-members-table th:first-child,
.impulse-members-table td:first-child {
  padding-left: 1.25rem;
}
.impulse-checks {
  display: flex;
  flex-wrap: wrap;
  gap: .25rem 1rem;
}
.impulse-filters-modal {
  width: min(640px, calc(100vw - 2rem));
}
</style>
