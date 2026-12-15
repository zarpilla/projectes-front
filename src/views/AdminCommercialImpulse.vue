<template>
  <!-- Taules auxiliars › Rutes i punts › Impuls de la comercialització
       (issues/489): the period of the list and the recurrence thresholds -->
  <div>
    <title-bar :title-stack="['Administració', 'Taules auxiliars']" subtitle="Les llistes que alimenten els desplegables de l'aplicació. Tria'n una per veure-la i editar-la." />
    <section class="section is-main-section">
      <admin-tables-layout entity-name="commercial-impulse">
        <section class="a-box ci-box">
          <header class="box-head"><h2>Impuls de la comercialització</h2></header>
          <b-loading :is-full-page="false" :model-value="isLoading" />
          <p class="has-text-muted ci-help">
            La pestanya «Impuls comercialització» de Punts d'entrega mostra els punts on s'ha lliurat alguna comanda
            les últimes setmanes. La recurrència és la part d'aquestes setmanes amb algun lliurament.
          </p>
          <form class="ci-form" @submit.prevent="save">
            <b-field label="Setmanes" message="Quantes setmanes enrere es miren els lliuraments.">
              <b-numberinput v-model="form.weeks" :min="1" :max="104" controls-position="compact" :disabled="!canEdit" data-test="ci-weeks" />
            </b-field>
            <b-field label="Setmanal a partir de (%)" message="De les setmanes, la part amb algun lliurament per ser «Setmanal».">
              <b-numberinput v-model="form.weekly_pct" :min="0" :max="100" controls-position="compact" :disabled="!canEdit" data-test="ci-weekly" />
            </b-field>
            <b-field label="Quinzenal a partir de (%)" message="Per sota, «Ocasional».">
              <b-numberinput v-model="form.fortnightly_pct" :min="0" :max="100" controls-position="compact" :disabled="!canEdit" data-test="ci-fortnightly" />
            </b-field>
            <p v-if="error" class="has-text-danger ci-error">{{ error }}</p>
            <b-button v-if="canEdit" type="is-primary" native-type="submit" :loading="isSaving" data-test="ci-save">Desa</b-button>
          </form>
        </section>
      </admin-tables-layout>
    </section>
  </div>
</template>

<script>
import TitleBar from '@/components/TitleBar.vue';
import AdminTablesLayout from '@/components/AdminTablesLayout.vue';
import service from '@/service/index';
import { userPermissions } from '@/domain/routeAccess.js';

export default {
  name: 'AdminCommercialImpulse',
  components: { TitleBar, AdminTablesLayout },
  data() {
    return {
      isLoading: true,
      isSaving: false,
      canEdit: false,
      error: '',
      form: { weeks: 13, weekly_pct: 75, fortnightly_pct: 40 }
    };
  },
  async mounted() {
    try {
      const [me, settings] = await Promise.all([
        service({ requiresAuth: true, cached: true }).get('users/me').then(r => r.data),
        service({ requiresAuth: true }).get('commercial-impulse/settings').then(r => r.data)
      ]);
      this.canEdit = userPermissions(me).some(p => ['admin', 'projects', 'orders_admin'].includes(p));
      this.form = { weeks: settings.weeks, weekly_pct: Number(settings.weekly_pct), fortnightly_pct: Number(settings.fortnightly_pct) };
    } finally {
      this.isLoading = false;
    }
  },
  methods: {
    async save() {
      this.error = '';
      if (this.form.fortnightly_pct > this.form.weekly_pct) {
        this.error = 'El llindar de «Quinzenal» no pot ser més alt que el de «Setmanal».';
        return;
      }
      this.isSaving = true;
      try {
        const { data } = await service({ requiresAuth: true }).put('commercial-impulse/settings', { ...this.form });
        this.form = { weeks: data.weeks, weekly_pct: Number(data.weekly_pct), fortnightly_pct: Number(data.fortnightly_pct) };
        this.$buefy.snackbar.open({ message: 'Desat', queue: false });
      } catch (e) {
        const res = e && e.response;
        this.error = (res && res.data && res.data.error && res.data.error.message) || "No s'ha pogut desar.";
      } finally {
        this.isSaving = false;
      }
    }
  }
};
</script>

<style scoped>
.ci-box {
  position: relative;
}
.ci-help {
  padding: 1rem 1.25rem 0;
  font-size: .875rem;
}
.ci-form {
  padding: 1rem 1.25rem 1.25rem;
  max-width: 30rem;
}
.ci-error {
  margin-bottom: .75rem;
}
</style>
