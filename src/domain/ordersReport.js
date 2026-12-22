// «Informe de comandes» and its «Sòcia» filter (issues/471). The office (and
// the full-access staff) picks any member or all of them; anyone else, a member
// or a driver who is a member too, sees only her own orders: the filter is
// locked to her, as the API narrows `orders/infoall` to the orders she owns.

const SEES_EVERY_MEMBER = ['orders_admin', 'admin', 'projects']

export const reportOwnerLocked = permissions =>
  !(permissions || []).some(p => SEES_EVERY_MEMBER.includes(p))

export const ownerQuery = owner => (owner && owner.id ? `&owner.id=${owner.id}` : '')

export const ownerLabel = user => (user && (user.fullname || user.username)) || ''

const plain = text => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** The members whose name contains the text, accents and case aside. */
export const matchOwners = (owners, text) => {
  const wanted = plain(text).trim()
  return wanted ? owners.filter(o => plain(o.label || ownerLabel(o)).includes(wanted)) : owners
}
