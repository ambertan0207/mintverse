export const TAIPEI_TIME_ZONE = 'Asia/Taipei'

function part(date: Date, type: Intl.DateTimeFormatPartTypes) {
  return new Intl.DateTimeFormat('en-US', { timeZone: TAIPEI_TIME_ZONE, [type]: '2-digit' }).formatToParts(date).find((item) => item.type === type)?.value || '00'
}

export function taipeiDateKey(date = new Date()) { return `${new Intl.DateTimeFormat('en-US', { timeZone: TAIPEI_TIME_ZONE, year: 'numeric' }).format(date)}-${part(date, 'month')}-${part(date, 'day')}` }
export function taipeiDateTimeLabel(date = new Date()) { return new Intl.DateTimeFormat('zh-TW', { timeZone: TAIPEI_TIME_ZONE, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(date) }
export function taipeiDateTimeInput(date = new Date()) { return taipeiDateKey(date) }
export function taipeiDateKeyToUtc(value: string) { return new Date(`${value}T00:00:00Z`) }
export function shiftDateKey(value: string, days: number) { const date = taipeiDateKeyToUtc(value); date.setUTCDate(date.getUTCDate() + days); return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}` }
export function nextTaipeiMidnight(date = new Date()) { const next = shiftDateKey(taipeiDateKey(date), 1).split('-').map(Number); return new Date(Date.UTC(next[0], next[1] - 1, next[2]) - 8 * 60 * 60 * 1000) }
