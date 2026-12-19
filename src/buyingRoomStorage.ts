import type { BuyingEvaluation } from './BuyingRoomEngine'

const KEY = 'mintverse.buyingRoom.evaluations'
export function loadBuyingEvaluations(): BuyingEvaluation[] {
  try { const value = JSON.parse(localStorage.getItem(KEY) || '[]') as unknown; return Array.isArray(value) ? value.filter((item): item is BuyingEvaluation => Boolean(item && typeof item === 'object' && typeof (item as BuyingEvaluation).id === 'string')) : [] } catch { return [] }
}
export function saveBuyingEvaluation(evaluation: BuyingEvaluation) { const updated = [evaluation, ...loadBuyingEvaluations().filter((item) => item.id !== evaluation.id)].slice(0, 30); localStorage.setItem(KEY, JSON.stringify(updated)); return updated }
export function markBuyingEvaluationPurchased(id: string) { const updated = loadBuyingEvaluations().map((item) => item.id === id ? { ...item, purchased: true } : item); localStorage.setItem(KEY, JSON.stringify(updated)); return updated }
