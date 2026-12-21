import { useTaskAlerts } from '@/stores/taskAlerts'
import { usePointRequestAlerts } from '@/stores/pointRequestAlerts'
import { useChangelogNews } from '@/stores/changelogNews'
import { useNotifications } from '@/stores/notifications'

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// the entries whose counter is her notifications of one kind (issues/462)
const NOTIFICATION_BADGES = {
  // the open ones too (issues/496)
  incidences: { kind: 'incidence', title: n => plural(n, 'incidència oberta o amb novetats', 'incidències obertes o amb novetats') },
  invoices: { kind: 'invoice', title: n => plural(n, 'factura nova', 'factures noves') },
  inbox: { kind: 'inbox', title: n => plural(n, 'factura de la safata assignada a tu', 'factures de la safata assignades a tu') }
}

/**
 * What a side menu entry signals, from its `badge`: a count (tasks, delivery
 * point requests, incidences, invoices, the inbox) or only a dot (changelog
 * news); null when nothing.
 * { count?, late, title }
 */
export const menuItemMark = item => {
  if (!item) return null
  const byKind = NOTIFICATION_BADGES[item.badge]
  if (byKind) {
    const count = useNotifications().countOf(byKind.kind)
    return count ? { count, late: true, title: byKind.title(count) } : null
  }
  if (item.badge === 'pointRequests') {
    // the office: the requests to decide (issues/490); the member: the
    // answers to hers she hasn't opened (issues/462)
    const requests = usePointRequestAlerts()
    const answers = useNotifications().countOf('point_request')
    const count = requests.count + answers
    const title = [requests.title, answers ? plural(answers, "resposta a una consulta de punt d'entrega", "respostes a consultes de punt d'entrega") : '']
      .filter(Boolean).join(' · ')
    return count ? { count, late: true, title } : null
  }
  if (item.badge === 'tasks') {
    // what is new = the tasks with a red dot on their card (issues/462)
    const alerts = useTaskAlerts()
    const fresh = useNotifications().countOf('task')
    const count = alerts.overdue + fresh
    const parts = []
    if (alerts.overdue) parts.push(plural(alerts.overdue, 'vençuda', 'vençudes'))
    if (fresh) parts.push(plural(fresh, 'novetat', 'novetats'))
    return count ? { count, late: alerts.overdue > 0, title: 'Tasques: ' + parts.join(' · ') } : null
  }
  if (item.badge === 'changelog') {
    return useChangelogNews().hasNews ? { late: true, title: 'Hi ha novetats' } : null
  }
  return null
}

/** The first mark among these entries (a folded menu group shows it on its label). */
export const groupMark = items => {
  const marks = (items || []).map(menuItemMark).filter(Boolean)
  return marks.find(m => m.late) || marks[0] || null
}
