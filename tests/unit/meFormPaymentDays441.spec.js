// issues/441 (La Diligència): the due days of the orders' invoices are an
// entity setting, «Dies de venciment» in Configuració › Logística
// (orders_options.invoice_payment_days). The backend dates the drafts of
// «Facturar» and of the monthly run with it; empty means 15 days.
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const put = vi.fn().mockResolvedValue({ data: {} })
const get = vi.fn()
vi.mock('@/service/index', () => ({ default: () => ({ put, get }) }))
import MeForm from '@/components/MeForm.vue'

const load = async me => {
  get.mockImplementation(async url => (url === 'users/me'
    ? { data: { permissions: [{ permission: 'admin' }, { permission: 'orders_admin' }] } }
    : { data: me }))
  const c = { form: { ...MeForm.data.call({}).form }, $buefy: { toast: { open: vi.fn() }, snackbar: { open: vi.fn() } } }
  await MeForm.methods.loadData.call(c)
  return c
}

describe('«Dies de venciment» of the orders\' invoices (issues/441)', () => {
  it('is a field of the Logística block', () => {
    const source = readFileSync(resolve(__dirname, '../../src/components/MeForm.vue'), 'utf8')
    expect(source).toContain('v-model.number="form.orders_options.invoice_payment_days"')
    expect(source).toContain('Dies de venciment de les factures de comandes')
  })

  it('is saved with the logistics options, and a cleared value as null (15 days)', async () => {
    const c = await load({ name: 'Coop', orders_options: { id: 3, invoice_concept: 'Serveis', invoice_payment_days: 15 } })
    c.form.orders_options.invoice_payment_days = 30
    await MeForm.methods.submit.call(c)
    expect(put.mock.calls.at(-1)[1].orders_options).toEqual({ id: 3, invoice_concept: 'Serveis', invoice_payment_days: 30 })

    c.form.orders_options.invoice_payment_days = ''
    await MeForm.methods.submit.call(c)
    expect(put.mock.calls.at(-1)[1].orders_options).toEqual({ id: 3, invoice_concept: 'Serveis', invoice_payment_days: null })
  })
})
