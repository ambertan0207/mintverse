import type { BudgetSettings, SavingsGoal, Transaction } from '../types'
export type MintyMood = 'neutral' | 'happy' | 'excited' | 'proud' | 'worried' | 'shocked' | 'angry' | 'thinking' | 'caring' | 'sad' | 'celebration' | 'wave'
export type MintyEvent = { key: string; mood: MintyMood; kind: string; priority: 'normal' | 'important'; values?: Record<string, number | string> }
export type MintyData = { items: Transaction[]; budget: BudgetSettings; goals: SavingsGoal[] }
