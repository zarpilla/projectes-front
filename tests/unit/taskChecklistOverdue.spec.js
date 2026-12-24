// 2026-12-24: the Tasques dot said «1 vençuda» on webcoop but no card looked
// overdue: it was a checklist item (due 2026-12-03) on a task without a date,
// whose chip only said «0/1». overdueChecklist drives the red checklist chip.
import { describe, it, expect } from 'vitest'
import { overdueChecklist } from '@/domain/tasks'

const states = [{ id: 1, order: 0 }, { id: 2, order: 1 }, { id: 3, order: 2 }]
const today = '2026-12-24'
const task = (checklist, extra = {}) => ({ id: 17, task_state: { id: 1 }, checklist, ...extra })

describe('overdue checklist items', () => {
  it('counts items not done and due before today', () => {
    expect(overdueChecklist(task([{ name: 'hjkjkk', due_date: '2026-12-03', done: false }]), states, today)).toBe(1)
    expect(overdueChecklist(task([
      { due_date: '2026-12-03', done: false },
      { due_date: '2026-12-03', done: true },
      { due_date: '2026-12-24', done: false },
      { due_date: null, done: false },
      { due_date: '2026-11-01', done: false }
    ]), states, today)).toBe(2)
  })
  it('a done task or one without checklist has none', () => {
    expect(overdueChecklist(task([{ due_date: '2026-12-03', done: false }], { task_state: { id: 3 } }), states, today)).toBe(0)
    expect(overdueChecklist(task(undefined), states, today)).toBe(0)
  })
})
