// issues/493: received invoices sent by e-mail to factures+<entitat>@esstrapis.org
// wait in «Safata de factures». «Revisa» opens a new received invoice filled
// from what the reader found, with the file attached and the suggested vendor
// and project; saving it marks the inbox item as done.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const put = vi.fn().mockResolvedValue({ data: {} })
const get = vi.fn()
const post = vi.fn()
vi.mock('@/service/index', () => ({ default: () => ({ put, get, post }) }))
import InvoiceInbox from '@/views/InvoiceInbox.vue'
import DocumentForm from '@/components/DocumentForm.vue'

const buefy = () => ({ snackbar: { open: vi.fn() }, toast: { open: vi.fn() } })

beforeEach(() => {
  put.mockClear()
  get.mockReset()
})

describe('Safata de factures', () => {
  const view = () => ({ ...InvoiceInbox.data.call({}), $buefy: buefy(), notes: { forget: vi.fn(), markRead: vi.fn(), isNew: () => false } })

  it('loads the pending items of the tab and counts them', async () => {
    const c = view()
    get.mockResolvedValue({ data: [{ id: 1, state: 'pending' }, { id: 2, state: 'pending' }] })
    await InvoiceInbox.methods.load.call(c)
    expect(get.mock.calls[0][0]).toContain('_where[state]=pending')
    expect(c.items).toHaveLength(2)
    expect(c.counts.pending).toBe(2)
  })

  it('changing tab loads the items of that state', async () => {
    const load = vi.fn()
    InvoiceInbox.watch.tab.call({ load })
    expect(load).toHaveBeenCalled()
  })

  it('discarding takes the item off the list', async () => {
    const c = view()
    c.items = [{ id: 1, state: 'pending' }, { id: 2, state: 'pending' }]
    await InvoiceInbox.methods.setState.call(c, c.items[0], 'discarded')
    expect(put).toHaveBeenCalledWith('invoice-inboxes/1', { state: 'discarded' })
    expect(c.items.map(i => i.id)).toEqual([2])
    expect(c.counts.pending).toBe(1)
  })

  it('«Torna a llegir» puts what the reader found on the row', async () => {
    const c = view()
    c.items = [{ id: 1, state: 'pending', parse_error: 'x' }]
    post.mockResolvedValue({ data: { id: 1, parse_error: null, parsed: { invoice_number: 'F-9' } } })
    await InvoiceInbox.methods.reparse.call(c, c.items[0])
    expect(post).toHaveBeenCalledWith('invoice-inboxes/1/reparse')
    expect(c.items[0]).toMatchObject({ parse_error: null, parsed: { invoice_number: 'F-9' } })
    expect(c.reparsing).toBe(null)
  })

  it('reads the dates the parser gives in either format', () => {
    expect(InvoiceInbox.methods.formatDate('2026-12-01')).toBe('01/12/2026')
    expect(InvoiceInbox.methods.formatDate('01/12/2026')).toBe('01/12/2026')
    expect(InvoiceInbox.methods.formatDate(null)).toBe('')
  })
})

describe('DocumentForm from an inbox item', () => {
  const form = () => {
    const data = DocumentForm.data.call({ $route: { query: {} }, getClearFormObject: () => ({}) })
    return {
      ...data,
      type: 'received-invoices',
      clients: [{ id: 7, name: 'Paperera SL', nif: 'B12345678' }],
      form: { documents: [], projects: [] },
      projectSelected: vi.fn(),
      $buefy: buefy()
    }
  }

  it('attaches the file, picks project and vendor and shows what was read', async () => {
    const c = form()
    get.mockResolvedValue({
      data: {
        id: 5,
        state: 'pending',
        file: { id: 90, url: '/uploads/f.pdf' },
        contact: { id: 7 },
        project: { id: 3, name: '[2026-001] Web' },
        parsed: { vendor_name: 'Paperera SL', invoice_number: 'F-1' }
      }
    })
    await DocumentForm.methods.loadInboxItem.call(c, 5)
    expect(get.mock.calls[0][0]).toBe('invoice-inboxes/5?populate=*')
    expect(c.inboxItem.id).toBe(5)
    expect(c.form.documents).toEqual([{ id: 90, url: '/uploads/f.pdf' }])
    expect(c.projectSelected).toHaveBeenCalledWith({ id: 3, name: '[2026-001] Web' })
    expect(c.invoiceMatchedContact).toMatchObject({ id: 7 })
    expect(c.isInvoiceModalActive).toBe(true)
  })

  it('an item already reviewed is not loaded again', async () => {
    const c = form()
    get.mockResolvedValue({ data: { id: 5, state: 'done' } })
    await DocumentForm.methods.loadInboxItem.call(c, 5)
    expect(c.inboxItem).toBe(null)
    expect(c.$buefy.snackbar.open).toHaveBeenCalled()
  })

  it('saving the invoice marks the item done with it', async () => {
    const c = form()
    c.inboxItem = { id: 5 }
    await DocumentForm.methods.markInboxItemDone.call(c, 123)
    expect(put).toHaveBeenCalledWith('invoice-inboxes/5', { state: 'done', received_invoice: 123 })
    expect(c.inboxItem).toBe(null)
  })
})

// 2026-12-16: a diet ticket (a meal) is an expense; the app's «Dieta» is
// mileage only, so the inbox no longer opens the diet dialog (issues/493)
describe('Factura o despesa', () => {
  it('«Revisa» opens the form of the kind; an item imported as a diet is an expense', () => {
    const row = { id: 8 }
    expect(InvoiceInbox.methods.reviewPath(row, 'invoice')).toBe('/document/0/received-invoices?safata=8')
    expect(InvoiceInbox.methods.reviewPath(row, 'expense')).toBe('/document/0/received-expenses?safata=8')
    expect(InvoiceInbox.methods.reviewPath(row, 'diet')).toBe('/document/0/received-expenses?safata=8')
    expect(InvoiceInbox.methods.kindOf({ kind: 'diet' })).toBe('expense')
    expect(InvoiceInbox.methods.kindOf({ kind: 'expense' })).toBe('expense')
    expect(InvoiceInbox.methods.kindOf({ kind: 'invoice' })).toBe('invoice')
    expect(InvoiceInbox.methods.kindOf({})).toBe('invoice')
    expect(InvoiceInbox.methods.kindLabel('expense')).toBe('Despesa')
    expect(InvoiceInbox.methods.kindLabel(undefined)).toBe('Factura')
    expect(InvoiceInbox.data.call({}).kinds).toEqual(['invoice', 'expense'])
  })

  it('an expense from the inbox gets its file, project and the read data, as an invoice does', async () => {
    const data = DocumentForm.data.call({ $route: { query: {} }, getClearFormObject: () => ({}) })
    const c = { ...data, type: 'received-expenses', clients: [], form: { documents: [], projects: [] }, projectSelected: vi.fn(), $buefy: buefy() }
    get.mockResolvedValue({
      data: { id: 9, state: 'pending', kind: 'diet', sender_user_id: 12, file: { id: 91 }, project: { id: 3, name: 'P' }, parsed: { invoice_date: '2026-12-01', total_amount: 14.5 } }
    })
    await DocumentForm.methods.loadInboxItem.call(c, 9)
    expect(c.form.documents).toEqual([{ id: 91 }])
    expect(c.projectSelected).toHaveBeenCalledWith({ id: 3, name: 'P' })
    expect(c.isInvoiceModalActive).toBe(true)
    expect(c.parsedInvoice).toMatchObject({ total_amount: 14.5 })
  })

  it('an expense is marked done with the expense', async () => {
    const data = DocumentForm.data.call({ $route: { query: {} }, getClearFormObject: () => ({}) })
    const c = { ...data, type: 'received-expenses', inboxItem: { id: 9 }, $buefy: buefy() }
    await DocumentForm.methods.markInboxItemDone.call(c, 77)
    expect(put).toHaveBeenCalledWith('invoice-inboxes/9', { state: 'done', received_expense: 77 })
  })

  // review of 2026-12-16: a failure here was only logged, the item stayed
  // pending and could be reviewed (and the document created) again
  it('when the item cannot be marked done, the user is told', async () => {
    const data = DocumentForm.data.call({ $route: { query: {} }, getClearFormObject: () => ({}) })
    const c = { ...data, type: 'received-invoices', inboxItem: { id: 9 }, $buefy: buefy() }
    put.mockRejectedValueOnce(new Error('500'))
    await DocumentForm.methods.markInboxItemDone.call(c, 77)
    expect(c.$buefy.snackbar.open).toHaveBeenCalledWith(expect.objectContaining({ type: 'is-warning' }))
    expect(c.inboxItem).toBe(null)
  })
})
