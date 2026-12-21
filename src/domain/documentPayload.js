// What DocumentForm sends when it saves a document (emitted/received invoices,
// expenses, incomes, quotes, ...).
//
// The form keeps each of its projects whole — phases, budget lines, estimated
// hours — because the user assigns the document to a budget line there, and
// those phases are saved afterwards with their own request (updateProjectPhases).
// The document itself only stores WHICH projects it belongs to, so its request
// carries their ids and nothing else. Sending the projects whole made an invoice
// of a large project a 459 KB upload (issues/016).
//
// The same goes for its attached files: the form keeps the file objects (name,
// url) to list them, the document only needs their ids. A new invoice filled
// from its PDF sent the POST /api/upload answer, whose `isUrlSigned` the API
// rejects: «400 Invalid key isUrlSigned at documents» (2026-12-17 to 21).

/** The reference the backend needs to link a project: its id. */
import { REIMBURSEMENT_FIELDS, paidByUserId } from './reimbursements'

// «Pagat per» (issues/510) goes as the person's id, not the user the API
// returned; her reimbursement is set from Tresoreria › Reemborsaments only.
const hasReimbursementData = form =>
  (form.paid_by_user && typeof form.paid_by_user === 'object') ||
  REIMBURSEMENT_FIELDS.some(f => Object.prototype.hasOwnProperty.call(form, f))

const projectRef = project =>
  project && typeof project === 'object' && project.id ? { id: project.id } : project

const isFileObject = file => Boolean(file) && typeof file === 'object' && Boolean(file.id)

/** The reference the backend needs to attach a file: its id. */
const fileRef = file => (isFileObject(file) ? file.id : file)

/**
 * The body of a document save. `form` is not modified.
 * @param {object} form DocumentForm's form
 */
export const documentPayload = form => {
  if (!form) return form
  const hasProjects = Array.isArray(form.projects)
  const hasFiles = Array.isArray(form.documents) && form.documents.some(isFileObject)
  const hasReimbursement = hasReimbursementData(form)
  if (!hasProjects && !hasFiles && !hasReimbursement) return form
  const payload = { ...form }
  if (hasReimbursement) {
    if (Object.prototype.hasOwnProperty.call(form, 'paid_by_user')) payload.paid_by_user = paidByUserId(form.paid_by_user)
    for (const f of REIMBURSEMENT_FIELDS) delete payload[f]
  }
  if (hasProjects) payload.projects = form.projects.map(projectRef)
  if (hasFiles) payload.documents = form.documents.map(fileRef)
  return payload
}

/**
 * The snackbar text when a save fails: the API's reason when it gave one
 * (a bare «Error» left the user, and us, guessing).
 * @param {unknown} err the request error
 */
export const documentSaveError = err => {
  const message = err && err.response && err.response.data && err.response.data.error && err.response.data.error.message
  return message ? `Error: ${message}` : 'Error'
}
