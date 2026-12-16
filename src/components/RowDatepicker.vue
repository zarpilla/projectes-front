<template>
  <div class="row-datepicker" @mousedown.capture="fit" @focusin="fit" @touchstart.capture.passive="fit">
    <!-- A datepicker inside a table row (issues/495, Joel): the table's wrapper
         cuts what goes past its edge, so the calendar of the last rows was cut
         off. The calendar goes to the body (append-to-body) and opens upwards
         when there's no room under the field and there is above it. Every
         attribute and listener given here goes to the b-datepicker. -->
    <b-datepicker v-bind="$attrs" append-to-body :position="position" />
  </div>
</template>

<script>
// the calendar's height with the month/year header and six weeks, a bit over
export const CALENDAR_HEIGHT = 340;

/** `is-top-right` when the calendar fits above and not under the field, else `is-bottom-right`. */
export const popupPosition = (rect, viewportHeight, height = CALENDAR_HEIGHT) =>
  viewportHeight - rect.bottom < height && rect.top >= height ? "is-top-right" : "is-bottom-right";

export default {
  name: "RowDatepicker",
  inheritAttrs: false,
  data() {
    return { position: "is-bottom-right" };
  },
  methods: {
    // before the click opens the calendar: Buefy places it with this position
    fit() {
      // the wrapper is display: contents (no box of its own): measure the field
      const field = this.$el && (this.$el.firstElementChild || this.$el);
      if (typeof window === "undefined" || !field || !field.getBoundingClientRect) return;
      this.position = popupPosition(field.getBoundingClientRect(), window.innerHeight);
    }
  }
};
</script>

<style scoped>
.row-datepicker {
  display: contents;
}
</style>
