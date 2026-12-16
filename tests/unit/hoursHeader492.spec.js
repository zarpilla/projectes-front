// issues/492 — the four views of Hores share one header: the title «Hores»
// (the switch names the view), no per-view subtitle; «Últimes modificades»
// is gone from Mes.
import { describe, it, expect, vi } from 'vitest'
vi.mock('@/service/index', () => ({ default: () => ({ get: vi.fn(async () => ({ data: [] })) }) }))
import Dedicacio from '@/views/Dedicacio.vue'
import Jornada from '@/views/Jornada.vue'
import HoresCalendari from '@/views/HoresCalendari.vue'
import DedicationInput from '@/components/DedicationInput.vue'

describe('the header of Hores (issues/492)', () => {
  it('is «Hores» on Mes and Registre, as on Setmana / Dia', () => {
    expect(Dedicacio.computed.titleStack.call({})).toEqual(['Projectes', 'Hores'])
    expect(Jornada.computed.titleStack.call({})).toEqual(['Projectes', 'Hores'])
  })

  it('has no subtitle of its own on any view', () => {
    expect(Jornada.computed.subtitle).toBeUndefined()
    expect(HoresCalendari.computed.subtitle).toBeUndefined()
  })

  it('Mes has no «Últimes modificades» filter', () => {
    expect(DedicationInput.props.last).toBeUndefined()
    expect(Dedicacio.data.call({}).filters).not.toHaveProperty('lastUpdated')
  })
})
