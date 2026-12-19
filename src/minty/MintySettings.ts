const KEY = 'mintverse.minty.settings'
export type MintySettings = { enabled: boolean; autonomous: boolean; animations: boolean; frequency: 'normal' | 'low'; sound: boolean; testMode: boolean }
export const defaultMintySettings: MintySettings = { enabled: true, autonomous: true, animations: true, frequency: 'normal', sound: false, testMode: false }
export function loadMintySettings(): MintySettings { try { return { ...defaultMintySettings, ...(JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<MintySettings>) } } catch { return { ...defaultMintySettings } } }
export function saveMintySettings(settings: MintySettings) { localStorage.setItem(KEY, JSON.stringify(settings)); window.dispatchEvent(new Event('mintverse:minty-settings-updated')); return settings }
