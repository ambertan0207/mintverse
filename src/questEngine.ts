import type { BudgetSettings, SavingsGoal, Transaction } from './types'
import { isBudgetExpense } from './storage'
import { loadBuyingEvaluations } from './buyingRoomStorage'
import { loadQuestActivity, loadQuestState, saveQuestState, type QuestState } from './questStorage'
import { taipeiDateKey, shiftDateKey, taipeiDateKeyToUtc, nextTaipeiMidnight } from './dateUtils'

export type QuestTask = { id: string; title: string; description: string; period: 'daily' | 'weekly' | 'special'; progress: number; target: number; reward: number; claimKey: string; completed: boolean; guide?: string; claimedAt?: string; nextRefreshAt?: string }
export type Achievement = { id: string; name: string; description: string; condition: string; unlocked: boolean }
export type QuestSnapshot = { state: QuestState; tasks: QuestTask[]; achievements: Achievement[]; streak: number; bestStreak: number; level: number; levelXp: number; nextLevelXp: number; recentAchievement?: Achievement }

export const localDateKey = taipeiDateKey
const parseDate = taipeiDateKeyToUtc
const startOfWeekKey = (date = new Date()) => { const value = taipeiDateKey(date); const parsed = parseDate(value); const day = parsed.getUTCDay(); parsed.setUTCDate(parsed.getUTCDate() - (day === 0 ? 6 : day - 1)); return localDateKey(parsed) }
export const weekKey = (date = new Date()) => startOfWeekKey(date)
const weekDates = (date = new Date()) => Array.from({ length: 7 }, (_, index) => shiftDateKey(startOfWeekKey(date), index))
const uniqueTransactionDates = (items: Transaction[]) => [...new Set(items.filter((item) => ['income', 'expense', 'transfer'].includes(item.type)).map((item) => item.date))].sort()

export function streakStats(items: Transaction[], today = new Date()) {
  const dates = new Set(uniqueTransactionDates(items)); let latestKey = dates.has(localDateKey(today)) ? localDateKey(today) : shiftDateKey(localDateKey(today), -1)
  let streak = 0
  while (dates.has(latestKey)) { streak += 1; latestKey = shiftDateKey(latestKey, -1) }
  let best = 0; let run = 0; let previous: Date | null = null
  for (const value of uniqueTransactionDates(items)) { const current = parseDate(value); if (previous && (current.getTime() - previous.getTime()) / 86400000 === 1) run += 1; else run = 1; best = Math.max(best, run); previous = current }
  return { streak, best }
}

const xpBeforeLevel = (level: number) => (level - 1) * level * 50
export function levelInfo(xp: number) { let level = 1; while (xp >= xpBeforeLevel(level + 1)) level += 1; const start = xpBeforeLevel(level); return { level, levelXp: xp - start, nextLevelXp: level * 100 } }

function hasDate(values: string[], date: string) { return values.includes(date) }
function weeklyLoggedDays(items: Transaction[]) { const dates = new Set(weekDates()); return uniqueTransactionDates(items).filter((date) => dates.has(date)).length }
function weeklyFoodProgress(items: Transaction[], budget: BudgetSettings) { const target = budget.categories.find((item) => item.category === '餐飲')?.amount ?? 0; const spent = items.filter((item) => isBudgetExpense(item) && item.category === '餐飲' && weekDates().includes(item.date)).reduce((sum, item) => sum + item.amount, 0); return target > 0 ? { progress: spent <= target ? 1 : Math.max(0, target / spent), guide: spent <= target ? undefined : `本週餐飲已 ${Math.round(spent / target * 100)}%，需要降低支出` } : { progress: 0, guide: '請先在預算管理設定餐飲類別預算' } }
function noNonEssentialDay(items: Transaction[]) { const days = weekDates().filter((date) => items.some((item) => item.date === date)); return days.some((date) => !items.some((item) => item.date === date && isBudgetExpense(item))) }

export function syncQuestState(items: Transaction[], budget: BudgetSettings, goals: SavingsGoal[], today = new Date()) {
  const state = loadQuestState(); const streak = streakStats(items, today); const evaluations = loadBuyingEvaluations(); const unlocked = new Set(state.unlocked)
  const facts: Record<string, boolean> = { firstStep: items.length > 0, budgetMaster: budget.monthlyTotal > 0, littleSaver: goals.some((goal) => goal.entries.length > 0), sevenDays: streak.best >= 7, thirtyDays: uniqueTransactionDates(items).length >= 30, goalAchiever: goals.some((goal) => goal.targetAmount > 0 && goal.savedAmount >= goal.targetAmount), smartShopper: evaluations.length >= 10 }
  Object.entries(facts).forEach(([id, value]) => { if (value) unlocked.add(id) })
  const next = { ...state, unlocked: [...unlocked], bestStreak: Math.max(state.bestStreak, streak.best) }
  const newlyUnlocked = [...unlocked].filter((id) => !state.unlocked.includes(id))
  if (JSON.stringify(next) !== JSON.stringify(state)) saveQuestState(next)
  if (newlyUnlocked.length) window.dispatchEvent(new CustomEvent('mintverse:quest-event', { detail: { mood: 'proud', message: `成就解鎖：${newlyUnlocked.join('、')}！這次真的有做到，繼續保持。` } }))
  return next
}

export function getQuestSnapshot(items: Transaction[], budget: BudgetSettings, goals: SavingsGoal[], today = new Date()): QuestSnapshot {
  const state = syncQuestState(items, budget, goals, today); const date = localDateKey(today); const activity = loadQuestActivity(); const evaluations = loadBuyingEvaluations(); const week = weekKey(today); const dates = uniqueTransactionDates(items); const weeklyFood = weeklyFoodProgress(items, budget); const daily = (id: string, title: string, description: string, progress: number, reward = 10, guide?: string): QuestTask => { const claimKey = `${id}_${date}`; return { id, title, description, period: 'daily', progress: Math.min(1, progress), target: 1, reward, claimKey, completed: progress >= 1, guide, claimedAt: state.claims[claimKey]?.claimedAt, nextRefreshAt: nextTaipeiMidnight(today).toISOString() } }
  const weekly = (id: string, title: string, description: string, progress: number, reward = 30, guide?: string): QuestTask => { const claimKey = `${id}_${week}`; return { id, title, description, period: 'weekly', progress: Math.min(1, progress), target: 1, reward, claimKey, completed: progress >= 1, guide, claimedAt: state.claims[claimKey]?.claimedAt, nextRefreshAt: shiftDateKey(week, 7) + 'T00:00:00+08:00' } }
  const tasks: QuestTask[] = [
    daily('daily_first_transaction', '今天的第一筆交易', '記錄一筆今天的收入、支出或轉帳。', items.some((item) => item.date === date) ? 1 : 0),
    daily('daily_financial_analysis', '查看今天的財務分析', '打開財務分析中心，看看今天的錢流去哪裡。', hasDate(activity.analysisViewed || [], date) ? 1 : 0, 10, '前往「財務分析」查看今日數據'),
    daily('daily_budget_check', '檢查目前預算使用狀況', '確認本月預算使用率，別讓數字偷偷長大。', hasDate(activity.budgetViewed || [], date) ? 1 : 0, 10, budget.monthlyTotal > 0 ? '前往「預算管理」檢查使用率' : '請先設定本月總預算'),
    weekly('weekly-streak', '連續 3 天記錄財務', '本週累積至少 3 個不同日期的有效紀錄。', weeklyLoggedDays(items) / 3),
    weekly('weekly-saving', '完成一次儲蓄紀錄', '本週至少新增一筆儲蓄紀錄。', goals.some((goal) => goal.entries.some((entry) => weekDates().includes(entry.date))) ? 1 : 0, 30, '前往「儲蓄目標」新增儲蓄'),
    weekly('weekly-food', '本週餐飲支出不超過目標', '依照你設定的餐飲預算，守住本週餐費。', weeklyFood.progress, 30, weeklyFood.guide),
    weekly('weekly-no-want', '本週至少一天沒有非必要消費', '讓錢包休息一天，觀察消費習慣。', noNonEssentialDay(items) ? 1 : 0, 30, '本週先安排一天不新增一般消費'),
    { id: 'special-goal', title: '建立第一個儲蓄目標', description: '為一個重要目標建立可追蹤的計畫。', progress: goals.length ? 1 : 0, target: 1, reward: 50, claimKey: 'special:special-goal', completed: goals.length > 0, guide: '前往「儲蓄目標」建立第一個目標', period: 'special' },
    { id: 'special-budget', title: '第一次完成預算設定', description: '設定本月總預算，讓消費有安全邊界。', progress: budget.monthlyTotal > 0 ? 1 : 0, target: 1, reward: 50, claimKey: 'special:special-budget', completed: budget.monthlyTotal > 0, guide: '前往「預算管理」設定本月總預算', period: 'special' },
    { id: 'special-shopping', title: '第一次完成購物評估', description: '買之前先讓數字和 MINTY 一起想一想。', progress: evaluations.length ? 1 : 0, target: 1, reward: 50, claimKey: 'special:special-shopping', completed: evaluations.length > 0, guide: '前往「購物評估室」完成一次評估', period: 'special' },
    { id: 'special-seven', title: '累積記帳 7 天', description: '累積 7 個不同日期的有效交易紀錄。', progress: Math.min(1, dates.length / 7), target: 1, reward: 50, claimKey: 'special:special-seven', completed: dates.length >= 7, guide: '在不同日期持續記錄交易', period: 'special' },
    { id: 'special-thirty', title: '累積記帳 30 天', description: '累積 30 個不同日期的有效交易紀錄。', progress: Math.min(1, dates.length / 30), target: 1, reward: 50, claimKey: 'special:special-thirty', completed: dates.length >= 30, guide: '繼續累積不同日期的交易紀錄', period: 'special' },
  ]
  const achievements: Achievement[] = [
    { id: 'firstStep', name: 'First Step', description: '完成第一筆交易', condition: '建立至少一筆有效交易', unlocked: state.unlocked.includes('firstStep') },
    { id: 'budgetMaster', name: 'Budget Master', description: '第一次完成預算設定', condition: '設定本月總預算', unlocked: state.unlocked.includes('budgetMaster') },
    { id: 'littleSaver', name: 'Little Saver', description: '第一次新增儲蓄紀錄', condition: '新增一筆儲蓄紀錄', unlocked: state.unlocked.includes('littleSaver') },
    { id: 'sevenDays', name: 'Seven Days', description: '連續記帳 7 天', condition: '最高連續紀錄達 7 天', unlocked: state.unlocked.includes('sevenDays') },
    { id: 'thirtyDays', name: 'Thirty Days', description: '連續記帳 30 天', condition: '累積 30 個不同記帳日', unlocked: state.unlocked.includes('thirtyDays') },
    { id: 'goalAchiever', name: 'Goal Achiever', description: '完成第一個儲蓄目標', condition: '任一儲蓄目標達成 100%', unlocked: state.unlocked.includes('goalAchiever') },
    { id: 'smartShopper', name: 'Smart Shopper', description: '完成 10 次購物評估', condition: '購物評估紀錄達 10 次', unlocked: state.unlocked.includes('smartShopper') },
  ]
  const streak = streakStats(items, today); const info = levelInfo(state.xp); return { state, tasks, achievements, streak: streak.streak, bestStreak: Math.max(state.bestStreak, streak.best), ...info }
}
