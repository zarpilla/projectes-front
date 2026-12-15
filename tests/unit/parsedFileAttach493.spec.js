// issues/493: «Omple dades a partir de PDF o foto» read the file but left it
// out of «Adjunts»: it had to be uploaded again once the document was saved.
// Applying the data now attaches it (unless unticked): into the form on a new
// document, straight onto a saved one.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const post = vi.fn()
const get = vi.fn()
vi.mock('@/service/index', () => ({ default: () => ({ post, get, put: vi.fn() }) }))
import DocumentForm from '@/components/DocumentForm.vue'

const file = new File(['%PDF-1.4'], 'factura.pdf', { type: 'application/pdf' })

const form = (extra = {}) => {
  const data = DocumentForm.data.call({ $route: { query: {} }, getClearFormObject: () => ({}) })
  const c = {
    ...data,
    type: 'received-invoices',
    entity: 'received-invoice',
    clients: [],
    form: { documents: [], projects: [], lines: [] },
    $buefy: { snackbar: { open: vi.fn() } },
    ...extra
  }
  c.attachParsedFile = DocumentForm.methods.attachParsedFile.bind(c)
  c.uploaded = DocumentForm.methods.uploaded.bind(c)
  c.clientSelected = vi.fn()
  return c
}

beforeEach(() => {
  post.mockReset()
  get.mockReset()
})

describe('the file read goes to «Adjunts» (issues/493)', () => {
  it('a new document: uploaded unattached, kept in the form to be saved with it', async () => {
    const c = form({ parsedInvoice: { invoice_number: 'F-1' }, invoiceParsedFile: file, invoiceAttachFile: true })
    post.mockResolvedValue({ data: [{ id: 70, name: 'factura.pdf' }] })
    await DocumentForm.methods.applyParsedInvoice.call(c)
    const body = post.mock.calls[0][1]
    expect(post.mock.calls[0][0]).toBe('upload')
    expect(body.get('files').name).toBe('factura.pdf')
    expect(body.get('ref')).toBe(null)
    expect(c.form.documents).toEqual([{ id: 70, name: 'factura.pdf' }])
    expect(c.form.contact_invoice_number).toBe('F-1')
    expect(c.invoiceParsedFile).toBe(null)
  })

  it('a saved document: attached to it straight away', async () => {
    const c = form({ invoiceParsedFile: file, invoiceAttachFile: true, parsedInvoice: {} })
    c.form.id = 33
    post.mockResolvedValue({ data: [{ id: 71, name: 'factura.pdf' }] })
    get.mockResolvedValue({ data: { documents: [{ id: 71, name: 'factura.pdf' }] } })
    await DocumentForm.methods.applyParsedInvoice.call(c)
    const body = post.mock.calls[0][1]
    expect(body.get('ref')).toBe('received-invoice')
    expect(body.get('refId')).toBe('33')
    expect(body.get('field')).toBe('documents')
    expect(get).toHaveBeenCalledWith('received-invoices/33')
    expect(c.form.documents).toEqual([{ id: 71, name: 'factura.pdf' }])
  })

  it('unticked, or already attached: nothing uploaded', async () => {
    const c = form({ invoiceParsedFile: file, invoiceAttachFile: false, parsedInvoice: {} })
    await DocumentForm.methods.applyParsedInvoice.call(c)
    const d = form({ invoiceParsedFile: file, invoiceAttachFile: true, parsedInvoice: {} })
    d.form.documents = [{ id: 5, name: 'factura.pdf' }]
    await DocumentForm.methods.applyParsedInvoice.call(d)
    expect(post).not.toHaveBeenCalled()
  })
})
