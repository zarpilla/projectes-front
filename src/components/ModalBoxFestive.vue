<template>
  <b-modal v-model="isModalActive" has-modal-card @cancel="cancel">
    <div class="modal-card modal-card-dedication">
      <header class="modal-card-head">
        <p class="modal-card-title">{{ texts.title }}</p>
      </header>
      <form @submit.prevent="submit">
        <section class="modal-card-body modal-card-body-festive">
          <!-- Enter in a date only takes the typed date: it saved at once, with
               the type preselected (issues/246) -->
          <div @keydown.enter.prevent="commitDate">
            <b-field label="Data" horizontal>
              <b-datepicker
                  v-model="form.date"
                  :show-week-number="false"
                  :locale="'ca-ES'"
                  :first-day-of-week="1"
                  icon="calendar-today"                  
                  :editable="true"
                  append-to-body
                  trap-focus>
              </b-datepicker>
            </b-field>
            <b-field label="Data Final" horizontal message="Només és necessària per a dies consecutius">
              <b-datepicker
                  v-model="form.endDate"
                  :show-week-number="false"
                  :locale="'ca-ES'"
                  :first-day-of-week="1"
                  icon="calendar-today"                  
                  :editable="true"
                  append-to-body
                  trap-focus>
              </b-datepicker>
            </b-field>
          </div>
            <p v-if="readOnlyCommon" class="notification is-info is-light">
              Aquest festiu és per a totes: es canvia o s'esborra a
              <router-link v-if="commonLink" :to="commonLink">Taules auxiliars › Calendari › Festius de totes</router-link>
              <template v-else>Taules auxiliars (una persona administradora)</template>.
            </p>
            <b-field v-if="selectedPersonal" label="Persona" horizontal>
              <b-autocomplete
                v-model="userNameSearch"
                placeholder="Persona"
                :keep-first="false"
                :open-on-focus="true"
                :data="filteredUsers"
                field="username"
                @select="option => (form.users_permissions_user = option ? option.id : null)"
                :clearable="true"
              >
              </b-autocomplete>
            </b-field>
            <b-field v-else label="Persona" horizontal>
              <span class="festive-everyone">Tothom</span>
            </b-field>
            <b-field :label="texts.typeLabel" class="has-check" horizontal v-if="hasTypes">
              <radio-picker
                v-model="form.festive_type"
                :options="festiveTypesObj"
              ></radio-picker>
            </b-field>
        </section>
        <footer class="modal-card-foot">
          <button class="button" type="button" @click="cancel">Cancel·la</button>
          <button v-if="form.id > 0 && !readOnlyCommon" class="button is-danger" type="button" @click="trashModal(form)">Esborra</button>
          <button v-if="!readOnlyCommon" class="button is-primary" :disabled="!enabled" native-type="submit">D'acord</button>          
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
import service from '@/service/index'
import { findCurrentUser } from '@/domain/currentUser'
import RadioPicker from '@/components/RadioPicker.vue'
import moment from 'moment'
import { festiveRangeDates } from '@/domain/workdayLog.js'
import { mapState } from 'pinia'
import { useMainStore } from '@/stores/main.js'
import ModalBox from '@/components/ModalBox.vue'
import { FESTIVE, KIND_TEXTS, offeredTypes } from '@/domain/festiveKinds'

export default {
  name: 'ModalBoxDedication',
  emits: ["cancel", "delete", "submit"],
  components: { RadioPicker, ModalBox },
  props: {
    isActive: {
      type: Boolean,
      default: false
    },
    festiveObject: {
      type: Object,
      default: null
    },
    // holidays for everyone (non-personal types, issues/140): since issues/499
    // they are entered only in Taules auxiliars, so Hores shows them read-only
    canEditCommon: {
      type: Boolean,
      default: false
    },
    // for an admin: the link to them in Taules auxiliars › Calendari
    commonLink: {
      type: String,
      default: ''
    },
    festiveTypes: {
      type: Array,
      default: []
    },
    // «absence» (button «Absència»: absences and one's own holidays, issues/499)
    // or «festive» (a holiday for everyone, looked at), issues/477
    kind: {
      type: String,
      default: FESTIVE
    },
    users: {
      type: Array,
      default: []
    },
    // the person of the Hores filter: a new day off is hers (issues/499)
    person: {
      type: Number,
      default: null
    }
  },
  data () {
    return {
      isModalActive: false,
      isLoading1: false,
      isLoading2: false,
      hasTypes: false,
      form: {
        date: null,
        endDate: null,
        festive_type: null,
        users_permissions_user: null,
      },
      festiveTypesObj: {},
      userNameSearch: '',
      trashObject: null,
      isDeleteModalActive: false,
    }
  },
  computed: {
    ...mapState(useMainStore, ['userName']),
    texts () {
      return KIND_TEXTS[this.kind] || KIND_TEXTS[FESTIVE]
    },
    enabled () {
      return this.form.date // && this.form.festive_type
    },
    selectedType () {
      return this.festiveTypes.find(f => f.id == this.form.festive_type) || null
    },
    // a type for everyone has no person
    selectedPersonal () {
      return !this.selectedType || this.selectedType.personal !== false
    },
    // someone who isn't an admin looking at a holiday for everyone
    readOnlyCommon () {
      return !this.canEditCommon && !this.selectedPersonal
    },
    filteredUsers () {
      return this.users.filter(option => {
        return (
          option.username
            .toString()
            .toLowerCase()
            .indexOf(this.userNameSearch.toLowerCase()) >= 0
        )
      })
    },
    trashObjectName () {
      if (this.trashObject) {
        return this.trashObject.name
      }

      return null
    }
  },
  watch: {
    'form.festive_type' () {
      if (!this.selectedPersonal) {
        this.form.users_permissions_user = null
        this.userNameSearch = ''
      }
    },
    isActive (newValue) {
      this.isModalActive = newValue
      if (newValue) {
        this.show()
      } else {
        this.cancel()
      }
    }
  },
  methods: {    
    show () {
      // the types of the button's kind (issues/477): personal types first; the
      // ones for everyone only for admins, or to show the holiday for everyone
      // being looked at (issues/140)
      const editingType = this.festiveObject && this.festiveObject.festive_type ? this.festiveObject.festive_type.id : null
      const offered = offeredTypes({ types: this.festiveTypes, kind: this.kind, canEditCommon: this.canEditCommon, editingType })
      this.festiveTypesObj = {}
      for (const f of offered) {
        this.festiveTypesObj[f.id] = f.personal === false ? `${f.name} (totes)` : f.name
      }
      this.hasTypes = offered.length > 0

      if (this.festiveObject) {
        this.form.date = this.festiveObject.date ? moment(this.festiveObject.date, 'YYYY-MM-DD').toDate() : null
        this.form.endDate = null
        this.form.festive_type = editingType
        this.form.users_permissions_user = this.festiveObject.users_permissions_user ? this.festiveObject.users_permissions_user.id : null
        this.userNameSearch = this.festiveObject.users_permissions_user ? this.festiveObject.users_permissions_user.username : ''
        this.form.id = this.festiveObject.id
      } else {
        this.form.date = moment(moment().format('YYYY-MM-DD'), 'YYYY-MM-DD').toDate()
        this.form.endDate = null
        // the first offered type (it used to be the first of all, a type for everyone not offered)
        this.form.festive_type = offered.length ? offered[0].id : null
        this.form.users_permissions_user = null
        this.userNameSearch = ''
        this.form.id = 0
      }

      const user = (this.person && this.users.find(u => u.id === this.person)) || findCurrentUser(this.users)
      if (this.selectedPersonal && user && user.id && this.form.users_permissions_user === null) {
        this.userNameSearch = user.username
        this.form.users_permissions_user = user.id
      }
    },
    cancel () {
      this.$emit('cancel')
    },
    commitDate (event) {
      // leaving the field makes the datepicker read what was typed
      if (event && event.target && typeof event.target.blur === 'function') {
        event.target.blur()
      }
    },
    submit () {   
      const festiveType = this.festiveTypes.find(f => f.id == this.form.festive_type)
      if (festiveType.personal && this.form.users_permissions_user === null) {
        this.$buefy.snackbar.open({
          message: 'Ha d\'haver una persona als festius personals',
          queue: false
        })
      }
      else if (festiveType.personal === false && this.form.users_permissions_user !== null) {
        this.$buefy.snackbar.open({
          message: 'Has de marcar un tipus de festiu',
          queue: false
        })
      }
      else if (this.form.endDate && moment(this.form.date).isAfter(this.form.endDate)) {
        this.$buefy.snackbar.open({
          message: 'La data final ha de ser més gran que la inicial',
          queue: false
        })
      }
      else if (this.form.endDate) {
        // the days that will be saved: weekends are skipped (issues/274)
        const diff = festiveRangeDates(this.form.date, this.form.endDate).length
        const texts = KIND_TEXTS[this.kind] || KIND_TEXTS[FESTIVE]
        this.$buefy.dialog.confirm({
            message: `Atenció, estàs a punt de crear ${diff} ${diff === 1 ? texts.one : texts.many} (sense els caps de setmana). Vols continuar?`,
            onConfirm: async () => {
              this.$emit('submit', this.form)
            },
            onCancel: () => { return false }
        })
      }
      else {
        this.$emit('submit', this.form)
      }
    },
    trashModal (trashObject) {
      this.trashObject = trashObject
      this.isDeleteModalActive = true
    },
    trashCancel () {
      this.isDeleteModalActive = false
    },
    async trashConfirm () {
      this.isDeleteModalActive = false
      this.$emit('delete', this.form)
    },
  }
}
</script>
<style>
.modal-card-dedication .field:not(:last-child){
  margin-bottom: 1.5rem;
}
.modal-card-dedication .modal-card-body {
  max-height: calc(100vh - 200px);
}
/* the calendars open over the page (append-to-body): no room kept below the
   fields for them, which left the dialog half empty (issues/499) */
.festive-everyone {
  display: inline-block;
  padding-top: .375rem;
  font-weight: 600;
}
</style>
