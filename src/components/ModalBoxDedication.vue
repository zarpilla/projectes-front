<template>
  <!-- A dialog, or with `panel` a side panel next to the calendar: the same
       form on every view of «Hores» (issues/492): Data, Hores, Entrada and
       Sortida. With an entry and an exit the hours are theirs; without an entry
       the hours are «Sense hora». -->
  <component
    :is="panel ? 'div' : 'b-modal'"
    v-if="!panel || isActive"
    v-bind="shellAttrs"
    v-on="shellListeners"
  >
    <div class="modal-card-dedication" :class="panel ? 'dedication-panel' : 'modal-card'">
      <header class="modal-card-head">
        <div>
          <p class="modal-card-title">{{ title || "Hores" }}</p>
          <p v-if="headSubtitle" class="dedication-sub">{{ headSubtitle }}</p>
        </div>
        <button v-if="panel" type="button" class="delete" aria-label="Tanca" @click="cancel" />
      </header>
      <form @submit.prevent="submit">
        <section class="modal-card-body a-form dedication-form">
          <b-field label="Data" class="is-half">
            <b-datepicker
              v-model="form.date"
              :show-week-number="false"
              :locale="'ca-ES'"
              :first-day-of-week="1"
              icon="calendar-today"
              :editable="true"
              trap-focus
            >
            </b-datepicker>
          </b-field>
          <template v-if="counter === null">
            <b-field label="Hores" class="is-half">
              <b-input
                v-model="form.hours"
                placeholder="Hores"
                name="hours"
                aria-label="Hores"
                :disabled="hoursFromTimes"
              />
            </b-field>
            <b-field label="Entrada" class="is-half">
              <input v-model="form.hour_in" class="input" type="time" step="60" aria-label="Entrada">
            </b-field>
            <b-field label="Sortida" class="is-half">
              <input v-model="form.hour_out" class="input" type="time" step="60" aria-label="Sortida">
            </b-field>
          </template>
          <b-field label="Començament" v-if="counter != null" horizontal class="is-half">
            <b-field>
              <b-input
                v-model="counterDisplayStartTime"
                placeholder="Hores"
                name="hours"
                :disabled="counter !== null"
              />
            </b-field>
          </b-field>
          <b-field label="Temps dedicat" v-if="counter != null" horizontal class="is-half">
            <b-field>
              <b-input
                v-model="counterDisplayTime"
                placeholder="Hores"
                name="hours"
                :disabled="counter !== null"
              />
            </b-field>
          </b-field>
          <!-- Enter picks from the open list, and saves once it is closed: the
               autocomplete swallows every Enter (issues/492) -->
          <b-field label="Projecte" :horizontal="!panel" @keydown.enter.capture="enterOnPicker('projectInput')">
            <b-autocomplete
              ref="projectInput"
              v-model="projectNameSearch"
              :placeholder="form.hour_in ? 'Sense projecte' : 'Projecte'"
              :keep-first="false"
              :open-on-focus="true"
              :data="filteredProjects"
              field="name"
              @select="selectProject"
              @update:model-value="projectChanged()"
              :clearable="true"
            >
            </b-autocomplete>
          </b-field>
          <b-field v-if="canPickPerson && !personFixed" label="Persona" :horizontal="!panel" @keydown.enter.capture="enterOnPicker('personInput')">
            <b-autocomplete
              ref="personInput"
              v-model="userNameSearch"
              placeholder="Persona"
              :keep-first="false"
              :open-on-focus="true"
              :data="filteredUsers"
              field="username"
              @select="
                option =>
                  (form.users_permissions_user = option ? option.id : null)
              "
              :disabled="counter !== null"
              :clearable="true"
            >
            </b-autocomplete>
          </b-field>
          <b-field label="Descripció" :horizontal="!panel">
            <b-field>
              <b-input
                v-model="form.description"
                placeholder="Descripció"
                name="description"
              />
            </b-field>
          </b-field>
          <b-field
            label="Tipus dedicació"
            class="has-check"
            :horizontal="!panel"
            v-if="!isLoading1 && dedicationTypes && hasDedications && (form.project || !form.hour_in)"
          >
            <radio-picker
              v-model="form.dedication_type"
              :options="dedicationTypes"
            ></radio-picker>
          </b-field>
          <b-field
            label="Funció"
            class="has-check"
            :horizontal="!panel"
            v-if="!isLoading2 && activityTypes && hasActivities && (form.project || !form.hour_in)"
          >
            <radio-picker
              v-model="form.activity_type"
              :options="activityTypes"
              @update:model-value="activityTypeChanged"
            ></radio-picker>
          </b-field>
          <b-field
            label="Tasca"
            class="has-check"
            :horizontal="!panel"
            v-if="!isLoading2 && hasTasks && (form.project || !form.hour_in)"
          >
            <radio-picker
              v-model="form.task"
              :options="tasksRadio"
            ></radio-picker>
          </b-field>
          <!-- <hr />
            <b-field horizontal>
              <b-field grouped>
                <div class="control">
                  <b-button native-type="submit" type="is-primary"
                    >Guardar</b-button
                  >
                </div>
              </b-field>
            </b-field> -->
          <p v-if="note || entryNote" class="dedication-note">{{ note || entryNote }}</p>
        </section>
        <footer class="modal-card-foot">
          <button
            v-if="counter == null"
            class="button"
            type="button"
            @click="cancel"
          >
            Cancel·la
          </button>
          <button
            v-if="canDelete"
            class="button is-danger"
            type="button"
            @click="trashModal(form)"
          >
            Esborra
          </button>
          <button
            v-if="counter == null"
            class="button is-primary"
            :class="{ 'is-loading': saving }"
            :disabled="!enabled || saving"
            type="submit"
          >
            {{ panel ? "Desa" : "D'acord" }}
          </button>

          <button
            v-if="counter !== null"
            class="button is-danger"
            type="button"
            :disabled="saving"
            @click="trashModal(form)"
          >
            Elimina Comptador
          </button>
          <button
            v-if="counter !== null"
            class="button"
            type="button"
            @click="counterContinue"
          >
            Continua
          </button>
          <button
            v-if="counter !== null"
            class="button is-primary"
            :class="{ 'is-loading': saving }"
            :disabled="!enabled || saving"
            native-type="submit"
          >
            Fi de l'activitat
          </button>
        </footer>
      </form>
    </div>

    <modal-box
      :is-active="isDeleteModalActive"
      :trash-object-name="trashObjectName"
      @confirm="trashConfirm"
      @cancel="trashCancel"
    />
  </component>
</template>

<script>
import service from "@/service/index";
import RadioPicker from "@/components/RadioPicker.vue";
import moment from "moment";
import { mapState } from "pinia"
import { useMainStore } from "@/stores/main.js";
import ModalBox from "@/components/ModalBox.vue";
import TimeCounter from "@/components/TimeCounter.vue";
import { counterElapsed, relationId } from "@/service/timeCounter";
import { formatNumber } from "@/helpers/format-number";
import { findCurrentUser, currentUserId } from "@/domain/currentUser";
import { dedicationTaskOptions } from "@/domain/tasks";
import { canPickPerson, storedPermissions } from "@/domain/routeAccess";
import { parseHours } from "@/domain/hoursInput";
import { timeToMinutes, minutesToTime } from "@/domain/hoursCalendar.js";

// «09:15» → 555; null when empty or not a time
const timeMinutes = value => (value ? timeToMinutes(value) : null);
const clockLabel = minutes => minutesToTime(minutes).slice(0, 5);

// the same hours, a slot of them or a new one at the same place and time
const entryKey = o => o && [o.id || 0, o.slotId || null, o.date || null, o.hour_in || "", o.hour_out || ""].join("|");
const sameEntry = (a, b) => !!(a && b) && entryKey(a) === entryKey(b);

export default {
  name: "ModalBoxDedication",
  emits: ["cancel", "counter-continue", "delete", "submit"],
  components: { RadioPicker, ModalBox, TimeCounter },
  props: {
    isActive: {
      type: Boolean,
      default: false
    },
    dedicationObject: {
      type: Object,
      default: null
    },
    projects: {
      type: Array,
      default: []
    },
    counter: {
      type: Object,
      default: null
    },
    users: {
      type: Array,
      default: []
    },
    // the parent is saving: the action buttons wait (issues/098)
    saving: {
      type: Boolean,
      default: false
    },
    // a side panel instead of a dialog (issues/492)
    panel: {
      type: Boolean,
      default: false
    },
    // the person is the view's (Setmana / Dia): no «Persona» field
    personFixed: {
      type: Boolean,
      default: false
    },
    title: {
      type: String,
      default: ""
    },
    // a line under the fields (what the slot counts)
    note: {
      type: String,
      default: ""
    }
  },
  data() {
    return {
      canPickPerson: canPickPerson(storedPermissions()),
      isModalActive: false,
      isLoading1: false,
      isLoading2: false,
      hasDedications: false,
      hasActivities: false,
      hasTasks: false,
      form: {
        description: null,
        hours: null,
        date: null,
        project: null,
        users_permissions_user: null,
        dedication_type: null,
        activity_type: null,
        counter: null,
        uid_ical: null,
        slotId: null,
        hour_in: "",
        hour_out: ""
      },
      // projects: [],
      dedicationTypes: {},
      activityTypes: {},
      tasksRadio: {},
      // users: [],
      userNameSearch: "",
      projectNameSearch: "",
      trashObject: null,
      isDeleteModalActive: false,
      counterDisplayTime: "",
      counterDisplayStartTime: "",
      counterDisplayTimeInHours: "",
      counterInterval: 0,
      // the form as it was opened, to tell changes not saved (isDirty)
      snapshot: null
    };
  },
  computed: {
    headSubtitle() {
      const parts = [];
      if (this.userNameSearch) parts.push(this.userNameSearch);
      if (this.form && this.form.date) parts.push(moment(this.form.date).format("dddd D MMMM [de] YYYY"));
      return parts.join(" · ");
    },
    ...mapState(useMainStore, ["userName"]),
    shellAttrs() {
      return this.panel
        ? { role: "region", "aria-label": this.title || "Hores" }
        : { modelValue: this.isModalActive, hasModalCard: true };
    },
    shellListeners() {
      return this.panel
        ? {}
        : { "update:modelValue": v => (this.isModalActive = v), cancel: this.cancel };
    },
    // the entry and the exit typed, in minutes (null when empty)
    timesTyped() {
      return { start: timeMinutes(this.form.hour_in), end: timeMinutes(this.form.hour_out) };
    },
    // an entry and an exit: the hours are theirs; an open slot has none yet
    hoursFromTimes() {
      const { start, end } = this.timesTyped;
      if (this.counter) return false;
      return (start !== null && end !== null) || (start !== null && !!this.form.slotId);
    },
    // what saving does with the times typed
    entryNote() {
      if (this.counter) return "";
      const { start, end } = this.timesTyped;
      if (start === null) {
        if (!this.form.slotId) return "";
        return this.form.project
          ? "Sense entrada: el tram surt del registre de jornada i les hores queden «Sense hora»."
          : "Les hores fitxades sense projecte necessiten l'entrada.";
      }
      if (end === null) {
        if (this.form.slotId) return "Sense sortida: la franja és oberta.";
        const hours = parseHours(this.form.hours);
        if (hours > 0) return `Sortida a les ${clockLabel(start + Math.round(hours * 60))}: l'entrada més les hores.`;
        return "Sense sortida ni hores: la franja quedarà oberta.";
      }
      const minutes = end - start;
      if (minutes <= 0) return "La sortida ha de ser després de l'entrada.";
      const project = this.projects.find(p => p.id === this.form.project);
      if (project) return `Compta ${formatNumber(minutes / 60, 2, 0)} h a «${project.name}» aquest dia.`;
      const h = Math.floor(minutes / 60);
      const m = String(minutes % 60).padStart(2, "0");
      return `${h} h ${m} fitxades sense projecte: tria'n un perquè comptin com a hores dedicades. Si només n'hi va una part, ajusta l'entrada i la sortida.`;
    },
    canDelete() {
      return this.form.id > 0 || !!this.form.slotId;
    },
    enabled() {
      if (!this.form.date) return false;
      if (this.counter) {
        return !!(this.form.project && this.form.hours && this.form.users_permissions_user);
      }
      const { start, end } = this.timesTyped;
      if (start !== null) return end === null || end > start;
      return !!(this.form.project && this.form.hours && this.form.users_permissions_user);
    },
    filteredUsers() {
      return this.users.filter(option => {
        return (
          option.username
            .toString()
            .toLowerCase()
            .indexOf(this.userNameSearch.toLowerCase()) >= 0
        );
      });
    },
    filteredProjects() {
      // active & not mother; an entry keeps its own project in the list. The
      // project of saved hours can be changed now (it was locked since 2021:
      // the backend refreshes both projects' totals, issues/492)
      const own = this.dedicationObject && this.dedicationObject.project && this.dedicationObject.project.id;
      const projects = this.projects.filter(
        p =>
          p.id === own ||
          (p.project_state && p.project_state.can_assign_activities === true && !p.is_mother)
      );
      return projects.filter(option => {
        return (
          option.name
            .toString()
            .toLowerCase()
            .indexOf(this.projectNameSearch.toLowerCase()) >= 0
        );
      });
    },
    trashObjectName() {
      if (this.trashObject) {
        return this.trashObject.name;
      }

      return null;
    }
  },
  watch: {
    // an entry and an exit: the hours are the time between them
    timesTyped({ start, end }) {
      if (this.counter || start === null || end === null || end <= start) return;
      this.form.hours = formatNumber((end - start) / 60, 2, 0);
    },
    isActive(newValue) {
      this.isModalActive = newValue;
      if (newValue) {
        this.show();
        this.keepInSight();
      } else {
        this.cancel();
      }
    },
    // the panel stays open while another entry is clicked; the same hours
    // drawn again (the clock or a save elsewhere reloads them) keep what is
    // being typed (issues/492)
    dedicationObject(now, before) {
      if (!(this.panel && this.isActive)) return;
      if (this.isDirty() && sameEntry(now, before)) return;
      this.show();
    },
    // the dedication types, and the tasks of the project picked, make it
    // taller once they are in (issues/504)
    isLoading1(now) {
      if (!now) this.keepInSight();
    },
    isLoading2(now) {
      if (!now) this.keepInSight();
    }
  },
  methods: {
    // the panel fits in the window and scrolls inside (CSS): opened, or grown
    // with the tasks of a project, the whole of it comes into sight. It opens
    // by its day, often half under the window, and the tasks at its end were
    // out of reach (issues/504)
    keepInSight() {
      if (!this.panel) return;
      this.$nextTick(() => {
        const el = this.$el;
        if (this.isActive && el && typeof el.scrollIntoView === "function") {
          el.scrollIntoView({ block: "nearest" });
        }
      });
    },
    show() {
      this.snapshot = null;
      let loading = Promise.resolve();
      this.isLoading1 = true;
      this.isLoading2 = true;

      if (this.dedicationObject) {
        this.form.description = this.dedicationObject.description
          ? this.dedicationObject.description
          : null;
        this.form.date = this.dedicationObject.date
          ? moment(this.dedicationObject.date, "YYYY-MM-DD").toDate()
          : null;
        this.form.activity_type = this.dedicationObject.activity_type
          ? this.dedicationObject.activity_type.id
          : null;
        this.form.task = this.dedicationObject.task
          ? this.dedicationObject.task.id
          : null;
        this.form.dedication_type = this.dedicationObject.dedication_type
          ? this.dedicationObject.dedication_type.id
          : null;
        // «3,5», as the rest of the app; saving reads the comma (issues/181)
        this.form.hours = this.dedicationObject.hours == null ? null : formatNumber(this.dedicationObject.hours, 3);
        this.form.project = this.dedicationObject.project
          ? this.dedicationObject.project.id
          : null;
        this.form.users_permissions_user = this.dedicationObject
          .users_permissions_user
          ? this.dedicationObject.users_permissions_user.id
          : null;
        this.form.uid_ical = this.dedicationObject.uid_ical;
        this.form.id = this.dedicationObject.id;
        this.form.slotId = this.dedicationObject.slotId || null;
        this.form.hour_in = this.dedicationObject.hour_in || "";
        this.form.hour_out = this.dedicationObject.hour_out || "";
        this.userNameSearch = this.dedicationObject.users_permissions_user
          ? this.dedicationObject.users_permissions_user.username
          : "";
        // an hour without a project comes as { id: null, name: "Sense projecte" } (issues/062)
        this.projectNameSearch = this.dedicationObject.project && this.dedicationObject.project.id
          ? this.dedicationObject.project.name
          : this.dedicationObject.uid_word
          ? this.dedicationObject.uid_word
          : "";

        this.form.counter = null;
        loading = this.projectChanged();
      } else {
        this.form.description = null;
        this.form.date = moment().toDate();
        this.form.activity_type = null;
        this.form.task = null;
        this.form.dedication_type = null;
        this.form.hours = null;
        this.form.project = null;
        this.form.uid_ical = null;
        this.form.users_permissions_user = null;
        this.userNameSearch = "";
        this.projectNameSearch = "";
        this.form.id = 0;
        this.form.slotId = null;
        this.form.hour_in = "";
        this.form.hour_out = "";

        this.form.counter = null;

        if (this.counter) {
          this.form.counter = this.counter;
          // the choices kept on "Continua" (issues/051), ids or populated
          this.form.activity_type = relationId(this.counter.activity_type);
          this.form.dedication_type = relationId(this.counter.dedication_type);
          this.form.task = relationId(this.counter.task);
          if (this.counter.project && this.counter.project.id) {
            this.form.project = this.counter.project.id;
            this.projectNameSearch = this.counter.project.name;
            this.projectChanged({
              applyDefaultDedication: this.form.dedication_type === null
            });
          }
          if (this.counter.description) {
            this.form.description = this.counter.description;
          }
        }
      }
      service({ requiresAuth: true, cached: true })
        .get("dedication-types")
        .then(r => {
          this.hasDedications = false;
          for (var i in r.data) {
            this.dedicationTypes[r.data[i].id] = r.data[i].name;
            this.hasDedications = true;
          }
          this.isLoading1 = false;
        });

      const user = findCurrentUser(this.users);
      if (user && user.id && this.form.users_permissions_user === null) {
        this.userNameSearch = user.username;
        this.form.users_permissions_user = user.id;
      } else if (!this.canPickPerson && this.form.users_permissions_user === null) {
        this.form.users_permissions_user = currentUserId();
      }

      if (this.counter) {
        this.doCounter();
      }
      // once the project's defaults and the hours of the times are in
      Promise.resolve(loading)
        .catch(() => {})
        .then(() => this.$nextTick())
        .then(() => {
          this.snapshot = this.formKey();
        });
    },
    // what the form would save, the same however it was typed («1,5» = «1:30»)
    formKey() {
      const f = this.form;
      const hours = parseHours(f.hours);
      return JSON.stringify([
        f.date ? moment(f.date).format("YYYY-MM-DD") : null,
        Number.isNaN(hours) ? String(f.hours) : hours,
        f.hour_in || "",
        f.hour_out || "",
        f.project || null,
        f.users_permissions_user || null,
        f.description || "",
        f.dedication_type || null,
        f.activity_type || null,
        f.task || null
      ]);
    },
    // changes not saved since it was opened (issues/492)
    isDirty() {
      return this.snapshot !== null && this.formKey() !== this.snapshot;
    },
    doCounter() {
      this.counterInterval = setInterval(() => {
        const elapsed = counterElapsed(this.counter);
        if (!elapsed) {
          return;
        }
        this.counterDisplayTime = elapsed.display;
        this.counterDisplayStartTime = elapsed.start.format("DD/MM/YYYY HH:mm:ss");
        this.form.hours = formatNumber(elapsed.inHours, 3);
      }, 1000);
    },
    cancel() {
      clearInterval(this.counterInterval);
      this.$emit("cancel");
    },
    // Enter on Projecte / Persona: picks while their list is open, saves after
    enterOnPicker(ref) {
      const picker = this.$refs[ref];
      if (picker && picker.isActive) return;
      if (this.enabled && this.counter === null) this.submit();
    },
    submit() {
      if (this.saving) {
        return;
      }
      // if (typeof this.form.date.getMonth === 'function') {
      //   this.form.date = moment(this.form.date).format('YYYY-MM-DD')
      // }
      clearInterval(this.counterInterval);
      this.$emit("submit", this.form);
    },
    // Picking a Funció only filters the tasks: it must not reset the
    // dedication type to the project's default (issues/051)
    // Another project picked: the task (and the Funció, if the new project has
    // not got it) belonged to the old one. Kept, the hours of project B were saved
    // with a task of project A, now that saved hours can change project
    // (issues/492). Only on a pick: opening an entry keeps what it has.
    selectProject(option) {
      const next = option ? option.id : null;
      if (next !== this.form.project) {
        this.form.task = null;
        const project = this.projects.find(p => p.id === next);
        const types = ((project && project.global_activity_types) || []).map(a => a.id);
        if (this.form.activity_type && !types.includes(this.form.activity_type)) {
          this.form.activity_type = null;
        }
      }
      this.form.project = next;
      // the new project's Funció and tasks (the name typed may come first)
      this.projectChanged();
    },
    activityTypeChanged() {
      return this.projectChanged({ applyDefaultDedication: false });
    },
    async projectChanged({ applyDefaultDedication = true } = {}) {
      if (this.form.project) {
        this.isLoading2 = true;
        const project = this.projects.find(p => p.id === this.form.project);
        if (!project) {
          this.isLoading2 = false;
          return;
        }

        this.activityTypes = {};
        this.hasActivities = false;
        (project.global_activity_types || []).forEach(a => {
          this.activityTypes[a.id] = a.name;
          this.hasActivities = true;
        });
        
        if (!this.form.id && applyDefaultDedication) {
          if (
            project.default_dedication_type &&
            project.default_dedication_type.id &&
            this.form.dedication_type == null
          ) {
            this.form.dedication_type = project.default_dedication_type.id;
          } else if (
            project.default_dedication_type === null &&
            this.form.dedication_type == null
          ) {
            this.form.dedication_type = null;
          } else if (project.default_dedication_type) {
            this.form.dedication_type = relationId(
              project.default_dedication_type
            );
          }
        }

        this.hasTasks = false;
        this.tasksRadio = {};
        if (project && project.id) {
          let query = "tasks?_limit=-1&_where[archived_eq]=false";
          query += "&_where[project_eq]=" + project.id;
          const [tasks, states] = await Promise.all([
            service({ requiresAuth: true }).get(query).then(r => r.data),
            service({ requiresAuth: true, cached: true })
              .get("task-states?_sort=order")
              .then(r => r.data)
              .catch(() => []) // no states: nothing counts as finished
          ]);
          this.tasksRadio = { 0: "Cap" };
          // finished tasks («Acabades») are left out, but the hour's own task
          // is kept (issues/481)
          dedicationTaskOptions(tasks, states, {
            activityType: this.form.activity_type,
            currentId: this.form.task
          }).forEach(t => {
            this.tasksRadio[t.id] = t.name;
            this.hasTasks = true;
          });
        }

        this.isLoading2 = false;
      }
    },
    counterContinue() {
      this.$emit("counter-continue", {
        counter: this.counter,
        project: this.form.project,
        description: this.form.description,
        activity_type: this.form.activity_type,
        dedication_type: this.form.dedication_type,
        task: this.form.task
      });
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
      if (this.counter) {
        this.$emit("delete", { counter: this.counter });
      } else {
        this.$emit("delete", this.form);
      }
      clearInterval(this.counterInterval);
    },
    updateCounter(info) {
    }
  }
};
</script>
<style>
.modal-card-dedication .field:not(:last-child) {
  margin-bottom: 1.5rem;
}
.modal-card-dedication .modal-card-body {
  max-height: calc(100vh - 200px);
}
/* Redesign A: labels on top, date and hours side by side */
.modal-card-dedication .dedication-form {
  gap: 1rem 1.25rem;
}
.modal-card-dedication .dedication-form > .field {
  margin-bottom: 0 !important;
}
.modal-card-dedication .dedication-form > .field.is-half {
  grid-column: auto;
}
.modal-card-dedication .modal-card-foot {
  justify-content: flex-end;
  /* at 375 px the three timer buttons cut off «Elimina Comptador» (issues/208) */
  flex-wrap: wrap;
  row-gap: .5rem;
}
.modal-card-dedication .dedication-sub {
  margin-top: .125rem;
  font-size: .875rem;
  color: var(--a-muted);
}
.modal-card-dedication .dedication-note {
  grid-column: 1 / -1;
  padding: .5rem .75rem;
  border-radius: 8px;
  background: var(--a-accent-soft);
  font-size: .8125rem;
}
/* the side panel (issues/492): next to the calendar, labels on top, one column */
.dedication-panel {
  display: flex;
  flex-direction: column;
  gap: .75rem;
  padding: 1rem 1.125rem;
  background: var(--a-surface);
  border: 1px solid var(--a-line);
  border-radius: 12px;
}
.dedication-panel .modal-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: .5rem;
  padding: 0;
  background: none;
  border: 0;
}
.dedication-panel .modal-card-title {
  font-size: 1rem;
  font-weight: 800;
}
.dedication-panel .modal-card-body {
  padding: 0;
  max-height: none;
  overflow: visible;
}
/* never taller than the window: the fields scroll inside, between the title
   and the buttons, which stay in sight (issues/504) */
.dedication-panel {
  max-height: calc(100vh - 2rem);
}
.dedication-panel > form {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}
.dedication-panel > form > .modal-card-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* the focus ring of the fields is not cut at the edges */
  padding: 2px;
  margin: -2px;
}
.dedication-panel .dedication-form {
  display: grid;
  /* the date needs more room than the hours */
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: .75rem;
}
.dedication-panel .dedication-form > .field:not(.is-half) {
  grid-column: 1 / -1;
}
.dedication-panel .modal-card-foot {
  padding: .75rem 0 0;
  background: none;
  border: 0;
  justify-content: flex-start;
  flex-wrap: wrap;
  gap: .5rem;
}
/* Desa first, as on the grid; Esborra an outlined red button */
.dedication-panel .modal-card-foot .button {
  margin: 0;
  padding-inline: .875rem;
}
/* long option names (H3 aliances, prospecció i capacitats) wrap in the panel */
.dedication-panel .field.has-check label,
.dedication-panel .field.has-check .control-label {
  white-space: normal;
  min-width: 0;
}
.dedication-panel .field.has-check .field-body,
.dedication-panel .field.has-check .control {
  min-width: 0;
  flex-wrap: wrap;
}
/* a grouped field keeps each option from shrinking: a long task overflowed */
.dedication-panel .field.has-check .field.is-grouped > .control {
  flex-shrink: 1;
  max-width: 100%;
}
.dedication-panel .field.has-check .b-radio.radio {
  align-items: flex-start;
  max-width: 100%;
}
.dedication-panel .modal-card-foot .button.is-primary {
  order: -1;
}
.dedication-panel .modal-card-foot .button.is-danger {
  margin-left: auto;
  background: var(--a-surface);
  border: 1px solid currentColor;
  color: var(--a-neg, #b91c1c);
}
@media screen and (max-width: 768px) {
  .modal-card-dedication .dedication-form > .field.is-half {
    grid-column: 1 / -1;
  }
}
</style>
