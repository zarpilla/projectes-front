<template>
  <div>
    <b-loading :is-full-page="true" v-model="isLoading" :can-cancel="false"></b-loading>

    <section class="a-box entity-form-box">
      <header class="box-head"><h2>{{ formTitle }}</h2></header>
        <form v-if="metadata && metadata.attributes" class="a-form is-compact" @submit.prevent="submit">
          <!-- Dynamic form fields based on attributes -->
          <b-field
            v-for="(attrConfig, attrName) in formAttributes"
            :key="attrName"
            :label="(attrConfig.label || formatLabel(attrName)) + (attrConfig.required ? ' *' : '')"
            :class="{ full: ['text', 'richtext'].includes(attrConfig.type) || !!attrConfig.collection }"
            :type="{ 'is-danger': errors[attrName] }"
            :message="errors[attrName] || attrConfig.help"
          >
            <!-- String input -->
            <b-input
              v-if="attrConfig.type === 'string' && !attrConfig.enum"
              v-model="form[attrName]"
              :required="attrConfig.required"
              :maxlength="attrConfig.maxLength"
            />

            <!-- Text area -->
            <b-input
              v-else-if="attrConfig.type === 'text'"
              v-model="form[attrName]"
              type="textarea"
              :required="attrConfig.required"
              :maxlength="attrConfig.maxLength"
            />

            <!-- Rich text (using textarea) -->
            <b-input
              v-else-if="attrConfig.type === 'richtext'"
              v-model="form[attrName]"
              type="textarea"
              :required="attrConfig.required"
              rows="10"
            />

            <!-- Enumeration select -->
            <b-select
              v-else-if="attrConfig.type === 'enumeration'"
              v-model="form[attrName]"
              :required="attrConfig.required"
            >
              <option :value="null">Selecciona...</option>
              <option
                v-for="option in attrConfig.enum"
                :key="option"
                :value="option"
              >
                {{ (attrConfig.enumLabels && attrConfig.enumLabels[option]) || option }}
              </option>
            </b-select>

            <!-- Boolean switch -->
            <b-switch
              v-else-if="attrConfig.type === 'boolean'"
              v-model="form[attrName]"
            />

            <!-- Integer input -->
            <b-input
              v-else-if="attrConfig.type === 'integer'"
              v-model.number="form[attrName]"
              type="number"
              step="1"
              :required="attrConfig.required"
              :min="attrConfig.min"
              :max="attrConfig.max"
              :disabled="isEdit && !!attrConfig.lockedOnEdit"
            />

            <!-- Decimal input -->
            <b-input
              v-else-if="attrConfig.type === 'decimal' || attrConfig.type === 'float'"
              v-model.number="form[attrName]"
              type="number"
              step="0.01"
              :required="attrConfig.required"
              :min="attrConfig.min"
              :max="attrConfig.max"
              :disabled="isEdit && !!attrConfig.lockedOnEdit"
            />

            <!-- Date picker -->
            <b-datepicker
              v-else-if="attrConfig.type === 'date'"
              v-model="form[attrName]"
              :show-week-number="false"
              :locale="'ca-ES'"
              :first-day-of-week="1"
              icon="calendar-today"
              :required="attrConfig.required"
            />

            <!-- Datetime picker -->
            <b-datetimepicker
              v-else-if="attrConfig.type === 'datetime'"
              v-model="form[attrName]"
              :show-week-number="false"
              :locale="'ca-ES'"
              :first-day-of-week="1"
              icon="calendar-today"
              :required="attrConfig.required"
            />

            <!-- Editable to-many relation (e.g. a route rate's routes): one checkbox per option -->
            <div v-else-if="attrConfig.collection" class="entity-checks">
              <b-checkbox
                v-for="item in relationOptions[attrName]"
                :key="item.id"
                v-model="form[attrName]"
                :native-value="item.id"
              >{{ item.name || item.username || `ID ${item.id}` }}</b-checkbox>
              <span v-if="!loadingRelations[attrName] && !(relationOptions[attrName] || []).length" class="has-text-muted">Cap opció</span>
            </div>

            <!-- Relation select -->
            <b-select
              v-else-if="attrConfig.model"
              v-model="form[attrName]"
              :key="`${attrName}-${relationOptions[attrName] ? relationOptions[attrName].length : 0}`"
              :loading="loadingRelations[attrName]"
              :required="attrConfig.required"
            >
              <option :value="null">Selecciona...</option>
              <option
                v-for="item in relationOptions[attrName]"
                :key="item.id"
                :value="item.id"
              >
                {{ item.name || item.username || item.year || `ID ${item.id}` }}
              </option>
            </b-select>

            <!-- Fallback: string input -->
            <b-input
              v-else
              v-model="form[attrName]"
              :required="attrConfig.required"
            />
          </b-field>

          <div class="full entity-form-actions">
            <b-button @click="cancel">Cancel·lar</b-button>
            <b-button type="is-primary" native-type="submit" :loading="submitting">Guardar</b-button>
          </div>
        </form>
    </section>
  </div>
</template>

<script>
import { normalizeEntity, optionsMatching, dateFromApi, dateToApi, rowInTable } from '@/service/adminMetadata';
import service from '@/service/index';
import { entitySlug } from '@/router/paths';

export default {
  name: 'AdminEntityForm',
  props: {
    entityName: {
      type: String,
      required: true
    },
    id: {
      type: [String, Number],
      default: null
    }
  },
  data() {
    return {
      isLoading: false,
      submitting: false,
      metadata: null,
      entityToApiPath: {},
      form: {},
      errors: {},
      relationOptions: {},
      loadingRelations: {},
      // the row opened belongs to another table (issues/477)
      foreignRow: false
    };
  },
  computed: {
    // to-many relations (e.g. a strategy's projects) are edited from the other side,
    // unless the backend marks them editable (a route rate's routes)
    formAttributes() {
      const out = {};
      for (const [name, config] of Object.entries((this.metadata && this.metadata.attributes) || {})) {
        if (!config.collection || config.editable) out[name] = config;
      }
      return out;
    },
    isEdit() {
      return this.id !== null && this.id !== undefined;
    },
    formTitle() {
      const displayName = (this.metadata && this.metadata.displayNameSingular) || 
                         (this.metadata && this.metadata.displayName) || 
                         this.entityName;
      return this.isEdit ? `${displayName} #${this.id}` : `Nou registre: ${displayName.toLowerCase()}`;
    }
  },
  async mounted() {
    await this.loadMetadata();
    await this.loadRelationOptions(); // Load options first
    if (this.isEdit) {
      await this.loadData(); // Then load data so it can match with options
    } else {
      this.initializeForm();
    }
  },
  watch: {
    async entityName(newEntityName, oldEntityName) {
      if (newEntityName !== oldEntityName) {
        await this.loadMetadata();
        await this.loadRelationOptions(); // Load options first
        if (this.isEdit) {
          await this.loadData(); // Then load data
        } else {
          this.initializeForm();
        }
      }
    }
  },
  methods: {
    async loadMetadata() {
      try {
        this.isLoading = true;
        const response = await service({ requiresAuth: true, cached: true }).get('/entity-metadata/admin-entities');
        const { entities, entityToApiPath } = response.data;
        this.entityToApiPath = entityToApiPath || {};
        // Strapi 5 relations read as the Strapi 3 model / collection (service/adminMetadata)
        this.metadata = normalizeEntity(entities.find(m => m.name === this.entityName));
        
        if (!this.metadata) {
          throw new Error(`Metadata not found for entity: ${this.entityName}`);
        }
      } catch (error) {
        this.$buefy.toast.open({
          message: `Error carregant metadades: ${error.message}`,
          type: 'is-danger'
        });
      } finally {
        this.isLoading = false;
      }
    },
    async loadData() {
      try {
        this.isLoading = true;
        const apiPath = this.metadata.apiPath || this.entityName;
        const response = await service({ requiresAuth: true }).get(
          `/${apiPath}/${this.id}`
        );
        
        // a row of another table (a holiday opened as an absence type): not
        // saved from here, where it would take this table's values (issues/477)
        if (!rowInTable(response.data, this.metadata)) {
          this.foreignRow = true;
          this.$buefy.toast.open({ message: "Aquest registre no és d'aquesta taula", type: 'is-danger' });
          this.$router.push({ name: 'admin.entity.list', params: { entityName: entitySlug(this.entityName) } });
          return;
        }

        // Initialize form with data
        const formData = { ...response.data };
        
        // Convert relation objects to IDs
        if (this.metadata && this.metadata.attributes) {
          for (const [attrName, attrConfig] of Object.entries(this.metadata.attributes)) {
            if (attrConfig.model && formData[attrName]) {
              // If it's an object, extract the ID
              if (typeof formData[attrName] === 'object' && formData[attrName] !== null) {
                formData[attrName] = formData[attrName].id;
              }
            }
            if (attrConfig.collection && attrConfig.editable) {
              formData[attrName] = (formData[attrName] || []).map(item => (item && typeof item === 'object' ? item.id : item));
            }
            // the datepicker takes a Date: it got the API's text (issues/310)
            if (attrConfig.type === 'date') {
              formData[attrName] = dateFromApi(formData[attrName]);
            }
          }
        }
        
        // Set the form data reactively
        this.form = formData;
      } catch (error) {
        this.$buefy.toast.open({
          message: `Error carregant dades: ${error.message}`,
          type: 'is-danger'
        });
      } finally {
        this.isLoading = false;
      }
    },
    initializeForm() {
      this.form = {};
      if (this.metadata && this.metadata.attributes) {
        for (const [attrName, attrConfig] of Object.entries(this.metadata.attributes)) {
          // Set default values
          if (attrConfig.default !== undefined) {
            this.form[attrName] = attrConfig.default;
          } else if (attrConfig.type === 'boolean') {
            this.form[attrName] = false;
          } else if (attrConfig.collection && attrConfig.editable) {
            this.form[attrName] = [];
          } else {
            this.form[attrName] = null;
          }
        }
      }
    },
    async loadRelationOptions() {
      if (!this.metadata || !this.metadata.attributes) {
        return;
      }
      
      // Reset relation options
      this.relationOptions = {};
      this.loadingRelations = {};
      
      for (const [attrName, attrConfig] of Object.entries(this.metadata.attributes)) {
        const target = attrConfig.model || (attrConfig.editable && attrConfig.collection);
        if (target) {
          try {
            this.loadingRelations[attrName] = true;
            
            // Handle plugin relations (e.g., users-permissions)
            let apiPath;
            if (attrConfig.plugin === 'users-permissions') {
              // Special case for users-permissions plugin (a to-one or an
              // editable to-many: a pickup point's users, issues/159)
              apiPath = target === 'user' ? 'users' : target;
            } else {
              // Use entityToApiPath mapping to get correct API endpoint
              apiPath = this.entityToApiPath[target] || target;
            }
            
            // Determine sort field based on the model
            let sortField = 'name:ASC';
            if (target === 'user') {
              sortField = 'username:ASC';
            } else if (target === 'year') {
              sortField = 'year:DESC';
            }
            
            const response = await service({ requiresAuth: true }).get(
              `/${apiPath}?_limit=-1&_sort=${sortField}`
            );
            
            // only the options the backend allows (a holiday's types for everyone, issues/310)
            this.relationOptions[attrName] = optionsMatching(response.data, attrConfig.optionsWhere);
          } catch (error) {
            console.error(`Error loading relation options for ${attrName} (model: ${attrConfig.model}):`, error);
            this.$buefy.toast.open({
              message: `Error carregant opcions per ${attrName}: ${error.message}`,
              type: 'is-warning',
              duration: 3000
            });
            // Set empty array so the select still renders
            this.relationOptions[attrName] = [];
          } finally {
            this.loadingRelations[attrName] = false;
          }
        }
      }
    },
    async submit() {
      // a row of another table is not saved from here (loadData)
      if (this.foreignRow) return;
      try {
        this.submitting = true;
        this.errors = {};
        
        // Prepare data
        const data = { ...this.form };
        // a date goes as the day picked, not as UTC midnight (issues/310)
        for (const [attrName, attrConfig] of Object.entries(this.metadata.attributes || {})) {
          if (attrConfig.type === 'date') data[attrName] = dateToApi(data[attrName]);
        }
        
        // Clean up empty values
        for (const key in data) {
          if (data[key] === '' || data[key] === null || data[key] === undefined) {
            delete data[key];
          }
        }
        // what the table always saves, e.g. a «Tipus d'absència» is a holiday
        // type of kind absence (issues/477)
        Object.assign(data, this.metadata.fixed || {});
        
        const apiPath = this.metadata.apiPath || this.entityName;
        
        if (this.isEdit) {
          await service({ requiresAuth: true }).put(
            `/${apiPath}/${this.id}`,
            data
          );
        } else {
          await service({ requiresAuth: true }).post(
            `/${apiPath}`,
            data
          );
        }
        
        this.$buefy.snackbar.open({
          message: 'Guardat correctament',
          queue: false
        });
        
        // Navigate back to list
        this.$router.push({ 
          name: 'admin.entity.list', 
          params: { entityName: entitySlug(this.entityName) } 
        });
      } catch (error) {
        // Handle validation errors
        if (error.response?.data?.message) {
          const messages = Array.isArray(error.response.data.message)
            ? error.response.data.message
            : [error.response.data.message];
          
          messages.forEach(msg => {
            if (msg.messages) {
              msg.messages.forEach(m => {
                if (m.id && m.id.includes('.')) {
                  const field = m.id.split('.').pop();
                  this.errors[field] = m.message;
                }
              });
            }
          });
        }
        
        this.$buefy.toast.open({
          message: `Error guardant: ${(error.response && error.response.data && error.response.data.message) || error.message}`,
          type: 'is-danger',
          duration: 5000
        });
      } finally {
        this.submitting = false;
      }
    },
    cancel() {
      this.$router.push({ 
        name: 'admin.entity.list', 
        params: { entityName: entitySlug(this.entityName) } 
      });
    },
    formatLabel(name) {
      return name
        .replace(/_/g, ' ')
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, str => str.toUpperCase())
        .trim();
    }
  }
};
</script>

<style scoped>
.entity-checks {
  display: flex;
  flex-wrap: wrap;
  gap: .375rem 1.25rem;
}
.entity-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: .5rem;
  padding-top: 1rem;
  border-top: 1px solid var(--a-line-soft);
}
</style>
