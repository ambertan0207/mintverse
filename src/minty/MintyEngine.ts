import { calculateBudgetUsage } from '../storage'
import { isExpense } from '../analytics'
import type { MintyData, MintyEvent } from './types'

export const MINTY_EVENT_KEY = 'mintverse.minty.last-event'

export function evaluateMinty(data: MintyData): MintyEvent | null {
  const budget = calculateBudgetUsage(data.items, data.budget)
  const month = new Date().toISOString().slice(0, 7)
  if (budget.usage > 1) return { key: `budget:critical:${month}`, mood: 'shocked', kind: 'budgetCritical', priority: 'important', values: { usage: budget.usage * 100 } }
  if (budget.usage >= .8) return { key: `budget:warning:${month}`, mood: 'worried', kind: 'budgetWarning', priority: 'important', values: { usage: budget.usage * 100 } }
  const previous = localStorage.getItem(MINTY_EVENT_KEY) || ''
  if (previous.startsWith(`budget:critical:${month}`) || previous.startsWith(`budget:warning:${month}`)) return { key: `budget:healthy:${month}`, mood: 'happy', kind: 'budgetHealthy', priority: 'normal', values: { usage: budget.usage * 100 } }
  const latestGoalEntry = data.goals.flatMap((goal) => goal.entries.map((entry) => ({ goal, entry }))).sort((a, b) => `${b.entry.date}-${b.entry.id}`.localeCompare(`${a.entry.date}-${a.entry.id}`))[0]
  const latest = [...data.items].sort((a, b) => `${b.date}-${b.id}`.localeCompare(`${a.date}-${a.id}`))[0]
  if (latestGoalEntry && (!latest || latestGoalEntry.entry.date > latest.date)) {
    const { goal, entry } = latestGoalEntry
    const reached = [...goal.milestones].sort((a, b) => b - a)[0]
    if (reached) return { key: `saving:milestone:${goal.id}:${reached}`, mood: reached >= 100 ? 'celebration' : reached >= 50 ? 'excited' : 'proud', kind: 'milestone', priority: reached >= 100 ? 'important' : 'normal', values: { amount: entry.amount, milestone: reached } }
    return { key: `saving:${goal.id}:${entry.id}`, mood: 'happy', kind: 'saving', priority: 'normal', values: { amount: entry.amount } }
  }
  if (latest && latest.type !== 'transfer') {
    if (latest.type === 'income') return { key: `transaction:income:${latest.id}`, mood: 'happy', kind: 'income', priority: 'normal', values: { amount: latest.amount } }
    if (latest.amount >= 3000) return { key: `transaction:large:${latest.id}`, mood: 'shocked', kind: 'largeExpense', priority: 'normal', values: { amount: latest.amount } }
    return { key: `transaction:expense:${latest.id}`, mood: 'thinking', kind: 'expense', priority: 'normal', values: { amount: latest.amount } }
  }
  const recentExpenses = data.items.filter(isExpense).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4)
  if (recentExpenses.length >= 3 && new Set(recentExpenses.map((item) => item.date)).size >= 3 && recentExpenses.reduce((sum, item) => sum + item.amount, 0) > 3000) return { key: `risk:${recentExpenses.map((item) => item.id).join('-')}`, mood: 'thinking', kind: 'risk', priority: 'normal' }
  return null
}

export function shouldNotify(event: MintyEvent) { return localStorage.getItem(MINTY_EVENT_KEY) !== event.key }
export function markNotified(event: MintyEvent) { localStorage.setItem(MINTY_EVENT_KEY, event.key) }
