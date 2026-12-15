<template>
  <div v-if="!isLoading">
    <title-bar :title-stack="titleStack" subtitle="On s'entreguen les comandes: botigues, restaurants, cooperatives de consum…" />
    <section class="section is-main-section">
      <!-- issues/489: «Els teus punts» (a member) or «Tots els punts» (the
           office), and «Impuls comercialització»; ?pestanya=impuls -->
      <div v-if="userContacts && permissionsLoaded" class="segmented points-tabs" role="tablist" aria-label="Punts d'entrega">
        <button type="button" role="tab" :class="{ 'is-on': tab !== 'impuls' }" :aria-selected="tab !== 'impuls' ? 'true' : 'false'" data-test="tab-points" @click="setTab(null)">{{ staff ? "Tots els punts" : "Els teus punts" }}</button>
        <button type="button" role="tab" :class="{ 'is-on': tab === 'impuls' }" :aria-selected="tab === 'impuls' ? 'true' : 'false'" data-test="tab-impulse" @click="setTab('impuls')">Impuls comercialització</button>
      </div>
      <template v-if="tab === 'impuls' && userContacts">
        <!-- the office: the members' access (default) or the points; ?vista=punts -->
        <div v-if="office" class="segmented points-tabs impulse-views" role="group" aria-label="Impuls comercialització">
          <button type="button" :class="{ 'is-on': impulseView !== 'punts' }" :aria-pressed="impulseView !== 'punts' ? 'true' : 'false'" data-test="impulse-view-members" @click="setImpulseView(null)">Accés de les sòcies <span class="count">{{ enabledMembers.length }}</span></button>
          <button type="button" :class="{ 'is-on': impulseView === 'punts' }" :aria-pressed="impulseView === 'punts' ? 'true' : 'false'" data-test="impulse-view-points" @click="setImpulseView('punts')">Punts</button>
        </div>
        <commercial-impulse-members v-if="office && impulseView !== 'punts'" :members="members" :can-edit="office" @saved="settings => onSaved(settings, true)" />
        <commercial-impulse-points v-else-if="permissionsLoaded" :key="impulseKey" :staff="staff" :members="enabledMembers" />
      </template>
      <contacts-table v-else />
    </section>
  </div>
</template>

<script>
import TitleBar from '@/components/TitleBar.vue'
import ContactsTable from '@/components/ContactsTable.vue'
import CommercialImpulsePoints from '@/components/CommercialImpulsePoints.vue'
import CommercialImpulseMembers from '@/components/CommercialImpulseMembers.vue'
import service from '@/service/index'
import { orderMembers, userPermissions } from '@/domain/routeAccess.js'

const OFFICE = ['admin', 'projects', 'orders_admin']

export default {
  name: 'ContactsUser',
  components: {
    TitleBar,
    ContactsTable,
    CommercialImpulsePoints,
    CommercialImpulseMembers
  },
  data () {
    return {
      isLoading: false,
      userContacts: !!(this.$route && this.$route.meta && this.$route.meta.userContacts),
      permissionsLoaded: false,
      permissions: [],
      members: [],
      enabledIds: [],
      impulseKey: 0
    }
  },
  computed: {
    titleStack () {
      return [!this.userContacts ? 'Clientes' : 'Rutes i punts', ...(this.userContacts ? ['Punts d\'entrega'] : [])]
    },
    tab () {
      return this.$route.query.pestanya === 'impuls' ? 'impuls' : null
    },
    impulseView () {
      return this.$route.query.vista === 'punts' ? 'punts' : null
    },
    // edits the members' access (the API checks it too)
    office () {
      return this.permissions.some(p => OFFICE.includes(p))
    },
    // sees every point: the office and the drivers, as in ContactsTable
    staff () {
      return this.office || this.permissions.includes('orders_delivery')
    },
    enabledMembers () {
      return this.members.filter(m => this.enabledIds.includes(String(m.id)))
    }
  },
  async mounted () {
    if (!this.userContacts) return
    const me = (await service({ requiresAuth: true, cached: true }).get('users/me')).data
    this.permissions = userPermissions(me)
    this.permissionsLoaded = true
    if (this.staff) await this.loadMembers()
  },
  methods: {
    setTab (tab) {
      const query = { ...this.$route.query }
      delete query.vista
      if (tab) query.pestanya = tab
      else delete query.pestanya
      this.$router.replace({ query })
    },
    setImpulseView (view) {
      const query = { ...this.$route.query }
      if (view) query.vista = view
      else delete query.vista
      this.$router.replace({ query })
    },
    // the members (orders, not the office) for their access and «Com ho veu»
    async loadMembers () {
      const api = service({ requiresAuth: true })
      const [users, settings] = await Promise.all([
        api.get('users?_limit=-1').then(r => r.data).catch(() => []),
        api.get('commercial-impulse/settings').then(r => r.data).catch(() => null)
      ])
      this.members = orderMembers(users)
        .filter(u => !u.blocked && !userPermissions(u).some(p => [...OFFICE, 'orders_delivery'].includes(p)))
        .map(u => ({ id: u.id, name: u.fullname || u.username }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ca'))
      this.onSaved(settings, false)
    },
    // the members with access; after a change the list «Com ho veu» reloads
    onSaved (settings, reload) {
      const members = (settings && settings.members) || {}
      this.enabledIds = Object.keys(members).filter(id => members[id] && members[id].enabled)
      if (reload) this.impulseKey++
    }
  }
}
</script>

<style scoped>
.points-tabs {
  margin-bottom: 1rem;
}
.segmented {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 3px;
  border-radius: 9px;
  background: var(--a-seg);
}
.segmented button {
  height: 2.125rem;
  padding: 0 .875rem;
  border: 0;
  border-radius: 7px;
  background: transparent;
  font: inherit;
  font-size: .875rem;
  font-weight: 600;
  color: var(--a-fg-2);
  cursor: pointer;
}
.segmented .count {
  margin-left: .25rem;
  font-size: .75rem;
  font-weight: 700;
  color: var(--a-muted);
}
.segmented button.is-on {
  background: var(--a-surface);
  box-shadow: 0 1px 2px rgba(0, 0, 0, .08);
  font-weight: 800;
  color: var(--a-fg);
}
</style>
