// issues/495 (Joel, la Diligència): in Comandes, the calendar of a date edited
// inline on one of the last rows was cut off by the table. Inline datepickers
// in table rows put the calendar on the body and open it upwards when there's
// no room under the field.
import { describe, it, expect, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import Buefy from 'buefy'
import RowDatepicker, { popupPosition, CALENDAR_HEIGHT } from '@/components/RowDatepicker.vue'
import fs from 'node:fs'
import path from 'node:path'

const rect = (top, height = 30) => ({ top, bottom: top + height, left: 0, right: 100, width: 100, height })

describe('popupPosition (issues/495)', () => {
  it('down when it fits under the field, up when only above, down when neither', () => {
    expect(popupPosition(rect(100), 900)).toBe('is-bottom-right')
    expect(popupPosition(rect(800), 900)).toBe('is-top-right')
    expect(popupPosition(rect(900 - 30 - CALENDAR_HEIGHT), 900)).toBe('is-bottom-right')
    expect(popupPosition(rect(200), 400)).toBe('is-bottom-right')
  })
})

describe('RowDatepicker (issues/495)', () => {
  const realHeight = window.innerHeight
  const setHeight = h => Object.defineProperty(window, 'innerHeight', { value: h, configurable: true, writable: true })
  afterEach(() => { setHeight(realHeight); document.body.innerHTML = '' })

  function mountAt (top, extra = {}) {
    setHeight(900)
    const w = mount(RowDatepicker, {
      attachTo: document.body,
      props: { modelValue: new Date(2026, 11, 2), placeholder: 'Data', 'data-test': 'edit-date', ...extra },
      global: { plugins: [Buefy] }
    })
    w.element.firstElementChild.getBoundingClientRect = () => rect(top)
    return w
  }

  it('the calendar goes to the body, with the attributes given', () => {
    const w = mountAt(100)
    const picker = w.findComponent({ name: 'BDatepicker' })
    expect(picker.props('appendToBody')).toBe(true)
    expect(picker.props('placeholder')).toBe('Data')
    expect(picker.props('modelValue')).toEqual(new Date(2026, 11, 2))
    w.unmount()
  })

  it('opens upwards from a row near the bottom of the window, downwards elsewhere', async () => {
    const low = mountAt(820)
    await low.find('[data-test=edit-date]').trigger('mousedown')
    expect(low.findComponent({ name: 'BDatepicker' }).props('position')).toBe('is-top-right')
    low.unmount()
    const high = mountAt(100)
    await high.find('[data-test=edit-date]').trigger('focusin')
    expect(high.findComponent({ name: 'BDatepicker' }).props('position')).toBe('is-bottom-right')
    high.unmount()
  })

  it('passes the chosen date back (v-model)', async () => {
    const got = []
    const w = mountAt(100, { 'onUpdate:modelValue': d => got.push(d) })
    w.findComponent({ name: 'BDatepicker' }).vm.$emit('update:modelValue', new Date(2026, 11, 3))
    expect(got).toEqual([new Date(2026, 11, 3)])
    w.unmount()
  })

  it('the inline dates of Comandes, grouped pickups and Projectes use it', () => {
    const src = f => fs.readFileSync(path.resolve(__dirname, '../../src/components', f), 'utf8')
    expect(src('OrdersTable.vue')).toMatch(/<row-datepicker v-else-if="col.edit === 'estimated'"/)
    expect(src('CollectionGroupRows.vue').match(/<row-datepicker /g)).toHaveLength(2)
    expect(src('ProjectsTable.vue').match(/<row-datepicker/g)).toHaveLength(2)
  })
})
