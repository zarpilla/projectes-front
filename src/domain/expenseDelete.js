// Deleting an expense (issues/511): received invoices and other expenses, diets
// included. VeriFactu only records issued invoices; what deleting an expense
// can break is VAT and IRPF, so it can't be deleted once paid, settled or
// locked. The same rules as the API's services/expense-delete-guard.js, read
// from the document; the API also refuses it when it is validated in
// Tresoreria or is in a filed VAT return, and says why.

export const DELETABLE_TYPES = ["received-invoices", "received-expenses"];

const CENT = 0.005;
const isZero = (v) => Math.abs(Number(v) || 0) < CENT;

function payments(doc) {
  let list = doc && doc.partial_payments;
  if (typeof list === "string") {
    try {
      list = JSON.parse(list);
    } catch {
      list = null;
    }
  }
  return Array.isArray(list) ? list : [];
}

/** A document that moves no money: «paid» doesn't stop deleting it (a diet left at zero). */
export function isZeroDocument(doc) {
  return isZero(doc.total) && isZero(doc.total_vat) && isZero(doc.total_irpf);
}

/** Why the expense can't be deleted, as a sentence; "" when it can. */
export function deleteBlocker(doc) {
  if (!doc) return "";
  const reasons = [];
  if (doc.updatable === false) reasons.push("té «Modificable» desactivat");
  if (!isZeroDocument(doc) && (doc.paid || doc.paid_date || payments(doc).length)) reasons.push("està pagada o té pagaments");
  if (doc.vat_paid_date) reasons.push("té l'IVA saldat");
  if (doc.irpf_paid_date) reasons.push("té l'IRPF saldat");
  return reasons.length ? `No es pot esborrar: ${reasons.join(", ")}.` : "";
}
