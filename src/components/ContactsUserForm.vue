<template>
  <div>
    <title-bar :title-stack="titleStack" v-if="!modal" subtitle="On s'entreguen les comandes i quan s'hi pot anar." />
    <section :class="!modal ? 'section is-main-section' : 'z'">
      <div class="columns">
        <div class="column is-full">
          <card-component class="tile is-child" :css="!modal ? 'card' : 'z'">
            <form ref="pointForm" class="a-form point-form" @submit.prevent="submit" v-if="!isLoading">
              <b-notification v-if="readOnly" type="is-warning" :closable="false" role="status">
                Aquest punt d'entrega és d'una altra sòcia: el pots veure però no canviar. Si cal canviar-lo, demana-ho a l'oficina.
              </b-notification>
              <b-notification v-if="fromRequest && !form.id" type="is-info" :closable="false" role="status" data-test="point-from-request">
                Punt d'entrega a partir de la consulta aprovada de {{ requesterName }}: revisa les dades i completa la resta (CP, telèfon, NIF, sector…).
                L'horari i el pes que va indicar són a «Detalls repartidores».
              </b-notification>
              <b-field
                label="Contacte de *"
                v-if="isOrdersContactAndUserIsOrdersAdmin"
                :type="{ 'is-danger': errors['owner'] && submitted }"
                :message="shownErrors.owner"
              >
                <b-select
                  v-model="form.owner"
                  placeholder=""
                  :disabled="ownerId || ownerLocked"
                  @update:model-value="onOwnerChanged"
                >
                  <option
                    v-for="(s, index) in usersWithOrdersPermissions"
                    :key="index"
                    :value="s.id"
                  >
                    {{ s.fullname || s.username }} ({{
                      s.username === "TOTES" ? "0" : s.id
                    }})
                  </option>
                </b-select>
              </b-field>

              
              <h3 class="form-section">Localització</h3>

              <b-field
                label="Població *"
                :message="shownErrors.city || 'Si vols que ens aturem a una població que no apareix a la llista, posa’t en contacte amb l\'oficina abans de continuar'"
                :type="{ 'is-danger': errors['city'] && submitted }"
              >
                <b-autocomplete
                  v-model="citySearch"
                  placeholder="Cerca la població d'entrega"
                  :keep-first="false"
                  :open-on-focus="true"
                  :data="filteredCities"
                  field="name"
                  @select="citySelected"
                  @update:model-value="onCityInput"
                  :clearable="true"
                >
                </b-autocomplete>
              </b-field>

              <b-field
                label="CP *"
                :type="{ 'is-danger': errors['postcode'] && submitted }"
                :message="shownErrors.postcode"
              >
                <b-input v-model="form.postcode" required />
              </b-field>

              <b-field
                label="Adreça *"
                :type="{ 'is-danger': errors['address'] && submitted }"
                :message="shownErrors.address"
              >
                <b-input v-model="form.address" required type="text" />
              </b-field>

              <h3 class="form-section">Establiment</h3>

              <b-field
                label="Nom comercial *"
                :type="{ 'is-danger': errors['trade_name'] && submitted }"
                :message="shownErrors.trade_name || 'Aquest és el nom de referència a ESSTrapis'"
              >
                <b-input v-model="form.trade_name" required />
              </b-field>

              <b-field
                label="Sector *"
                :type="{ 'is-danger': !!shownErrors.sector }"
                :message="shownErrors.sector"
              >
                <div class="is-flex is-flex-wrap-wrap">
                  <div v-for="(sector, index) in sectors" :key="index">
                    <b-button
                      @click="selectSector(sector.id)"
                      :class="{
                        'is-warning': form.sector === sector.id,
                        'is-outlined': form.sector !== sector.id,
                        'is-danger': errors['sector'] && submitted
                      }"
                      class="mr-2 mb-1"
                      >{{ sector.name }}</b-button
                    >
                  </div>
                </div>
              </b-field>

              <b-field label="Raó Social">
                <b-input v-model="form.name" required />
              </b-field>

              
              <b-field
                label="NIF *"
                :type="{ 'is-danger': errors['nif'] && submitted }"
                :message="shownErrors.nif || nifHelp"
              >
                <div class="nif-row">
                  <b-input v-model="form.nif" />
                  <b-button
                    icon-left="refresh"
                    title="Generar NIF inventat"
                    :disabled="form.nif !== ''"
                    @click="generateNIF"
                  >Genera'n un</b-button>
                </div>
              </b-field>

              
              
              <!-- <b-field label="Província">
                <b-input v-model="form.state" />
              </b-field>
              <b-field label="País">
                <b-input v-model="form.country" />
              </b-field> -->

              <h3 class="form-section">Condicions d’entrega</h3>

              <b-notification
                v-if="townDelivery"
                class="town-delivery"
                :type="townDelivery.known ? 'is-info is-light' : 'is-warning is-light'"
                :closable="false"
                role="status"
              >
                <strong>{{ townDelivery.title }}</strong><br />
                {{ townDelivery.text }}
              </b-notification>

              <p v-if="particularHours" class="help mb-3">
                Per a un particular, l'horari de contacte és sempre de 8 a 19 h.
              </p>

              <b-field label="Horari de contacte 1 *" :class="{ 'has-error': shownErrors.time_slot_1_ini }">
                <b-field
                  label=""
                  :type="{
                    'is-danger': errors['time_slot_1_ini'] && submitted
                  }"
                  :message="shownErrors.time_slot_1_ini || slotHelp"
                >
                  <b-checkbox
                    v-model="slot1Closed"
                    class="mr-4"
                    :disabled="particularHours"
                    @update:model-value="onSlotClosedChanged(1, $event)"
                  >
                    No obren
                  </b-checkbox>

                  <b-select
                    v-model="form.time_slot_1_ini"
                    placeholder=""
                    class="mr-3"
                    :disabled="slot1Closed || particularHours"
                  >
                    <option
                      v-for="(s, index) in contact_time_slots"
                      :key="index"
                      :value="s"
                    >
                      {{
                        s.toString().includes(".")
                          ? s
                              .toString()
                              .replace(".5", ".30")
                              .replace(".25", ".15")
                              .replace(".75", ".45")
                          : `${s}.00`
                      }}
                    </option>
                  </b-select>

                  <b-select
                    v-model="form.time_slot_1_end"
                    placeholder=""
                    :disabled="slot1Closed || particularHours"
                  >
                    <option
                      v-for="(s, index) in contact_time_slots"
                      :key="index"
                      :value="s"
                    >
                      {{
                        s.toString().includes(".")
                          ? s
                              .toString()
                              .replace(".5", ".30")
                              .replace(".25", ".15")
                              .replace(".75", ".45")
                          : `${s}.00`
                      }}
                    </option>
                  </b-select>
                </b-field>
              </b-field>

              <b-field label="Horari de contacte 2 *" :class="{ 'has-error': shownErrors.time_slot_2_ini }">
                <b-field
                  label=""
                  :type="{
                    'is-danger': errors['time_slot_2_ini'] && submitted
                  }"
                  :message="shownErrors.time_slot_2_ini || slotHelp"
                >
                  <b-checkbox
                    v-model="slot2Closed"
                    class="mr-4"
                    :disabled="particularHours"
                    @update:model-value="onSlotClosedChanged(2, $event)"
                  >
                    No obren
                  </b-checkbox>

                  <b-select
                    v-model="form.time_slot_2_ini"
                    placeholder=""
                    class="mr-3"
                    :disabled="slot2Closed || particularHours"
                  >
                    <option
                      v-for="(s, index) in contact_time_slots"
                      :key="index"
                      :value="s"
                    >
                      {{
                        s.toString().includes(".")
                          ? s
                              .toString()
                              .replace(".5", ".30")
                              .replace(".25", ".15")
                              .replace(".75", ".45")
                          : `${s}.00`
                      }}
                    </option>
                  </b-select>

                  <b-select
                    v-model="form.time_slot_2_end"
                    placeholder=""
                    :disabled="slot2Closed || particularHours"
                  >
                    <option
                      v-for="(s, index) in contact_time_slots"
                      :key="index"
                      :value="s"
                    >
                      {{
                        s.toString().includes(".")
                          ? s
                              .toString()
                              .replace(".5", ".30")
                              .replace(".25", ".15")
                              .replace(".75", ".45")
                          : `${s}.00`
                      }}
                    </option>
                  </b-select>
                </b-field>
              </b-field>


              <b-field
                label="Telèfon *"
                :type="{ 'is-danger': errors['phone'] && submitted }"
                :message="shownErrors.phone || 'Necessitem un número de telèfon vàlid, pots posar espais o guions per separar o no, com vulguis, però ha de tenir 9 dígits com a mínim.'"
              >
                <b-input v-model="form.phone" required />
              </b-field>
              

              <b-field label="Persona de contacte">
                <b-input v-model="form.contact_person" />
              </b-field>


              <b-field label="Email">
                <b-input v-model="form.email" />
              </b-field>
              
              <!-- the alternative point (issues/352) -->
              <div v-if="showAlternative" class="alternative-point mb-5" data-test="alternative-point">
                <h3 class="form-section">Punt alternatiu</h3>
                <b-notification type="is-warning is-light" :closable="false" role="status">
                  {{ alternativeWarning }}
                </b-notification>
                <b-field label="Qui recull les caixes">
                  <b-input v-model="form.alt_name" placeholder="Maria, la veïna del 2n" data-test="alt-name" />
                </b-field>
                <b-field label="Adreça del punt alternatiu">
                  <b-input v-model="form.alt_address" placeholder="Carrer, número, pis" data-test="alt-address" />
                </b-field>
                <b-field label="Horari">
                  <b-input v-model="form.alt_schedule" placeholder="De 9 a 21 h" data-test="alt-schedule" />
                </b-field>
                <b-field label="Telèfon de contacte">
                  <b-input v-model="form.alt_phone" data-test="alt-phone" />
                </b-field>
                <b-button size="is-small" icon-left="close" data-test="alt-remove" @click="removeAlternative">Treu el punt alternatiu</b-button>
              </div>
              <b-button
                v-else
                class="mb-5"
                size="is-small"
                icon-left="flag"
                data-test="alt-add"
                @click="alternativeOpened = true"
              >Afegeix un punt alternatiu</b-button>

              <b-field
                label="Notes"
                class="line-notezs is-full-width mb-5"
              >
                <b-input
                  type="textarea"
                  v-model="form.notes"
                  placeholder="Notes, observacions, comentaris... "
                />
              </b-field>
              <b-field
                v-if="permissions.includes('orders_admin') || permissions.includes('orders_delivery')"
                label="Detalls repartidores"
              >
                <b-input
                  v-model="form.notes_delivery"
                  type="textarea"
                  placeholder="Detalls per a les repartidores, només visible al planner."
                />
              </b-field>

              
              <!-- <b-field label="Telèfon de contacte">
                <b-input v-model="form.contact_phone" />
              </b-field>
              <b-field label="Web">
                <b-input v-model="form.website" />
              </b-field> -->
              <b-field
                v-if="permissions.includes('orders_admin') || permissions.includes('orders_delivery')"
                label="Punt de consum"
              >
                <b-switch v-model="form.pickup_point" :disabled="!(permissions.includes('orders_admin') || permissions.includes('orders_delivery'))" />
              </b-field>
              <!-- the office only: drivers don't assign the point's user (issues/403) -->
              <b-field
                label="Usuària ESSTRAPIS"
                v-if="permissions.includes('orders_admin') && form.pickup_point"
                message="Usuària assignada per a la gestió de comandes del punt de consum"
              >
                <b-select v-model="form.users_permissions_user" placeholder="">
                  <option
                    v-for="(s, index) in users"
                    :key="index"
                    :value="s.id"
                  >
                    {{ s.username }}
                  </option>
                </b-select>
              </b-field>
              <b-field
                v-if="permissions.includes('orders_admin') || permissions.includes('orders_delivery')"
                label="% de descompte per recollida en finca"
                :message="discountLocked ? 'Només el canvia l\'oficina' : ''"
              >
                <b-input
                  v-model="form.pickup_discount"
                  type="numeric"
                  :disabled="discountLocked"
                  @update:model-value="fixDecimals('pickup_discount', form.pickup_discount)"
                />
              </b-field>
              <!-- the point's own routes, the office only (issues/351) -->
              <point-routes-editor
                v-if="form.id && canEditPointRoutes"
                :contact-id="Number(form.id)"
                :town="form.city || ''"
                :town-routes="pointTownRoutes"
                :link-of="pointTownLinkOf"
                :all-routes="routes"
              />
              <div class="form-actions">
                <div class="is-flex" v-if="!modal">
                  <b-button
                    type="is-primary"
                    class="mr-2"
                    :loading="isLoading"
                    :disabled="readOnly"
                    @click="submit"
                    >Guardar</b-button
                  >
                  <b-button
                    type="is-primary mr-2"
                    :loading="isLoading"
                    :disabled="readOnly"
                    @click="submitExit"
                    >Guardar i sortir</b-button
                  >
                  <b-button
                    v-if="
                      (me.data && form.id && form.owner === me.data.id) ||
                        permissions.includes('orders_admin') ||
                        permissions.includes('orders_delivery')
                    "
                    type="is-danger"
                    class="ml-auto"
                    :loading="isLoading"
                    @click="deleteContact"
                    >Esborrar</b-button
                  >
                </div>
                <div class="is-flex" v-else>
                  <b-button
                    class="mr-2"
                    :loading="isLoading"
                    @click="emitCancel"
                    >Cancel·lar</b-button
                  >
                  <b-button
                    v-if="canEdit"
                    type="mr-2 is-primary"
                    :loading="isLoading"
                    @click="submitAndEmitConfirm"
                    >Guardar</b-button
                  >
                </div>
              </div>
            </form>
          </card-component>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import TitleBar from "@/components/TitleBar.vue";
import CardComponent from "@/components/CardComponent.vue";
import PointRoutesEditor from "@/components/PointRoutesEditor.vue";
import service from "@/service/index";
import { orderMembers } from "@/domain/routeAccess";
import MoneyFormat from "@/components/MoneyFormat.vue";
import moment from "moment";
import concat from "lodash/concat";
import { pick } from "lodash";
import { postcodeInvalid, POSTCODE_MESSAGE } from "@/domain/postcode";
import { memberMayEdit, townKey, driverLocksDiscount, driverLocksOwner } from "@/domain/contactAccess";
import { TRADE_NAME_REQUIRED } from "@/domain/orderContacts";
import { scrollToField } from "@/helpers/scrollToField.js";
import { indexLinks } from "@/domain/cityRoutes.js";
import {
  NIF_HELP,
  PARTICULAR_HOURS,
  ALTERNATIVE_POINT_FIELDS,
  ALTERNATIVE_POINT_WARNING,
  hasAlternativePoint,
  isParticularSector,
  townDeliveryText,
  pointFieldErrors,
  pointErrorsSnackbar
} from "@/domain/deliveryPointForm.js";
import { isOfficeUser, pointFromRequest } from "@/domain/deliveryPointRequest";

export default {
  name: "ContactUsersForm",
  emits: ["cancel", "confirm"],
  components: {
    CardComponent,
    TitleBar,
    MoneyFormat,
    PointRoutesEditor
  },
  props: {
    id: {
      type: [String, Number],
      default: null
    },
    modal: {
      type: Boolean,
      default: false
    },
    ownerId: {
      type: Number,
      default: null
    },
    canEdit: {
      type: Boolean,
      default: true
    }
  },
  data() {
    return {
      tradeNameRequired: TRADE_NAME_REQUIRED,
      fromRequest: null,
      isProfileExists: false,
      isLoading: false,
      series: [],
      form: this.getClearFormObject(),
      legalForms: [],
      sectors: [],
      users: [],
      usersWithOrdersPermissions: [],
      contact_time_slots: Array.from({ length: 96 }, (_, i) => i / 4),
      contactTypes: [],
      permissions: [],
      me: {},
      citySearch: "",
      cities: [],
      submitted: false,
      forceCanEdit: false,
      readOnly: false,
      townPostcodes: {},
      slot1Closed: false,
      slot2Closed: false,
      routes: [],
      cityRouteLinks: [],
      nifHelp: NIF_HELP,
      alternativeOpened: false,
      alternativeWarning: ALTERNATIVE_POINT_WARNING
    };
  },
  computed: {
    requesterName() {
      const user = this.fromRequest && this.fromRequest.user;
      return user && typeof user === "object" ? user.fullname || user.username : "la sòcia";
    },
    // a driver leaves the discount and the owner to the office (issues/191)
    discountLocked() {
      return driverLocksDiscount(this.permissions);
    },
    ownerLocked() {
      return driverLocksOwner(this.permissions, this.form);
    },
    postcodeMessage: () => POSTCODE_MESSAGE,
    // a private customer: contact hours fixed to 8–19 h (issues/360)
    particularHours() {
      return isParticularSector(this.form.sector, this.sectors);
    },
    // the alternative point (issues/352): open for a Particular, when the point
    // has one, or when asked for
    showAlternative() {
      return this.particularHours || this.alternativeOpened || hasAlternativePoint(this.form);
    },
    routeLinks() {
      return indexLinks(this.cities, this.routes, this.cityRouteLinks);
    },
    // «Rutes del punt» (issues/351): the office only
    canEditPointRoutes() {
      return this.permissions.includes("orders_admin") || this.permissions.includes("admin");
    },
    pointTown() {
      return (this.form.city && this.cities.find(c => c.name === this.form.city)) || null;
    },
    pointTownRoutes() {
      return this.pointTown ? this.routeLinks.routesByTown.get(this.pointTown.id) || [] : [];
    },
    pointTownLinkOf() {
      const town = this.pointTown;
      return routeId => (town ? this.routeLinks.linkOf(town.id, routeId) : null);
    },
    // the days and slots we pass by the chosen town (issues/360)
    townDelivery() {
      const town = this.form.city && this.cities.find(c => c.name === this.form.city);
      if (!town) return null;
      const text = townDeliveryText(
        this.routeLinks.routesByTown.get(town.id) || [],
        routeId => this.routeLinks.linkOf(town.id, routeId)
      );
      return text
        ? { known: true, title: `Quan passem per ${town.name}`, text }
        : { known: false, title: `De moment no passem per ${town.name}`, text: "Parla amb l'oficina abans de continuar." };
    },
    titleStack() {
      return ["Punts d'entrega", this.formCardTitle];
    },
    formCardTitle() {
      if (this.form.id) {
        return this.form.name;
      } else {
        return "Nou";
      }
    },
    transitionName() {
      if (this.useTransition) {
        return "fade";
      }
      return "x";
    },
    isOrdersContactAndUserIsOrdersAdmin() {
      return (
        this.form.owner !== null && (this.permissions.includes("orders_admin") || this.permissions.includes("orders_delivery"))
      );
    },
    filteredCities() {
      return this.cities.filter(option => {
        return (
          option.name
            .toString()
            .toLowerCase()
            .indexOf(this.citySearch.toLowerCase()) >= 0
        );
      });
    },
    // validated live, so a slot turns back to normal once fixed (issues/448)
    slotErrors() {
      return this.validateTimeSlots();
    },
    slotHelp: () =>
      "Parleu amb l’establiment! No és l’horari d’obertura al públic! Indiqueu el màxim horari al que podem entregar les comandes. Necessitem franges el màxim d’àmplies, mínim 3 hores d’obertura.",
    // the message under each field in red, once the user tried to save (issues/448)
    shownErrors() {
      if (!this.submitted) return {};
      return pointFieldErrors(this.errors, this.slotErrors, {
        postcodeMessage: this.form.postcode ? POSTCODE_MESSAGE : "",
        tradeNameMessage: TRADE_NAME_REQUIRED
      });
    },
    errors() {
      const isCityValid = this.form.city && this.cities.some(c => c.name === this.form.city);
      const phoneDigits = (this.form.phone || "").toString().replace(/\D/g, "");
      return {
        // required on a delivery point, blank counts as none (issues/215)
        trade_name: !String(this.form.trade_name || "").trim(),
        nif: !this.form.nif,
        phone: phoneDigits.length < 9,
        address: !this.form.address,
        city: !this.form.city || !isCityValid,
        sector: !this.form.sector,
        // a Spanish postcode needs its 5 digits (issues/179)
        postcode: !this.form.postcode || postcodeInvalid(this.form.postcode, this.form.country),
        owner: !this.form.owner,
        time_slot_1_ini: this.slotErrors.some(
          e => e.time_slot_1_ini || e.time_slot_1_end || e.time_slots
        ),
        time_slot_2_ini: this.slotErrors.some(
          e => e.time_slot_2_ini || e.time_slot_2_end || e.time_slots
        )
      };
    }
  },
  watch: {
    async id(newValue) {
      this.isProfileExists = false;
      if (!newValue || newValue === 0) {
        await this.getAuxiliarData();
        this.form = this.getClearFormObject();
        this.alternativeOpened = false;
        this.syncSlotClosedFlags();
      } else {
        this.getData();
      }
    }
  },
  created() {
    if (this.ownerId) {
      this.form.owner = this.ownerId;
    }
    this.getData();
  },
  methods: {
    getClearFormObject() {
      return {
        id: null,
        name: null,
        legal_form: null,
        sector: null,
        contact_types: [4],
        nif: "",
        time_slot_1_ini: null,
        time_slot_1_end: null,
        time_slot_2_ini: null,
        time_slot_2_end: null,
        ...Object.fromEntries(ALTERNATIVE_POINT_FIELDS.map(field => [field, null]))
      };
    },
    removeAlternative() {
      for (const field of ALTERNATIVE_POINT_FIELDS) this.form[field] = null;
      this.alternativeOpened = false;
    },
    async getData() {
      const me = await service({ requiresAuth: true, cached: true }).get(
        "users/me"
      );
      this.me = me.data;

      this.permissions = me.data.permissions.map(p => p.permission);

      this.form.contact_types = [4];
      if (!(this.permissions.includes("orders_admin") || this.permissions.includes("orders_delivery"))) {
        this.form.owner = me.data.id;
      }

      await this.getAuxiliarData();

      const id =
        !this.modal && this.$route.params.id && this.$route.params.id > 0
          ? this.$route.params.id
          : this.id
          ? this.id
          : 0;

      if (id > 0) {
        this.isLoading = true;
        service({ requiresAuth: true })
          .get(`contacts/${id}`)
          .then(async r => {
            if (r.data && r.data.id) {
              this.isProfileExists = true;
              this.form = r.data;

              delete this.form.quotes;
              delete this.form.projects;
              delete this.form.projectes;

              if (
                this.form.users_permissions_user &&
                this.form.users_permissions_user.id
              ) {
                this.form.users_permissions_user = this.form.users_permissions_user.id;
              } else {
                this.form.users_permissions_user = 0;
              }

              if (this.form.legal_form && this.form.legal_form.id) {
                this.form.legal_form = this.form.legal_form.id;
              } else {
                this.form.legal_form = 0;
              }

              // form.sector
              if (this.form.sector && this.form.sector.id) {
                this.form.sector = this.form.sector.id;
              } else {
                this.form.sector = 0;
              }

              this.form.contact_types = this.form.contact_types.map(c => c.id);

              if (this.form.owner && this.form.owner.id) {
                this.form.owner = this.form.owner.id;
              } else {
                this.form.owner = 0;
                if (
                  this.$route.query.user &&
                  this.$route.query.user === "true"
                ) {
                  this.form.owner = me.data.id;
                }
              }

              // citySearch
              if (this.form.city) {
                this.citySearch = this.form.city;
              }

              if (this.form.followup_date) {
                this.form.followup_date = moment(
                  this.form.followup_date,
                  "YYYY-MM-DD"
                ).toDate();
              }

              this.syncSlotClosedFlags();
              await this.checkReadOnly(r.data);
              if (!this.readOnly) this.applyParticularHours();

              // get orders
              const contactsWithOrders = (
                await service({ requiresAuth: true }).get(
                  `contacts/withorders?_limit=-1&_sort=name:ASC&contact_id=${this.form.id}`
                )
              ).data;

              if (
                contactsWithOrders.length > 0 &&
                contactsWithOrders[0].can_edit === true
              ) {
                this.forceCanEdit = true;
              }

              this.isLoading = false;
            } else {
              this.$router.push({ name: "project.new" });
            }
          });
      } else {
        if (
          this.$route.query.user &&
          this.$route.query.user === "true" &&
          (this.permissions.includes("orders_admin") || this.permissions.includes("orders_delivery"))
        ) {
          this.form.multiowner = true;
        } else {
          this.form.multiowner = false;
        }
        await this.fillFromRequest();
      }
    },
    // «Crea el punt d'entrega» from an approved request (issues/357, seguiment): the new
    // point starts with what the request says; saving links it to the request
    async fillFromRequest() {
      const requestId = this.modal ? null : Number(this.$route.query.consulta);
      if (!requestId || !isOfficeUser(this.permissions)) return;
      try {
        const { data } = await service({ requiresAuth: true }).get(`delivery-point-requests/${requestId}`, {
          params: { "populate[0]": "user" }
        });
        const request = data && data.data ? data.data : data;
        if (!request || !request.id) return;
        this.fromRequest = request;
        Object.assign(this.form, pointFromRequest(request, { cities: this.cities, townPostcodes: this.townPostcodes }));
        this.citySearch = this.form.city || "";
        this.syncSlotClosedFlags();
      } catch (e) {
        this.fromRequest = null;
      }
    },
    async linkRequest(contactId) {
      if (!this.fromRequest) return;
      try {
        await service({ requiresAuth: true }).put(`delivery-point-requests/${this.fromRequest.id}`, { data: { contact: contactId } });
      } catch (e) {
        this.$buefy.toast.open({ message: "El punt s'ha creat, però no s'ha pogut enllaçar amb la consulta", type: "is-warning" });
      }
      this.fromRequest = null;
    },
    syncSlotClosedFlags() {
      const slot1IniEmpty = this.form.time_slot_1_ini === null || this.form.time_slot_1_ini === undefined || this.form.time_slot_1_ini === "";
      const slot1EndEmpty = this.form.time_slot_1_end === null || this.form.time_slot_1_end === undefined || this.form.time_slot_1_end === "";
      const slot2IniEmpty = this.form.time_slot_2_ini === null || this.form.time_slot_2_ini === undefined || this.form.time_slot_2_ini === "";
      const slot2EndEmpty = this.form.time_slot_2_end === null || this.form.time_slot_2_end === undefined || this.form.time_slot_2_end === "";

      this.slot1Closed = slot1IniEmpty && slot1EndEmpty;
      this.slot2Closed = slot2IniEmpty && slot2EndEmpty;
    },
    async getAuxiliarData() {
      this.legalForms = (
        await service({ requiresAuth: true }).get("legal-forms")
      ).data;
      this.legalForms = concat({ id: 0, name: "--" }, this.legalForms);
      this.sectors = (
        await service({ requiresAuth: true }).get("sectors")
      ).data;
      const users = (await service({ requiresAuth: true }).get("users")).data;

      this.usersWithOrdersPermissions = orderMembers(users);
      this.usersWithOrdersPermissions = concat(
        { id: this.me.id, username: "TOTES" },
        this.usersWithOrdersPermissions
      );

      this.users = concat({ id: 0, username: "--" }, users);
      this.contactTypes = (
        await service({ requiresAuth: true }).get("contact-types")
      ).data;

      this.cities = (
        await service({ requiresAuth: true }).get("cities?_limit=-1&_sort=name")
      ).data;
      try {
        const [routes, links] = await Promise.all([
          service({ requiresAuth: true, cached: true }).get("routes?_sort=order&_where[active]=true&_limit=-1"),
          service({ requiresAuth: true }).get("city-routes/basic")
        ]);
        this.routes = routes.data || [];
        this.cityRouteLinks = links.data || [];
      } catch (e) {
        this.routes = [];
        this.cityRouteLinks = [];
      }
      try {
        this.townPostcodes = (await service({ requiresAuth: true }).get("cities/postcodes")).data || {};
      } catch (e) {
        this.townPostcodes = {};
      }
    },
    // a member opening another member's point by URL: shown, not editable
    async checkReadOnly(contact) {
      if (this.permissions.includes("orders_admin") || this.permissions.includes("orders_delivery")) return;
      if (!this.permissions.includes("orders")) return;
      let orders = 0;
      if (!memberMayEdit(contact, this.me.id)) {
        try {
          orders = (await service({ requiresAuth: true }).get(
            `orders/table/count?_where[owner]=${this.me.id}&_where[contact]=${contact.id}`
          )).data;
        } catch (e) {
          orders = 0;
        }
      }
      this.readOnly = !memberMayEdit(contact, this.me.id, Number(orders) || 0);
    },
    async submitExit() {
      // stay on the form when it was not saved: leaving lost the edits (issues/226)
      if (await this.submit() === false) return;
      this.redirectToView();
    },
    async submitAndEmitConfirm() {
      await this.submit();
    },
    redirectToView() {
      if (this.permissions.includes("orders")) {
        this.$router.push({ name: "user-contacts.view" });
      } else {
        if (this.form.owner) {
          this.$router.push({ name: "user-contacts.view" });
        } else {
          this.$router.push({ name: "contactsuser.view" });
        }
      }
    },
    async submit() {
      if (this.readOnly) return;
      this.isLoading = true;
      this.submitted = true;

      try {
        if (!this.form.name) {
          this.form.name = this.form.trade_name;
        }
        // if any key of this.errors is true, return
        if (Object.values(this.errors).some(e => e)) {
          this.$buefy.snackbar.open({
            message: pointErrorsSnackbar(this.errors),
            queue: false,
            type: "is-danger"
          });
          this.isLoading = false;
          scrollToField(() => this.$refs.pointForm);
          return false;
        }

        if (this.form.id) {
          if (
            !this.form.trade_name ||
            !this.form.address ||
            !this.form.phone ||
            !this.form.city ||
            !this.form.nif ||
            !this.form.sector ||
            !this.form.postcode ||
            !this.form.owner
          ) {
            this.$buefy.snackbar.open({
              message: "Error. Falten alguns camps obligatòris",
              queue: false,
              type: "is-danger"
            });
            this.isLoading = false;
            scrollToField(() => this.$refs.pointForm);
            return false;
          }
          await service({ requiresAuth: true }).put(
            `contacts/${this.form.id}`,
            this.form
          );
          this.$buefy.snackbar.open({
            message: "Guardat",
            queue: false
          });

          this.submitted = false;

          if (this.modal) {
            this.$emit("confirm", { id: this.form.id });
            return;
          }
          this.getData();
        } else {
          if (
            !this.form.trade_name ||
            !this.form.phone ||
            !this.form.address ||
            !this.form.city ||
            !this.form.nif ||
            !this.form.sector ||
            !this.form.postcode ||
            !this.form.owner
          ) {
            this.$buefy.snackbar.open({
              message: "Error. Falten alguns camps obligatòris",
              queue: false,
              type: "is-danger"
            });
            this.isLoading = false;
            scrollToField(() => this.$refs.pointForm);
            return false;
          }

          if (
            this.$route.query.user &&
            this.$route.query.user === "true" &&
            (this.permissions.includes("orders_admin") || this.permissions.includes("orders_delivery")) &&
            this.form.owner === this.me.id
          ) {
            this.form.multiowner = true;
          } else {
            this.form.multiowner = false;
          }

          const newProject = await service({ requiresAuth: true }).post(
            "contacts",
            this.form
          );
          await this.linkRequest(newProject.data.id);

          if (this.modal) {
            this.$emit("confirm", { id: newProject.data.id });
            return;
          }

          this.$router.push({
            name: `contactsuser.edit`,
            params: { id: newProject.data.id }
          });

          this.$buefy.snackbar.open({
            message: "Guardat",
            queue: false
          });

          this.submitted = false;

          setTimeout(() => {
            this.isLoading = false;
          }, 100);
        }
      } catch (err) {
        console.error(err);

        this.$buefy.snackbar.open({
          message: err && err.response && err.response.status === 403
            ? "No tens permís per canviar aquest punt d'entrega."
            : "Error",
          queue: false,
          type: "is-danger"
        });

        this.submitted = false;
        this.isLoading = false;
        return false;
      }
    },
    clientSelected(option) {
      if (!option || !option.id) {
        this.form.contact = null;
      }
      delete option.projects;
      delete option.quotes;
      delete option.projectes;
      this.form.contact = option;
    },
    projectSelected(option) {
      if (!option || !option.id) {
        this.form.project = null;
      }
      this.form.project = option.id;
    },
    methodSelected(option) {
      this.form.payment_method = option;
    },
    removeLine(line, j) {
      this.needsUpdate = true;
      this.form.lines = this.form.lines.filter((l, i) => i !== j);
    },
    addLine() {
      this.form.lines.push(this.getNewLine());
    },
    toogleContactType(id) {
      if (this.form.contact_types.includes(id)) {
        this.form.contact_types = this.form.contact_types.filter(c => c !== id);
      } else {
        this.form.contact_types.push(id);
      }
    },
    onOwnerChanged() {
      const userWithOrdersPermissions = this.usersWithOrdersPermissions.find(
        u => u.id === this.form.owner
      );
      if (
        userWithOrdersPermissions &&
        userWithOrdersPermissions.username !== "TOTES"
      ) {
        this.form.multiowner = false;
      } else {
        this.form.multiowner = true;
      }
    },
    deleteContact() {
      this.$buefy.dialog.confirm({
        title: "Esborrar contacte",
        message: "Vols esborrar aquest contacte?",
        confirmText: "Esborrar",
        cancelText: "No",
        type: "is-danger",
        hasIcon: true,
        onConfirm: async () => {
          this.isLoading = true;
          try {
            await service({ requiresAuth: true }).delete(
              `contacts/${this.form.id}`
            );
            this.$buefy.snackbar.open({
              message: "Esborrat",
              queue: false
            });
            this.redirectToView();
          } catch (err) {
            console.error(err);
            this.$buefy.snackbar.open({
              message:
                "Error. El contacte no s'ha pogut esborrar perquè té dades associades",
              queue: false,
              type: "is-danger"
            });
            this.isLoading = false;
          }
        }
      });
    },
    async citySelected(option) {
      if (option && option.name) {
        this.form.city = option.name;
        // the town's usual CP, unless one is typed already (issues/182)
        const postcode = this.townPostcodes[townKey(option.name)];
        if (postcode && !this.form.postcode) this.form.postcode = postcode;
      } else {
        this.form.city = null;
      }
    },
    onCityInput(value) {
      // If the input is cleared or doesn't match any city, clear form.city
      if (!value) {
        this.form.city = null;
      } else {
        // Check if the typed value matches any city exactly
        const matchedCity = this.cities.find(c => c.name === value);
        if (matchedCity) {
          this.form.city = matchedCity.name;
        } else {
          // If no exact match, clear the form value to prevent invalid data
          this.form.city = null;
        }
      }
    },
    emitCancel() {
      this.$emit("cancel");
    },
    generateNIF() {
      const nif = Math.floor(Math.random() * 100000000);
      this.form.nif = "I-" + nif.toString().padStart(8, "0");
    },
    selectSector(sectorId) {
      this.form.sector = sectorId;
      this.applyParticularHours();
    },
    // Particular: slot 1 is 8–19 h and slot 2 closed; other sectors keep what is there
    applyParticularHours() {
      if (!this.particularHours) return;
      Object.assign(this.form, PARTICULAR_HOURS);
      this.syncSlotClosedFlags();
    },
    onSlotClosedChanged(slotNumber, isClosed) {
      if (!isClosed) {
        return;
      }

      if (slotNumber === 1) {
        this.form.time_slot_1_ini = null;
        this.form.time_slot_1_end = null;
      } else {
        this.form.time_slot_2_ini = null;
        this.form.time_slot_2_end = null;
      }
    },
    validateTimeSlots() {
      const errors = [];
      const slot1Ini = this.form.time_slot_1_ini;
      const slot1End = this.form.time_slot_1_end;
      const slot2Ini = this.form.time_slot_2_ini;
      const slot2End = this.form.time_slot_2_end;

      const hasSlot1Ini = slot1Ini !== null && slot1Ini !== undefined && slot1Ini !== "";
      const hasSlot1End = slot1End !== null && slot1End !== undefined && slot1End !== "";
      const hasSlot2Ini = slot2Ini !== null && slot2Ini !== undefined && slot2Ini !== "";
      const hasSlot2End = slot2End !== null && slot2End !== undefined && slot2End !== "";

      if (hasSlot1Ini && !hasSlot1End) {
        errors.push({
          time_slot_1_end: `Cal indicar l'hora de finalització del tram horari 1`
        });
      }
      if (!hasSlot1Ini && hasSlot1End) {
        errors.push({
          time_slot_1_ini: `Cal indicar l'hora d'inici del tram horari 1`
        });
      }

      if (hasSlot2Ini && !hasSlot2End) {
        errors.push({
          time_slot_2_end: `Cal indicar l'hora de finalització del tram horari 2`
        });
      }
      if (!hasSlot2Ini && hasSlot2End) {
        errors.push({
          time_slot_2_ini: `Cal indicar l'hora d'inici del tram horari 2`
        });
      }

      const slot1HasFullRange = hasSlot1Ini && hasSlot1End;
      const slot2HasFullRange = hasSlot2Ini && hasSlot2End;

      const slot1Duration = slot1HasFullRange
        ? parseFloat(slot1End) - parseFloat(slot1Ini)
        : 0;
      const slot2Duration = slot2HasFullRange
        ? parseFloat(slot2End) - parseFloat(slot2Ini)
        : 0;

      if (slot1HasFullRange && parseFloat(slot1Ini) >= parseFloat(slot1End)) {
        errors.push({
          time_slot_1_ini: `L'hora d'inici del tram horari 1 no pot ser més gran que l'hora de finalització`
        });
      }

      if (slot2HasFullRange && parseFloat(slot2Ini) >= parseFloat(slot2End)) {
        errors.push({
          time_slot_2_ini: `L'hora d'inici del tram horari 2 no pot ser més gran que l'hora de finalització`
        });
      }

      if (slot1HasFullRange && slot1Duration < 3) {
        errors.push({
          time_slot_1_ini: `El tram horari 1 ha de ser mínim de 3 hores`
        });
      }

      if (slot2HasFullRange && slot2Duration < 3) {
        errors.push({
          time_slot_2_ini: `El tram horari 2 ha de ser mínim de 3 hores`
        });
      }

      const hasValidSlot1 =
        slot1HasFullRange && parseFloat(slot1Ini) < parseFloat(slot1End) && slot1Duration >= 3;
      const hasValidSlot2 =
        slot2HasFullRange && parseFloat(slot2Ini) < parseFloat(slot2End) && slot2Duration >= 3;

      if (!hasValidSlot1 && !hasValidSlot2) {
        errors.push({
          time_slots: `Cal indicar com a mínim un tram horari de 3 hores`
        });
      }

      return errors;
    },
    fixDecimals(field, value) {
      if (value && value.toString().includes(",")) {
        this.form[field] = value.toString().replace(",", ".");
      }
    }
  }
};
</script>
<style lang="scss" scoped>
.line .field.medium-field {
  width: 10%;
}
.line .field.subphase-detail-input-large-field {
  width: 30%;
}
.summary-card .column {
  margin-bottom: 0 !important;
  padding-bottom: 0 !important;
}
.summary-card .label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 0.8rem;
}
.ulist .tag {
  margin-right: 3px;
  margin-bottom: 3px;
}
.summary label {
  margin-right: 0.5rem;
}
.line-notes .control {
  width: 50%;
}
.line-notes textarea {
  width: 100%;
}
</style>
<style scoped>
.point-form {
  max-width: 52rem;
}
.form-section {
  margin-top: .75rem;
  padding-top: 1rem;
  border-top: 1px solid var(--a-line-soft);
  font-size: 1rem;
  font-weight: 800;
  color: var(--a-fg);
}
.point-form > .form-section:first-of-type {
  margin-top: 0;
}
.nif-row {
  display: flex;
  gap: .5rem;
  width: 100%;
}
.nif-row .control {
  flex: 1;
}
/* the label of a field in error turns red too (issues/448) */
.point-form :deep(.field:has(> .help.is-danger) > .label),
.point-form :deep(.has-error > .label) {
  color: var(--a-danger-fg);
}
.town-delivery {
  margin-bottom: .75rem;
}
.form-actions {
  padding-top: 1rem;
  border-top: 1px solid var(--a-line-soft);
}
.form-actions .is-flex {
  flex-wrap: wrap;
  gap: .5rem;
}
</style>
