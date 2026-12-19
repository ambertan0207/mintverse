export const QUEST_STATE_KEY = 'mintverse.quest.state'
export const QUEST_ACTIVITY_KEY = 'mintverse.quest.activity'
import { taipeiDateKey } from './dateUtils'

export type QuestClaim = { taskId: string; reward: number; claimedAt: string }
export type QuestState = { xp: number; claimed: string[]; claims: Record<string, QuestClaim>; unlocked: string[]; bestStreak: number }
export type QuestActivity = Record<string, string[]>

const initialState: QuestState = { xp: 0, claimed: [], claims: {}, unlocked: [], bestStreak: 0 }

export function loadQuestState(): QuestState {
  try {
    const value = JSON.parse(localStorage.getItem(QUEST_STATE_KEY) || '{}') as Partial<QuestState>
    const claimed = Array.isArray(value.claimed) ? value.claimed.map((key) => key.replace(/^daily:([^:]+):(.+)$/, '$2_$1').replace(/^weekly:([^:]+):(.+)$/, '$2_$1')) : []
    const claims = value.claims && typeof value.claims === 'object' ? value.claims : {}
    return { ...initialState, ...value, claimed, claims, unlocked: Array.isArray(value.unlocked) ? value.unlocked : [] }
  } catch { return { ...initialState } }
}

export function saveQuestState(state: QuestState) { localStorage.setItem(QUEST_STATE_KEY, JSON.stringify(state)); window.dispatchEvent(new Event('mintverse:quest-updated')); return state }

export function loadQuestActivity(): QuestActivity {
  try {
    const value = JSON.parse(localStorage.getItem(QUEST_ACTIVITY_KEY) || '{}') as QuestActivity
    return value && typeof value === 'object' ? value : {}
  } catch { return {} }
}

export function markQuestActivity(kind: string, date?: string) {
  const effectiveDate = date || taipeiDateKey()
  const activity = loadQuestActivity()
  const dates = Array.isArray(activity[kind]) ? activity[kind] : []
  if (!dates.includes(effectiveDate)) activity[kind] = [effectiveDate, ...dates].slice(0, 400)
  localStorage.setItem(QUEST_ACTIVITY_KEY, JSON.stringify(activity))
  window.dispatchEvent(new Event('mintverse:quest-updated'))
}

export function claimQuestReward(claimKey: string, reward: number, taskId = claimKey) {
  const state = loadQuestState()
  if (state.claimed.includes(claimKey)) return { state, added: 0 }
  const claimedAt = new Date().toISOString()
  const next = { ...state, xp: state.xp + reward, claimed: [...state.claimed, claimKey], claims: { ...state.claims, [claimKey]: { taskId, reward, claimedAt } } }
  saveQuestState(next)
  return { state: next, added: reward }
}
