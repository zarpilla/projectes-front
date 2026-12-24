// The document tag in the «Doc.» column of a phase's lines (issues/364): its
// colour says whether the document is paid (green) or still pending (red), as
// ticked in the document's «Pagament» box. The tooltip says it in words.

export function docTagClass(doc) {
  return ["tag", "invoice-tag", "clickable", doc && doc.paid ? "is-primary" : "doc-unpaid"];
}

// kind: "incomes" (collected) or "expenses" (paid)
export function docTagTitle(doc, kind) {
  if (!doc) return "";
  const state =
    kind === "incomes"
      ? doc.paid ? "Cobrat" : "Pendent de cobrament"
      : doc.paid ? "Pagat" : "Pendent de pagament";
  const amount = doc.total_base !== undefined && doc.total_base !== null ? `${doc.total_base} € · ` : "";
  return `${amount}${state}`;
}

// The documents linked to a phase line, each with the letter its tag starts
// with and the route of its form. An invoice is an emitted one on an income
// line and a received one on an expense line.
const LINE_DOCUMENTS = {
  incomes: [
    { field: "invoice", letter: "F", type: "emitted-invoices" },
    { field: "grant", letter: "S", type: "received-grants" },
    { field: "income", letter: "D", type: "received-incomes" }
  ],
  expenses: [
    { field: "invoice", letter: "F", type: "received-invoices" },
    { field: "grant", letter: "S", type: "received-grants" },
    { field: "expense", letter: "D", type: "received-expenses" }
  ]
};

export function lineDocuments(line, kind) {
  return LINE_DOCUMENTS[kind]
    .filter(({ field }) => line[field] && line[field].id)
    .map(({ field, letter, type }) => ({
      field,
      letter,
      doc: line[field],
      to: { name: "document.edit", params: { id: line[field].id, type } }
    }));
}
