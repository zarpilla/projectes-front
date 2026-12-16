import { useTaskAlerts } from '@/stores/taskAlerts'
import { usePointRequestAlerts } from '@/stores/pointRequestAlerts'
import { useChangelogNews } from '@/stores/changelogNews'

/**
 * What a side menu entry signals, from its `badge`: a count (tasks, delivery
 * point requests) or only a dot (changelog news); null when nothing.
 * { count?, late, title }
 */
export const menuItemMark = item => {
  if (!item) return null
  if (item.badge === 'pointRequests') {
    const requests = usePointRequestAlerts()
    return requests.count ? { count: requests.count, late: true, title: requests.title } : null
  }
  if (item.badge === 'tasks') {
    const alerts = useTaskAlerts()
    return alerts.count ? { count: alerts.count, late: alerts.overdue > 0, title: alerts.title } : null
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
