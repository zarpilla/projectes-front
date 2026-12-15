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
  const view = () => ({ ...InvoiceInbox.data.call({}), $buefy: buefy() })

  it('loads the pending items of the tab and counts them', async () => {
    const c = view()
    get.mockResolvedValue({ data: [{ id: 1, state: 'pending' }, { id: 2, state: 'pending' }] })
    await InvoiceInbox.methods.load.call(c)
    expect(get.mock.calls[0][0]).toContain('_where[state]=pending')
    expect(c.items).toHaveLength(2)
    expect(c.counts.pending).toBe(2)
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
