<template>
  <!-- Redesign A, Tasques · Llista (mockup A-Tasques-Llista): grouped table with inline
       state and due date, and actions on the selected tasks -->
  <div class="tasks-list">
    <div v-if="selected.length" class="tl-bulk" role="region" aria-label="Accions sobre les seleccionades">
      <b>{{ selected.length }} {{ selected.length === 1 ? "seleccionada" : "seleccionades" }}</b>
      <b-dropdown aria-role="list">
        <template #trigger>
          <b-button size="is-small" icon-right="menu-down">Estat</b-button>
        </template>
        <b-dropdown-item v-for="s in states" :key="s.id" aria-role="listitem" @click="bulk({ task_state: s.id })">
          {{ s.name }}
        </b-dropdown-item>
      </b-dropdown>
      <b-dropdown v-if="topics.length" aria-role="list" :scrollable="true" max-height="18rem">
        <template #trigger>
          <b-button size="is-small" icon-right="menu-down">Tema</b-button>
        </template>
        <b-dropdown-item v-for="t in topicOptions" :key="t.id" aria-role="listitem" @click="bulk({ task_topic: t.id || null })">
          {{ t.name }}
        </b-dropdown-item>
      </b-dropdown>
      <b-dropdown aria-role="list" :scrollable="true" max-height="18rem">
        <template #trigger>
          <b-button size="is-small" icon-right="menu-down">Assigna</b-button>
        </template>
        <b-dropdown-item v-for="u in users" :key="u.id" aria-role="listitem" @click="bulkAssign(u)">
          {{ u.username }}
        </b-dropdown-item>
      </b-dropdown>
      <b-dropdown aria-role="list">
        <template #trigger>
          <b-button size="is-small" icon-right="menu-down">Prioritat</b-button>
        </template>
        <b-dropdown-item v-for="p in priorities" :key="p.value" aria-role="listitem" @click="bulk({ priority: p.value })">
          {{ p.label }}
        </b-dropdown-item>
      </b-dropdown>
      <date-field
        :key="bulkDateKey"
        class="tl-bulk-date"
        placeholder="Data límit"
        size="is-small"
        label="Data límit de les seleccionades"
        @change="bulkDate"
      />
      <b-button size="is-small" @click="bulkArchive">Arxiva</b-button>
      <span class="tl-spacer"></span>
      <b-button size="is-small" type="is-ghost" @click="selected = []">Desselecciona</b-button>
    </div>

    <div class="table-wrap">
      <table class="table tl-table">
        <thead>
          <tr>
            <th class="tl-ck">
              <input
                type="checkbox"
                aria-label="Selecciona-les totes"
                :checked="allSelected"
                :indeterminate.prop="selected.length > 0 && !allSelected"
                @change="toggleAll($event.target.checked)"
              >
            </th>
            <th v-for="c in columns" :key="c.key" :class="{ sorted: sortKey === c.key }" :aria-sort="ariaSort(c.key)">
              <button v-if="c.sort" type="button" class="tl-sort" @click="sortBy(c.key)">
                {{ c.title }}<span v-if="sortKey === c.key" aria-hidden="true">{{ sortDir === "asc" ? " ↑" : " ↓" }}</span>
              </button>
              <template v-else>{{ c.title }}</template>
            </th>
          </tr>
        </thead>
        <tbody v-for="g in groups" :key="g.key">
          <tr class="tl-group" :class="{ 'is-late': g.tone === 'late' }">
            <td :colspan="columns.length + 1">
              <button type="button" class="tl-group-btn" :aria-expanded="!collapsed[g.key]" @click="collapsed = { ...collapsed, [g.key]: !collapsed[g.key] }">
                <b-icon :icon="collapsed[g.key] ? 'chevron-right' : 'chevron-down'" custom-size="default" />
                <span class="tl-group-name">{{ g.title }}</span>
                <span class="tl-count">{{ g.tasks.length }}</span>
              </button>
            </td>
          </tr>
          <template v-if="!collapsed[g.key]">
            <tr
              v-for="task in shown(g)"
              :key="g.key + '-' + task.id"
              :class="{ 'is-selected': isSelected(task), 'is-archived': task.archived, 'is-drop': dropOn === task.id, 'is-dragging': dragging && dragging.id === task.id }"
              @dragover="dragOver($event, task)"
              @dragleave="dropOn === task.id && (dropOn = null)"
              @drop.prevent="drop(g, task)"
            >
              <td class="tl-ck">
                <input type="checkbox" :aria-label="'Selecciona «' + task.name + '»'" :checked="isSelected(task)" @change="toggle(task)">
              </td>
              <td class="tl-task">
                <!-- the order of the day (issues/482): drag, or the arrow keys -->
                <button
                  v-if="canReorder(g, task)"
                  type="button"
                  class="tl-grip"
                  :data-grip="task.id"
                  draggable="true"
                  title="Arrossega per ordenar les tasques del dia"
                  :aria-label="'Ordena «' + task.name + '» dins del dia (fletxes amunt i avall)'"
                  @dragstart="dragStart($event, task)"
                  @dragend="dragging = null; dropOn = null"
                  @keydown.up.prevent="step(g, task, -1)"
                  @keydown.down.prevent="step(g, task, 1)"
                ><b-icon icon="drag-vertical" custom-size="default" /></button>
                <a href="#" class="tl-title" @click.prevent="$emit('open', task)"><span v-if="notes.isNew('task', task.id)" class="new-dot" title="Novetat"><span class="is-sr-only">Novetat: </span></span>{{ task.name }}</a>
                <span class="tl-sub">
                  <template v-if="showProject">
                    <template v-if="task.project && task.project.name">{{ task.project.name }}</template>
                    <span v-else class="has-text-muted">Sense projecte</span>
                  </template>
                  <template v-if="task.activity_type && task.activity_type.name"><template v-if="showProject"> · </template><b>{{ task.activity_type.name }}</b></template>
                </span>
                <span v-if="hasMeta(task)" class="tl-metas">
                  <span v-if="task.checklist && task.checklist.length" class="tl-meta" :class="{ 'is-late': overdueChecks(task) > 0 }" :title="checklistTitle(task)">
                    <b-icon icon="format-list-checks" custom-size="default" />{{ task.checklist.filter(c => c.done).length }}/{{ task.checklist.length }}
                  </span>
                  <span v-if="task.documents && task.documents.length" class="tl-meta" title="Documents">
                    <b-icon icon="paperclip" custom-size="default" />{{ task.documents.length }}
                  </span>
                  <span v-if="task.task_comments && task.task_comments.length" class="tl-meta" title="Comentaris">
                    <b-icon icon="comment-outline" custom-size="default" />{{ task.task_comments.length }}
                  </span>
                  <span v-if="task.recurrence" class="tl-meta" :title="recurrenceLabel(task.recurrence)">
                    <b-icon icon="repeat" custom-size="default" />{{ recurrenceLabel(task.recurrence) }}
                  </span>
                  <span v-if="task.archived" class="tag">Arxivada</span>
                  <a v-if="task.archived" href="#" class="tl-restore" @click.prevent="$emit('update', { tasks: [task], patch: { archived: false } })">Recupera</a>
                </span>
              </td>
              <td>
                <b-dropdown aria-role="list" :mobile-modal="false">
                  <template #trigger>
                    <button type="button" class="tl-prio" :class="'is-' + priority(task)" :aria-label="'Prioritat: ' + priorityLabel(priority(task)) + '. Canvia-la'">
                      {{ priorityLabel(priority(task)) }}
                    </button>
                  </template>
                  <b-dropdown-item v-for="p in priorities" :key="p.value" aria-role="listitem" @click="change(task, { priority: p.value })">
                    {{ p.label }}
                  </b-dropdown-item>
                </b-dropdown>
              </td>
              <td>
                <b-dropdown aria-role="list" :mobile-modal="false">
                  <template #trigger>
                    <button type="button" class="tag tl-state" :class="stateClass(task)" :aria-label="'Estat: ' + stateName(task) + '. Canvia l\'estat'">
                      {{ stateName(task) }}<b-icon icon="menu-down" custom-size="default" />
                    </button>
                  </template>
                  <b-dropdown-item
                    v-for="s in states"
                    :key="s.id"
                    aria-role="listitem"
                    @click="change(task, { task_state: s.id })"
                  >
                    {{ s.name }}
                  </b-dropdown-item>
                </b-dropdown>
              </td>
              <td v-if="topics.length">
                <b-dropdown aria-role="list" :mobile-modal="false" :scrollable="true" max-height="18rem">
                  <template #trigger>
                    <button type="button" class="tl-topic" :class="{ 'is-empty': !topicOf(task) }" :aria-label="'Tema: ' + topicName(task) + '. Canvia el tema'">
                      {{ topicName(task) }}<b-icon icon="menu-down" custom-size="default" />
                    </button>
                  </template>
                  <b-dropdown-item
                    v-for="t in topicOptions"
                    :key="t.id"
                    aria-role="listitem"
                    @click="change(task, { task_topic: t.id || null })"
                  >
                    {{ t.name }}
                  </b-dropdown-item>
                </b-dropdown>
              </td>
              <td>
                <span class="tl-people">
                  <span v-for="u in task.users_permissions_users" :key="u.id" class="tl-avatar" :title="u.username">{{ initials(u.username) }}</span>
                </span>
              </td>
              <td class="tl-due" :class="{ 'is-late': overdue(task), 'is-empty': !task.due_date }">
                <date-field
                  :model-value="task.due_date"
                  placeholder="Afegeix data"
                  icon=""
                  size="is-small"
                  :label="'Data límit de «' + task.name + '»'"
                  @change="change(task, { due_date: $event })"
                />
              </td>
              <td class="tl-hours">
                <template v-if="hours(task).estimate !== null || hours(task).done">
                  <div class="tl-hours-row">
                    <b>{{ formatHours(hours(task).done) }}</b>
                    <span v-if="hours(task).estimate !== null" class="has-text-muted">/ {{ formatHours(hours(task).estimate) }}</span>
                  </div>
                  <div v-if="hours(task).estimate" class="tl-bar"><span :class="{ over: hours(task).over }" :style="{ width: hours(task).ratio * 100 + '%' }"></span></div>
                </template>
                <span v-else class="has-text-muted">—</span>
              </td>
              <td class="tl-updated">
                <span :class="{ 'is-stale': stale(task) }" :title="stale(task) ? 'Fa més de 15 dies que no es toca' : ''">{{ updated(task) }}</span>
              </td>
            </tr>
            <tr v-if="hidden(g)" class="tl-more">
              <td></td>
              <td :colspan="columns.length">
                <button type="button" class="tl-link" @click="expanded = { ...expanded, [g.key]: true }">Mostra'n {{ hidden(g) }} més</button>
              </td>
            </tr>
            <tr v-if="g.key !== 'late'" class="tl-add">
              <td></td>
              <td :colspan="columns.length">
                <button type="button" class="tl-link" @click="$emit('add', g.prefill)">
                  <b-icon icon="plus" custom-size="default" />Afegeix una tasca
                </button>
              </td>
            </tr>
          </template>
        </tbody>
        <tbody v-if="!groups.length">
          <tr>
            <td :colspan="columns.length + 1" class="tl-empty">
              Cap tasca amb aquests filtres.
              <button type="button" class="tl-link" @click="$emit('add', {})"><b-icon icon="plus" custom-size="default" />Afegeix una tasca</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script>
import moment from "moment";
import DateField from "@/components/DateField.vue";
import { useNotifications } from "@/stores/notifications";
import {
  groupTasks, sortTasks, sameDay, moveInDay, stepInDay, isOverdue, overdueChecklist, isDone, isStale, updatedLabel, topicColumns, topicId,
  PRIORITIES, priorityOf, priorityLabel, recurrenceLabel, taskHours, formatHours
} from "@/domain/tasks";

const GROUP_LIMIT = 25;

export default {
  name: "TasksList",
  components: { DateField },
  props: {
    tasks: { type: Array, default: () => [] },
    states: { type: Array, default: () => [] },
    // «Temes de tasca» (issues/461): the Tema column only when there are some
    topics: { type: Array, default: () => [] },
    users: { type: Array, default: () => [] },
    groupBy: { type: String, default: "due" },
    loggedHours: { type: Object, default: () => ({}) },
    // inside a project (issues/509) the project name under each task says nothing
    showProject: { type: Boolean, default: true }
  },
  emits: ["open", "update", "add", "reorder"],
  data() {
    return {
      sortKey: "due",
      sortDir: "asc",
      selected: [],
      dragging: null,
      dropOn: null,
      bulkDateKey: 0,
      collapsed: {},
      expanded: {},
      today: moment().format("YYYY-MM-DD"),
      priorities: PRIORITIES,
    };
  },
  computed: {
    // the tasks with news for her (issues/462)
    notes() {
      return useNotifications();
    },
    columns() {
      return [
        { key: "name", title: "Tasca", sort: true },
        { key: "priority", title: "Prioritat", sort: true },
        { key: "state", title: "Estat", sort: true },
        ...(this.topics.length ? [{ key: "topic", title: "Tema", sort: true }] : []),
        { key: "people", title: "Persones" },
        { key: "due", title: "Data límit", sort: true },
        { key: "hours", title: "Hores" },
        { key: "updated", title: "Actualitzada", sort: true }
      ];
    },
    // the topics by order, then «Sense tema»
    topicOptions() {
      return topicColumns(this.topics);
    },
    groups() {
      const sorted = sortTasks(this.tasks, this.sortKey, this.sortDir, this.states, this.topics);
      return groupTasks(sorted, this.groupBy, this.states, this.today, this.topics);
    },
    allSelected() {
      return this.tasks.length > 0 && this.tasks.every(t => this.selected.includes(t.id));
    },
    selectedTasks() {
      return this.tasks.filter(t => this.selected.includes(t.id));
    }
  },
  watch: {
    // tasks that leave the list (a filter, an archive) leave the selection too
    tasks(list) {
      const ids = new Set(list.map(t => t.id));
      if (this.selected.some(id => !ids.has(id))) this.selected = this.selected.filter(id => ids.has(id));
    }
  },
  methods: {
    priority: priorityOf,
    priorityLabel,
    recurrenceLabel,
    formatHours,
    hours(task) {
      return taskHours(task, this.loggedHours);
    },
    shown(g) {
      return this.expanded[g.key] ? g.tasks : g.tasks.slice(0, GROUP_LIMIT);
    },
    hidden(g) {
      return this.expanded[g.key] ? 0 : Math.max(0, g.tasks.length - GROUP_LIMIT);
    },
    sortBy(key) {
      if (this.sortKey === key) {
        this.sortDir = this.sortDir === "asc" ? "desc" : "asc";
      } else {
        this.sortKey = key;
        this.sortDir = key === "updated" ? "desc" : "asc";
      }
    },
    ariaSort(key) {
      if (this.sortKey !== key) return null;
      return this.sortDir === "asc" ? "ascending" : "descending";
    },
    isSelected(task) {
      return this.selected.includes(task.id);
    },
    toggle(task) {
      this.selected = this.isSelected(task)
        ? this.selected.filter(id => id !== task.id)
        : [...this.selected, task.id];
    },
    toggleAll(on) {
      this.selected = on ? this.tasks.map(t => t.id) : [];
    },
    // the order of the day (issues/482): only sorted by «Data límit», between
    // tasks of the same day of the group
    canReorder(g, task) {
      return this.sortKey === "due" && g.tasks.filter(t => sameDay(t, task)).length > 1;
    },
    dragStart(event, task) {
      this.dragging = task;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", String(task.id));
    },
    dragOver(event, task) {
      if (!this.dragging || !sameDay(this.dragging, task)) return;
      event.preventDefault();
      this.dropOn = task.id;
    },
    drop(g, task) {
      const ids = this.dragging && moveInDay(g.tasks, this.dragging, task);
      this.dragging = null;
      this.dropOn = null;
      if (ids) this.$emit("reorder", ids);
    },
    step(g, task, step) {
      const ids = stepInDay(g.tasks, task, step);
      if (!ids) return;
      this.$emit("reorder", ids);
      // the button moves with its row: keep the focus on it
      this.$nextTick(() => {
        const button = this.$el.querySelector(`[data-grip="${task.id}"]`);
        if (button) button.focus();
      });
    },
    change(task, patch) {
      this.$emit("update", { tasks: [task], patch });
    },
    bulk(patch) {
      this.$emit("update", { tasks: this.selectedTasks, patch });
    },
    bulkAssign(user) {
      this.$emit("update", {
        tasks: this.selectedTasks.filter(t => !(t.users_permissions_users || []).some(u => u.id === user.id)),
        patch: t => ({ users_permissions_users: [...(t.users_permissions_users || []).map(u => u.id), user.id] })
      });
    },
    bulkDate(value) {
      if (value) this.bulk({ due_date: value });
      // back to the empty «Data límit» button
      this.bulkDateKey++;
    },
    bulkArchive() {
      const n = this.selected.length;
      this.$buefy.dialog.confirm({
        title: "Arxiva",
        message: `Arxivar ${n === 1 ? "la tasca seleccionada" : `les ${n} tasques seleccionades`}? Les podràs recuperar amb «Mostra les arxivades».`,
        confirmText: "Arxiva",
        cancelText: "Cancel·la",
        onConfirm: () => {
          this.bulk({ archived: true });
          this.selected = [];
        }
      });
    },
    hasMeta(task) {
      return (task.checklist && task.checklist.length) || (task.documents && task.documents.length) ||
        (task.task_comments && task.task_comments.length) || task.recurrence || task.archived;
    },
    stateName(task) {
      const id = task.task_state && task.task_state.id;
      const s = this.states.find(s => s.id === id);
      return s ? s.name : "—";
    },
    topicOf(task) {
      const id = topicId(task);
      return id ? this.topics.find(t => t.id === id) || task.task_topic : null;
    },
    topicName(task) {
      const topic = this.topicOf(task);
      return topic && topic.name ? topic.name : "Sense tema";
    },
    stateClass(task) {
      if (isDone(task, this.states)) return "is-success is-light";
      const first = this.states.length && this.states.reduce((a, b) => ((b.order ?? 0) < (a.order ?? 0) ? b : a));
      return task.task_state && first && task.task_state.id === first.id ? "" : "is-info is-light";
    },
    overdue(task) {
      return isOverdue(task, this.states, this.today);
    },
    overdueChecks(task) {
      return overdueChecklist(task, this.states, this.today);
    },
    checklistTitle(task) {
      const n = this.overdueChecks(task);
      if (!n) return "Checklist";
      return `Checklist: ${n} ${n === 1 ? "element vençut" : "elements vençuts"}`;
    },
    stale(task) {
      return !isDone(task, this.states) && isStale(task);
    },
    updated(task) {
      return updatedLabel(task.updatedAt || task.updated_at);
    },
    initials(name) {
      const words = String(name || "").split(/[\s._@-]+/).filter(Boolean);
      return words.slice(0, 2).map(w => w[0].toUpperCase()).join("") || "?";
    }
  }
};
</script>

<style scoped>
.tl-grip {
  display: inline-flex;
  align-items: center;
  border: 0;
  padding: 0;
  margin-right: .25rem;
  background: none;
  color: var(--a-muted, #8a8f98);
  cursor: grab;
  vertical-align: middle;
}
.tl-grip:hover,
.tl-grip:focus-visible {
  color: var(--a-accent);
}
tr.is-dragging {
  opacity: .5;
}
tr.is-drop td {
  box-shadow: inset 0 2px 0 var(--a-accent);
}
.tasks-list {
  background: var(--a-surface);
  border: 1px solid var(--a-line);
  border-radius: 12px;
  overflow: hidden;
}
.tl-bulk {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .5rem;
  padding: .625rem 1rem;
  background: var(--a-accent-soft);
  border-bottom: 1px solid var(--a-line);
}
.tl-bulk > b {
  color: var(--a-accent);
  margin-right: .5rem;
}
.tl-topic {
  display: inline-flex;
  align-items: center;
  border: 0;
  padding: 0;
  background: transparent;
  font: inherit;
  font-size: .875rem;
  color: var(--a-fg);
  cursor: pointer;
  white-space: nowrap;
}
.tl-topic.is-empty {
  color: var(--a-muted);
}
.tl-spacer {
  flex: 1;
}
.tl-table {
  width: 100%;
  min-width: 980px;
  margin: 0;
}
.tl-table td {
  vertical-align: top;
}
.tl-ck {
  width: 2.75rem;
  padding-right: 0 !important;
}
.tl-ck input {
  width: 1.0625rem;
  height: 1.0625rem;
  margin-top: .125rem;
  accent-color: var(--a-accent);
  cursor: pointer;
}
.tl-sort {
  border: 0;
  padding: 0;
  background: transparent;
  font: inherit;
  color: inherit;
  text-transform: inherit;
  letter-spacing: inherit;
  cursor: pointer;
}
th.sorted {
  color: var(--a-accent) !important;
}
.tl-task {
  max-width: 28rem;
}
.tl-title {
  display: block;
  font-weight: 700;
  color: var(--a-fg) !important;
  text-decoration: none !important;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tl-title:hover {
  color: var(--a-accent) !important;
}
.tl-sub {
  display: block;
  font-size: .8125rem;
  color: var(--a-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tl-sub b {
  color: var(--a-fg-2);
}
.tl-metas {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .25rem .75rem;
  margin-top: .25rem;
  font-size: .75rem;
  font-weight: 700;
  color: var(--a-muted);
}
.tl-meta {
  display: inline-flex;
  align-items: center;
  gap: .125rem;
}
.tl-meta.is-late {
  color: var(--a-danger-fg);
}
.tl-restore {
  font-weight: 800;
}
.tl-state {
  border: 0;
  cursor: pointer;
  font-weight: 700;
  gap: .125rem;
}
.tl-people {
  display: inline-flex;
}
.tl-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.625rem;
  height: 1.625rem;
  padding: 0 .25rem;
  margin-left: -3px;
  border: 2px solid var(--a-surface);
  border-radius: 999px;
  background: var(--a-chip);
  font-size: .6875rem;
  font-weight: 800;
  color: var(--a-fg);
}
.tl-avatar:first-child {
  margin-left: 0;
}
.tl-due {
  white-space: nowrap;
}
.tl-due :deep(.input) {
  width: 7.5rem;
  height: 1.875rem;
  padding: 0 .375rem;
  margin-top: -.25rem;
  border-color: transparent;
  background: transparent;
  box-shadow: none;
  font-weight: 700;
  color: var(--a-fg);
  cursor: pointer;
}
.tl-due :deep(.input:hover),
.tl-due :deep(.input:focus) {
  border-color: var(--a-input);
  background: var(--a-surface);
}
.tl-due.is-late :deep(.input) {
  color: var(--a-danger-fg);
}
.tl-due.is-empty :deep(.input::placeholder) {
  color: var(--a-muted);
  font-weight: 600;
}
.tl-bulk-date {
  width: 8.5rem;
}
.tl-link.is-muted {
  color: var(--a-muted);
  font-weight: 600;
}
.tl-updated {
  white-space: nowrap;
}
.tl-prio {
  display: inline-flex;
  align-items: center;
  gap: .375rem;
  border: 0;
  padding: .125rem .25rem;
  margin-left: -.25rem;
  border-radius: 6px;
  background: transparent;
  font: inherit;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}
.tl-prio::before {
  content: "";
  width: .5rem;
  height: .5rem;
  border-radius: 2px;
  transform: rotate(45deg);
}
.tl-prio:hover {
  background: var(--a-chip);
}
.tl-prio.is-high { color: var(--a-neg); }
.tl-prio.is-high::before { background: var(--a-neg); }
.tl-prio.is-normal { color: var(--a-fg-2); }
.tl-prio.is-normal::before { background: var(--a-muted); }
.tl-prio.is-low { color: var(--a-muted); }
.tl-prio.is-low::before { background: var(--a-input); }
.tl-hours {
  min-width: 8rem;
}
.tl-hours-row {
  display: flex;
  justify-content: space-between;
  gap: .375rem;
  font-size: .8125rem;
  white-space: nowrap;
}
.tl-bar {
  height: 6px;
  margin-top: .25rem;
  border-radius: 3px;
  background: var(--a-seg);
  overflow: hidden;
}
.tl-bar > span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--a-accent);
}
.tl-bar > span.over {
  background: var(--a-over);
}
.is-stale {
  color: var(--a-over);
  font-weight: 700;
}
tr.is-archived .tl-title,
tr.is-archived .tl-sub {
  opacity: .65;
}
.tl-group td {
  padding: 1.125rem 1rem .375rem !important;
  border-bottom: 1px solid var(--a-line) !important;
  background: var(--a-surface) !important;
}
tbody:first-of-type .tl-group td {
  padding-top: .625rem !important;
}
.tl-group-btn {
  display: inline-flex;
  align-items: center;
  gap: .375rem;
  border: 0;
  padding: 0;
  background: transparent;
  font: inherit;
  font-size: .9375rem;
  font-weight: 800;
  color: var(--a-fg);
  cursor: pointer;
}
.tl-count {
  padding: 0 .4375rem;
  border-radius: 999px;
  background: var(--a-chip);
  font-size: .75rem;
  color: var(--a-fg-2);
}
.tl-group.is-late .tl-group-name {
  color: var(--a-danger-fg);
}
.tl-group.is-late .tl-count {
  background: var(--a-danger-bg);
  color: var(--a-danger-fg);
}
.tl-add td,
.tl-more td {
  border-bottom: 0 !important;
  padding-top: .25rem !important;
  padding-bottom: .25rem !important;
}
.tl-link {
  display: inline-flex;
  align-items: center;
  gap: .375rem;
  height: 1.875rem;
  padding: 0 .5rem;
  margin-left: -.5rem;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font: inherit;
  font-size: .875rem;
  font-weight: 700;
  color: var(--a-accent);
  cursor: pointer;
}
.tl-link:hover {
  background: var(--a-chip);
}
.tl-empty {
  padding: 2.5rem 1rem !important;
  text-align: center;
  color: var(--a-muted);
}
.tl-empty .tl-link {
  margin-left: .5rem;
}
</style>
