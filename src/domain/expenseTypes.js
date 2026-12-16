// The expense types of a document of Despeses (issues/498): those of the
// project budget lines it is assigned to, as `<type>/list` gives them
// (`expense_types`, names without repeats); blank when it has none.
export function expenseTypesText(doc) {
  return doc && Array.isArray(doc.expense_types) ? doc.expense_types.join(", ") : "";
}
