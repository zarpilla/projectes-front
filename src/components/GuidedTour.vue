<template>
  <!-- the guided tour on screen (issues/508): the page dims, one part stays lit
       and a bubble explains it, with «Següent» / «Enrere» / «Salta l'ajuda» -->
  <teleport to="body">
    <div v-if="active" class="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div class="tour-veil" :class="{ 'is-dark': !step || !rect }" @click.stop />
      <div v-if="step && rect" class="tour-spot" :style="spotStyle" aria-hidden="true" />
      <!-- the step, its number and its text change together, once its part is found -->
      <div v-if="step" ref="bubble" class="tour-bubble" :style="bubbleStyle">
        <p class="tour-count">{{ number }} de {{ total }}</p>
        <h2 id="tour-title" class="tour-title">{{ step.title }}</h2>
        <p class="tour-text">{{ step.text }}</p>
        <div class="tour-foot">
          <button type="button" class="tour-skip" @click="skip">Salta l'ajuda</button>
          <button v-if="shown > 0" type="button" class="button" @click="move(-1)">Enrere</button>
          <button ref="next" type="button" class="button is-primary" @click="move(1)">{{ last ? 'Fet' : 'Següent' }}</button>
        </div>
      </div>
    </div>
  </teleport>
</template>

<script>
import { mapState } from 'pinia'
import { useTours } from '@/stores/tours'
import { placeBubble } from '@/domain/tours'

// a view just opened draws its parts for a while; the one shown has them
const WAIT_MS = 4000
const SHORT_MS = 600
const POLL_MS = 100
const PAD = 6
const BUBBLE = { width: 352, height: 220 }

const visible = el => !!el && el.getClientRects().length > 0

/** The first visible element of a list of selectors, tried in their order. */
function findTarget (selectors) {
  for (const selector of selectors.split(',')) {
    for (const el of document.querySelectorAll(selector.trim())) if (visible(el)) return el
  }
  return null
}

/** The first selector only: the view may still be drawing it. */
const preferred = selectors => findTarget(selectors.split(',')[0])

export default {
  name: 'GuidedTour',
  data () {
    // skipped: the optional steps without their part here (they don't count)
    return { step: null, shown: 0, skipped: [], rect: null, bubble: { ...BUBBLE }, viewport: { width: 1024, height: 768 }, dir: 1, seq: 0 }
  },
  computed: {
    ...mapState(useTours, ['active', 'steps', 'index']),
    total () {
      return this.steps.length - this.skipped.length
    },
    number () {
      return this.shown + 1 - this.skipped.filter(i => i < this.shown).length
    },
    last () {
      return this.shown === this.steps.length - 1
    },
    spotStyle () {
      const r = this.rect
      return { top: `${r.top - PAD}px`, left: `${r.left - PAD}px`, width: `${r.width + 2 * PAD}px`, height: `${r.height + 2 * PAD}px` }
    },
    bubbleStyle () {
      const at = placeBubble(this.rect && { ...this.rect, bottom: this.rect.top + this.rect.height + PAD, top: this.rect.top - PAD }, this.bubble, this.viewport)
      return { top: `${at.top}px`, left: `${at.left}px` }
    }
  },
  watch: {
    active (on) {
      this.skipped = []
      if (on) this.show()
      else this.step = null
    },
    index () {
      if (this.active) this.show()
    }
  },
  created () {
    // the element lit: not reactive, read on each measure
    this.target = null
  },
  mounted () {
    window.addEventListener('resize', this.measure)
    window.addEventListener('scroll', this.measure, true)
    window.addEventListener('keydown', this.onKey)
    if (this.active) this.show()
  },
  beforeUnmount () {
    window.removeEventListener('resize', this.measure)
    window.removeEventListener('scroll', this.measure, true)
    window.removeEventListener('keydown', this.onKey)
  },
  methods: {
    // the step's view, then its target (waiting for the view to draw it)
    async show () {
      const seq = ++this.seq
      const tours = useTours()
      const index = this.index
      const step = this.steps[index]
      if (!step) return
      // nothing of the last step stays on screen while this one is looked for
      this.step = null
      const opens = !!(step.route && this.$route && this.$route.path !== step.route)
      if (opens) {
        // replace: going through the tour adds nothing to the history
        await this.$router.replace(step.route).catch(() => {})
      }
      let el = null
      if (step.target) {
        const until = Date.now() + (opens ? WAIT_MS : SHORT_MS)
        // a view being drawn: its first selector (the others may be there
        // already, as a frame of it); the view shown: any of them
        const pick = opens ? preferred : findTarget
        while (!(el = pick(step.target)) && Date.now() < until) {
          await new Promise(resolve => setTimeout(resolve, POLL_MS))
          if (seq !== this.seq) return
        }
        if (!el) el = findTarget(step.target)
        if (!el && step.optional) {
          if (!this.skipped.includes(index)) this.skipped.push(index)
          const next = this.index + this.dir
          if (next >= 0 && next < this.steps.length) tours.go(next)
          else this.finish()
          return
        }
      }
      if (seq !== this.seq) return
      this.target = el
      this.shown = index
      if (el && el.scrollIntoView) el.scrollIntoView({ block: el.getBoundingClientRect().height > window.innerHeight * 0.6 ? 'start' : 'center' })
      this.step = step
      this.measure()
      this.$nextTick(() => {
        this.measure()
        if (this.$refs.next) this.$refs.next.focus()
      })
    },
    measure () {
      if (!this.step) return
      this.viewport = { width: window.innerWidth, height: window.innerHeight }
      const el = this.target
      if (el && visible(el)) {
        const r = el.getBoundingClientRect()
        // what is on screen of it
        const top = Math.max(r.top, 0)
        const left = Math.max(r.left, 0)
        const bottom = Math.min(r.bottom, this.viewport.height)
        const right = Math.min(r.right, this.viewport.width)
        this.rect = { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
      } else {
        this.rect = null
      }
      const b = this.$refs.bubble
      if (b) {
        const size = b.getBoundingClientRect()
        if (size.width && size.height) this.bubble = { width: size.width, height: size.height }
      }
    },
    move (delta) {
      if (!this.step) return
      if (delta > 0 && this.last) return this.finish()
      this.dir = delta
      useTours().go(this.shown + delta)
    },
    skip () {
      this.finish()
    },
    finish () {
      this.seq++
      this.step = null
      this.target = null
      return useTours().finish()
    },
    onKey (event) {
      if (!this.active) return
      if (event.key === 'Escape') this.skip()
      else if (event.key === 'ArrowRight') this.move(1)
      else if (event.key === 'ArrowLeft' && this.shown > 0) this.move(-1)
    }
  }
}
</script>

<style scoped>
.tour { position: fixed; inset: 0; z-index: 1000; }
.tour-veil { position: absolute; inset: 0; }
.tour-veil.is-dark { background: rgba(15, 23, 42, .55); }
.tour-spot {
  position: absolute; border-radius: 10px; pointer-events: none;
  box-shadow: 0 0 0 3px var(--a-accent, #0e7a64), 0 0 0 9999px rgba(15, 23, 42, .55);
  transition: top .2s ease, left .2s ease, width .2s ease, height .2s ease;
}
.tour-bubble {
  position: absolute; width: 22rem; max-width: calc(100vw - 2rem);
  padding: 1rem 1.125rem; border-radius: 12px;
  background: var(--a-surface, #fff); color: var(--a-fg, #17191e);
  box-shadow: 0 16px 40px rgba(0, 0, 0, .25);
}
.tour-count { margin: 0 0 .25rem; font-size: .75rem; font-weight: 600; color: var(--a-muted, #6b7280); }
.tour-title { margin: 0 0 .5rem; font-size: 1.0625rem; font-weight: 800; }
.tour-text { margin: 0 0 1rem; font-size: .9375rem; line-height: 1.45; }
.tour-foot { display: flex; align-items: center; gap: .5rem; }
.tour-foot .button { height: 2.25rem; }
.tour-skip {
  margin-right: auto; padding: 0; border: 0; background: none; cursor: pointer;
  font: inherit; font-size: .875rem; color: var(--a-muted, #6b7280); text-decoration: underline;
}
</style>
