import { calculateBudgetUsage } from '../storage'
import { isExpense } from '../analytics'
import { pickMessage } from './MintyMessages'
import type { MintyData, MintyEvent } from './types'
import type { MintySettings } from './MintySettings'

const STATE_KEY = 'mintverse.minty.behavior'
type BehaviorState = { lastAutonomousAt: number; lastGreetingAt: number; recentMessages: string[] }
const defaultState: BehaviorState = { lastAutonomousAt: 0, lastGreetingAt: 0, recentMessages: [] }

export function loadBehaviorState(): BehaviorState {
  try { return { ...defaultState, ...(JSON.parse(localStorage.getItem(STATE_KEY) || '{}') as Partial<BehaviorState>) } } catch { return { ...defaultState } }
}

function saveBehaviorState(state: BehaviorState) { localStorage.setItem(STATE_KEY, JSON.stringify(state)) }

export function autonomousDelay(settings: MintySettings) {
  if (settings.testMode) return 20000 + Math.floor(Math.random() * 10001)
  const minimum = settings.frequency === 'low' ? 300000 : 180000
  const maximum = settings.frequency === 'low' ? 420000 : 300000
  return minimum + Math.floor(Math.random() * (maximum - minimum + 1))
}

export function canAutonomousSpeak(settings: MintySettings, isBusy: boolean, isOpen: boolean) {
  if (!settings.enabled || !settings.autonomous || isBusy || isOpen) return false
  const state = loadBehaviorState()
  const minimum = settings.testMode ? 20000 : settings.frequency === 'low' ? 300000 : 180000
  return Date.now() - state.lastAutonomousAt >= minimum
}

export function markAutonomousMessage(message: string) {
  const state = loadBehaviorState()
  saveBehaviorState({ lastAutonomousAt: Date.now(), lastGreetingAt: state.lastGreetingAt, recentMessages: [message, ...state.recentMessages].slice(0, 5) })
}

export function greetingMessage(force = false) {
  const state = loadBehaviorState()
  if (!force && Date.now() - state.lastGreetingAt < 86400000) return null
  saveBehaviorState({ ...state, lastGreetingAt: Date.now() })
  return pickMessage('casual', 0)
}

export function pickAutonomousMessage(data: MintyData) {
  const budget = calculateBudgetUsage(data.items, data.budget)
  const state = loadBehaviorState()
  const candidates = budget.usage > 1 ? 'budgetCritical' : budget.usage >= .8 ? 'budgetWarning' : data.items.some(isExpense) ? 'casual' : 'encouragement'
  const messages = pickMessageList(candidates).filter((message) => !state.recentMessages.includes(message))
  const message = (messages.length ? messages : pickMessageList(candidates))[Math.floor(Math.random() * (messages.length || pickMessageList(candidates).length))]
  markAutonomousMessage(message)
  return message
}

function pickMessageList(kind: string) {
  return kind === 'casual' ? ['今天花園看起來很平靜呢～', '欸，今天有沒有乖乖記帳？', '我在這裡偷偷幫你看著錢包 😎', '錢包君今天還好嗎？', '購物車又在誘惑你了齁？'] : kind === 'encouragement' ? ['慢慢來，每一筆記錄都是進步。', '今天也有好好照顧自己的財務喔！', '財務花園需要一點時間，但你已經在照顧它了。', '有記錄就有方向，這波做得不錯。'] : pickMessage(kind) ? [pickMessage(kind, 0), pickMessage(kind, 1), pickMessage(kind, 2)] : ['我在這裡陪你一起整理。']
}

export function evaluateTransactionEvent(data: MintyData): MintyEvent | null {
  const latest = [...data.items].sort((a, b) => `${b.date}-${b.id}`.localeCompare(`${a.date}-${a.id}`))[0]
  if (!latest || latest.type === 'transfer') return null
  if (latest.type === 'income') return { key: `transaction:income:${latest.id}`, mood: 'happy', kind: 'income', priority: 'normal', values: { amount: latest.amount } }
  if (latest.amount >= 3000) return { key: `transaction:large:${latest.id}`, mood: 'shocked', kind: 'largeExpense', priority: 'normal', values: { amount: latest.amount } }
  return { key: `transaction:expense:${latest.id}`, mood: 'thinking', kind: 'expense', priority: 'normal', values: { amount: latest.amount } }
}
