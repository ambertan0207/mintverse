import { calculateBudgetUsage, isBudgetExpense } from './storage'
import type { BudgetSettings, SavingsGoal, Transaction } from './types'

export type BuyingDecision = 'BUY' | 'WAIT' | "DON'T BUY"
export type BuyingInput = { name: string; price: number; category: string; priority: 'WANT' | 'NEED'; urgent: boolean; note: string; necessaryMonthlyExpense: number | null }
export type BuyingEvaluation = BuyingInput & { id: string; decision: BuyingDecision; evaluatedAt: string; purchased: boolean; availableFunds: number | null; projectedFunds: number | null; remainingBudget: number | null; projectedBudget: number | null; savingsImpact: string; budgetImpact: string; reasons: string[]; suggestion: string; mood: 'happy' | 'thinking' | 'worried' | 'shocked'; personalityId?: string; personalityMessage?: string; personalityMood?: 'happy' | 'excited' | 'proud' | 'thinking' | 'worried' | 'shocked' | 'angry' }

export function evaluatePurchase(input: BuyingInput, items: Transaction[], budget: BudgetSettings, goals: SavingsGoal[]): BuyingEvaluation {
  const income = items.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0)
  const expenses = items.filter(isBudgetExpense).reduce((sum, item) => sum + item.amount, 0)
  const availableFunds = income > 0 ? income - expenses : null
  const usage = calculateBudgetUsage(items, budget)
  const goalsRemaining = goals.reduce((sum, goal) => sum + Math.max(0, goal.targetAmount - goal.savedAmount), 0)
  const projectedFunds = availableFunds === null ? null : availableFunds - input.price
  const projectedBudget = budget.monthlyTotal > 0 ? usage.remaining - input.price : null
  const reasons: string[] = []
  let decision: BuyingDecision = 'BUY'
  let mood: BuyingEvaluation['mood'] = 'happy'

  if (availableFunds === null || input.necessaryMonthlyExpense === null) {
    decision = 'WAIT'; mood = 'thinking'
    reasons.push(availableFunds === null ? '目前沒有足夠的收入紀錄，無法估算可用資金。' : '還缺少每月必要生活支出，先補上才不會高估可買金額。')
  } else if (projectedFunds !== null && projectedFunds < input.necessaryMonthlyExpense) {
    decision = "DON'T BUY"; mood = 'shocked'
    reasons.push(`購買後約剩 ${formatMoney(projectedFunds)}，低於每月必要支出 ${formatMoney(input.necessaryMonthlyExpense)}。`)
  }

  if (decision !== "DON'T BUY" && budget.monthlyTotal <= 0) {
    decision = 'WAIT'; mood = 'thinking'; reasons.push('目前尚未設定本月總預算，先設定預算再決定會更安心。')
  } else if (decision !== "DON'T BUY" && projectedBudget !== null && projectedBudget < 0) {
    decision = input.priority === 'NEED' && input.urgent ? 'WAIT' : "DON'T BUY"; mood = decision === 'WAIT' ? 'worried' : 'shocked'
    reasons.push(`購買後本月預算會超支 ${formatMoney(Math.abs(projectedBudget))}。`)
  } else if (decision === 'BUY' && projectedBudget !== null && projectedBudget < budget.monthlyTotal * .2) {
    decision = 'WAIT'; mood = 'worried'; reasons.push('購買後本月預算緩衝偏低，延後幾天會比較舒服。')
  }

  if (decision !== "DON'T BUY" && goalsRemaining > 0 && input.price >= goalsRemaining * .25) {
    decision = input.priority === 'NEED' && input.urgent ? 'WAIT' : decision === 'BUY' ? 'WAIT' : decision
    mood = decision === 'WAIT' ? 'worried' : mood
    reasons.push(`這筆金額約佔目前儲蓄目標尚需金額的 ${Math.round(input.price / goalsRemaining * 100)}%，可能放慢既定目標。`)
  }

  if (decision === 'BUY') reasons.push(input.priority === 'NEED' ? '必要需求且目前資金與預算仍有緩衝。' : '目前資金可以承受，且沒有看到明顯的預算或儲蓄風險。')
  const savingsImpact = goalsRemaining > 0 ? `可能延後儲蓄目標進度，尚需儲蓄總額約 ${formatMoney(goalsRemaining)}。` : '目前沒有儲蓄目標資料，無法估算目標影響。'
  const budgetImpact = projectedBudget === null ? '尚未設定本月預算，無法計算精確影響。' : `本月預算將由 ${formatMoney(usage.remaining)} 變成 ${formatMoney(projectedBudget)}。`
  const suggestion = decision === 'BUY' ? '可以買，但記得把這筆實際支出記下來。' : decision === 'WAIT' ? `建議先等 7 天，或再存 ${formatMoney(Math.max(0, input.price - Math.max(0, (availableFunds ?? 0) - (input.necessaryMonthlyExpense ?? 0))))}。` : '先不要結帳，把必要支出與重要儲蓄目標放在前面。'
  return { ...input, id: crypto.randomUUID(), decision, evaluatedAt: new Date().toISOString(), purchased: false, availableFunds, projectedFunds, remainingBudget: budget.monthlyTotal > 0 ? usage.remaining : null, projectedBudget, savingsImpact, budgetImpact, reasons, suggestion, mood }
}

export const formatMoney = (amount: number) => `NT$ ${Math.round(amount).toLocaleString('en-US')}`
