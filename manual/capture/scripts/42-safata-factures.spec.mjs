// 42. Safata de factures — invoices and tickets sent by e-mail to factures+<entitat>@esstrapis.org
// (issues/493): the Despeses «Safata» button, the inbox, who may send, the actions menu, reviewing an
// invoice (the read data and the attached file), a diet, the reviewed tab; plus «Omple dades a partir
// de PDF o foto» attaching the file it read (chapter 19).
//
// Data: projectes_v5_493 (copy of the anonymized resilience copy). The inbox items were made by
// posting four e-mails from persona2@exemple.coop to POST /invoice-inboxes/email with generated
// one-page PDFs (factura-2026-0187.pdf: project «Pla de transició energètica», vendor Cooperativa Riu
// Clar SCCL; tiquet-papereria.pdf: «tipus: despesa»; tiquet-restaurant.pdf: «tipus: dieta»;
// factura-sala.pdf: unknown project and a read error), then setting their `parsed` data by hand: the
// local parser has no key. «Qui pot enviar» holds gestoria@exemple.coop and @proveidora-demo.coop.
// The parser answer of the last step is mocked (route.fulfill), nothing is sent to z.ai.
//
// tiquet-papereria.pdf was set to «Revisada» by hand (state done, received_expense 593 of the copy,
// its parsed data matched to that expense). The script saves nothing.
import { test } from '@playwright/test'
import { start, login, settle, shot } from '../helpers.mjs'

const parsed = {
  vendor_name: 'Cooperativa Riu Clar SCCL', vendor_tax_id: 'B00000006', invoice_number: '2026-0211',
  invoice_date: '2026-12-11', total_amount: 121, currency: 'EUR',
  line_items: [{ description: 'Revisió de comptes', quantity: 1, unit_price: 100, vat_rate: 21 }]
}
const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n')

test('42-safata-factures', async ({ page }) => {
  test.setTimeout(300_000)
  await start(page, '42-safata-factures')
  await login(page)

  // the button in Despeses
  await page.goto('/factures-rebudes')
  const inboxButton = page.locator('main a, main button, a.button', { hasText: 'Safata' }).first()
  await inboxButton.waitFor({ timeout: 60_000 })
  await settle(page, 800)
  await shot(page, 'boto-safata', { clip: { x: 248, y: 0, width: 1192, height: 390 } })

  // the inbox
  await page.goto('/safata-factures')
  await page.getByText('factures+entitat@esstrapis.org').waitFor({ timeout: 60_000 })
  await settle(page, 800)
  await shot(page, 'safata')

  await page.getByRole('button', { name: 'Qui pot enviar' }).click()
  await settle(page, 400)
  await shot(page, 'qui-pot-enviar')
  await page.getByRole('button', { name: 'Qui pot enviar' }).click()
  await settle(page, 400)

  // the actions menu of the item that could not be read
  const errorRow = page.locator('tr', { hasText: 'factura-sala.pdf' })
  await errorRow.getByRole('button', { name: 'Més accions' }).click()
  await settle(page, 400)
  await shot(page, 'accions')
  await page.keyboard.press('Escape')
  await page.mouse.click(5, 880)
  await settle(page, 400)

  // review an invoice: the read data, then the form with the file attached
  await page.locator('tr', { hasText: 'factura-2026-0187.pdf' }).locator('a', { hasText: 'Revisa' }).first().click()
  await page.getByText('Factura extreta').waitFor({ timeout: 60_000 })
  await settle(page, 800)
  await shot(page, 'factura-extreta')
  await page.getByRole('button', { name: 'Aplica les dades' }).click()
  await settle(page, 1200)
  await shot(page, 'factura-revisada')

  // a diet
  await page.goto('/safata-factures')
  await page.getByText('tiquet-restaurant.pdf').waitFor({ timeout: 60_000 })
  await settle(page, 600)
  await page.locator('tr', { hasText: 'tiquet-restaurant.pdf' }).locator('a', { hasText: 'Revisa' }).first().click()
  await page.getByText('Nova Dieta').waitFor({ timeout: 60_000 })
  await settle(page, 1000)
  await shot(page, 'dieta')
  await page.keyboard.press('Escape')
  await settle(page, 400)

  // the reviewed tab
  await page.goto('/safata-factures')
  await page.getByText('factures+entitat@esstrapis.org').waitFor({ timeout: 60_000 })
  await page.getByRole('tab', { name: 'Revisades' }).click()
  await settle(page, 800)
  await shot(page, 'revisades')

  // «Omple dades a partir de PDF o foto» on a new invoice also attaches the file
  await page.route(/\/api\/received-invoices\/upload$/, route =>
    route.request().method() === 'POST' && !route.request().postData()?.includes('name="ref"')
      ? route.fulfill({ contentType: 'application/json', body: JSON.stringify(parsed) })
      : route.continue())
  await page.goto('/document/0/received-invoices')
  await page.getByText('Omple dades a partir de PDF o foto').first().waitFor({ timeout: 60_000 })
  await settle(page, 800)
  await page.locator('input[type=file]').first().setInputFiles({ name: 'factura-2026-0211.pdf', mimeType: 'application/pdf', buffer: pdf })
  await page.getByText('Factura extreta').waitFor({ timeout: 60_000 })
  await settle(page, 800)
  await shot(page, 'omple-dades-adjunta')
  await page.unroute(/\/api\/received-invoices\/upload$/)
  await page.getByRole('button', { name: 'Aplica les dades' }).click()
  await settle(page, 1500)
  await shot(page, 'omple-dades-adjunt')
})
