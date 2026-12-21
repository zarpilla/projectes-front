// issues/501 (La Diligència, 2026-12-18): the order form shows, under
// «Número de caixes», the note «El pes màxim per caixa és de 20kg!», in the
// same field-message style as the other notes. A collection order keeps its
// own note: its boxes are calculated from the orders it collects. Consumption
// points (one line per recipient) show it under the lines' total.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import OrdersForm from '@/components/OrdersForm.vue'

const NOTE = 'El pes màxim per caixa és de 20kg!'
const unitsMessage = form => OrdersForm.computed.unitsMessage.call({ form })

describe('max weight per box note (issues/501)', () => {
  it('is the message under «Número de caixes» of an ordinary order', () => {
    expect(unitsMessage({ is_collection_order: false })).toBe(NOTE)
    expect(unitsMessage({})).toBe(NOTE)
  })

  it('a collection order keeps «Calculat des de les comandes associades»', () => {
    expect(unitsMessage({ is_collection_order: true })).toBe('Calculat des de les comandes associades')
  })

  it('the template uses it on the units field and under the lines of a consumption point', () => {
    const src = readFileSync(resolve(__dirname, '../../src/components/OrdersForm.vue'), 'utf8')
    expect(src).toMatch(/label="Número de caixes \*"[^>]*:message="unitsMessage"/)
    expect(src).toMatch(/data-test="box-weight-note">\{\{ MAX_BOX_WEIGHT_NOTE \}\}/)
    expect(OrdersForm.computed.MAX_BOX_WEIGHT_NOTE()).toBe(NOTE)
  })
})
