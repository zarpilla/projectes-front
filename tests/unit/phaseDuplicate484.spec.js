// Duplicating a phase of the original quote (issues/484, Arran de Terra): a
// pop-up asks whether the copy keeps the lines' «Previsió fac.» / «Previsió pag.»
// dates or moves them exactly one year later (29/02 → 28/02).
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Buefy from 'buefy'
import moment from 'moment'
import { nextYear, lineNextYear, phaseHasLineDates } from '@/domain/phaseDuplicate'

const get = vi.fn(() => Promise.resolve({ data: [] }))
vi.mock('@/service/index', () => ({ default: () => ({ get }) }))

import ProjectPhases from '@/components/ProjectPhases.vue'
import { useMainStore } from '@/stores/main'

describe('one year later (issues/484)', () => {
  it('moves text dates and Date objects, keeping their form', () => {
    expect(nextYear('2026-07-12')).toBe('2027-07-12')
    const d = nextYear(new Date(2026, 6, 12))
    expect(d).toBeInstanceOf(Date)
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2027, 6, 12])
  })
  it('29 February becomes 28 February', () => {
    expect(nextYear('2028-02-29')).toBe('2029-02-28')
    const d = nextYear(new Date(2028, 1, 29))
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2029, 1, 28])
  })
  it('leaves empty values alone and only touches the two dates', () => {
    expect(nextYear(null)).toBe(null)
    expect(lineNextYear({ concept: 'X', date: '2026-01-31', date_estimate_document: null, amount: 5 }))
      .toEqual({ concept: 'X', date: '2027-01-31', date_estimate_document: null, amount: 5 })
  })
  it('asks only when a line has a date', () => {
    expect(phaseHasLineDates({ incomes: [{}], expenses: [{ date: '2026-03-01' }] })).toBe(true)
    expect(phaseHasLineDates({ incomes: [{}], expenses: [] })).toBe(false)
  })
})

const phase = () => ({
  id: 1, name: 'ESTRUCTURA', position: 0,
  incomes: [{ id: 10, concept: 'Quota', quantity: 1, amount: 100, vat_pct: 21, date_estimate_document: '2026-07-12', date: '2026-08-12' }],
  expenses: [{ id: 20, concept: 'Lloguer', quantity: 1, amount: 50, vat_pct: 21, date_estimate_document: '2028-02-29', date: null }]
})

const mountPhases = async mode => {
  const pinia = createPinia()
  setActivePinia(pinia)
  useMainStore().me = { options: {} }
  const wrapper = mount(ProjectPhases, {
    props: { form: { id: 1 }, contacts: [], editable: true, mode, projectPhases: [phase()] },
    global: { plugins: [pinia, Buefy] }
  })
  await flushPromises()
  return wrapper
}

// the component holds the line dates as Date objects: compare the days
const ymd = v => (v ? moment(v).format('YYYY-MM-DD') : v)
const days = line => ({ invoice: ymd(line.date_estimate_document), payment: ymd(line.date) })

// the pop-up's choice: onConfirm = one year later, onCancel = the same dates
const duplicateAnswering = async (wrapper, answer) => {
  const confirm = vi.spyOn(wrapper.vm.$buefy.dialog, 'confirm').mockImplementation(opts => {
    if (answer === 'later') opts.onConfirm()
    else opts.onCancel()
  })
  wrapper.vm.duplicatePhase(0)
  await flushPromises()
  return confirm
}

describe('ProjectPhases «Duplica la fase» (issues/484)', () => {
  beforeEach(() => get.mockClear())

  it('in the original quote, asks and moves the dates one year later', async () => {
    const wrapper = await mountPhases('simple')
    const confirm = await duplicateAnswering(wrapper, 'later')
    expect(confirm).toHaveBeenCalledTimes(1)
    const [original, copy] = wrapper.vm.phases
    expect(copy.name).toBe('ESTRUCTURA (còpia)')
    expect(copy.incomes[0]).toMatchObject({ id: undefined, concept: 'Quota', amount: 100 })
    expect(days(copy.incomes[0])).toEqual({ invoice: '2027-07-12', payment: '2027-08-12' })
    expect(copy.expenses[0]).toMatchObject({ id: undefined, concept: 'Lloguer', amount: 50 })
    expect(days(copy.expenses[0])).toEqual({ invoice: '2029-02-28', payment: null })
    // the original keeps its dates
    expect(days(original.incomes[0])).toEqual({ invoice: '2026-07-12', payment: '2026-08-12' })
  })

  it('in the original quote, can keep the exact dates', async () => {
    const wrapper = await mountPhases('simple')
    await duplicateAnswering(wrapper, 'same')
    const copy = wrapper.vm.phases[1]
    expect(days(copy.incomes[0])).toEqual({ invoice: '2026-07-12', payment: '2026-08-12' })
    expect(days(copy.expenses[0]).invoice).toBe('2028-02-29')
  })

  it('in the execution, duplicates as before, without asking', async () => {
    const wrapper = await mountPhases('')
    const confirm = await duplicateAnswering(wrapper, 'later')
    expect(confirm).not.toHaveBeenCalled()
    expect(days(wrapper.vm.phases[1].incomes[0]).invoice).toBe('2026-07-12')
  })
})
