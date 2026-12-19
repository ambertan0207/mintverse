import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { evaluateMinty, markNotified, shouldNotify } from './MintyEngine'
import { autonomousDelay, canAutonomousSpeak, greetingMessage, pickAutonomousMessage } from './MintyBehavior'
import { interactionMessage, pickMessage } from './MintyMessages'
import { loadMintySettings, saveMintySettings, type MintySettings } from './MintySettings'
import MintyCharacter from './MintyCharacter'
import MintySpeechBubble from './MintySpeechBubble'
import type { MintyData, MintyEvent, MintyMood } from './types'

type Props = MintyData
type Speech = { message: string; mood: MintyMood; important?: boolean }
const money = (amount: number) => `NT$${Math.round(amount).toLocaleString('en-US')}`

function isUserBusy() {
  return Boolean(document.querySelector('.modal-backdrop')) || document.activeElement?.matches('input, textarea, select') === true
}

function eventSpeech(event: MintyEvent) {
  const base = pickMessage(event.kind)
  const amount = typeof event.values?.amount === 'number' ? `（${money(event.values.amount)}）` : ''
  const milestone = typeof event.values?.milestone === 'number' ? ` 已達成 ${event.values.milestone}%！` : ''
  return `${base}${amount}${milestone}`
}

export default function MintyFloatingWidget(data: Props) {
  const [open, setOpen] = useState(false)
  const [speech, setSpeech] = useState<Speech | null>(null)
  const [mood, setMood] = useState<MintyMood>('neutral')
  const [settings, setSettings] = useState<MintySettings>(loadMintySettings)
  const [message, setMessage] = useState(pickMessage('welcome'))
  const [showSettings, setShowSettings] = useState(false)

  useEffect(() => {
    if (!settings.enabled || !settings.autonomous || open || isUserBusy()) return
    const greeting = greetingMessage(settings.testMode)
    if (!greeting) return
    const greetingDelay = settings.testMode ? 5000 + Math.floor(Math.random() * 5001) : 700
    const showTimer = window.setTimeout(() => { if (!open && !isUserBusy()) { setMood('happy'); setSpeech({ message: greeting, mood: 'happy' }) } }, greetingDelay)
    const hideTimer = window.setTimeout(() => setSpeech(null), 6200)
    return () => { window.clearTimeout(showTimer); window.clearTimeout(hideTimer) }
  }, [settings.testMode, settings.enabled, settings.autonomous, open])

  useEffect(() => {
    if (!settings.enabled || !settings.autonomous || open || isUserBusy()) return
    let timer = 0
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (canAutonomousSpeak(settings, isUserBusy(), open)) {
          const next = pickAutonomousMessage(data)
          setMood('caring')
          setSpeech({ message: next, mood: 'caring' })
          window.setTimeout(() => setSpeech(null), 6200)
        }
        schedule()
      }, autonomousDelay(settings))
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [settings, open, data.items, data.budget, data.goals])

  useEffect(() => {
    if (!settings.enabled || open) return
    const event = evaluateMinty(data)
    if (!event || !shouldNotify(event) || isUserBusy()) return
    markNotified(event)
    setMood(event.mood)
    setSpeech({ message: eventSpeech(event), mood: event.mood, important: event.priority === 'important' })
    const timer = window.setTimeout(() => setSpeech(null), event.priority === 'important' ? 6500 : 5000)
    return () => window.clearTimeout(timer)
  }, [data.items, data.budget, data.goals, settings.enabled, open])

  useEffect(() => {
    const handleQuestEvent = (rawEvent: Event) => {
      if (!settings.enabled) return
      const detail = (rawEvent as CustomEvent<{ mood?: MintyMood; message?: string }>).detail
      const nextMood = detail?.mood || 'happy'
      setOpen(false)
      setMood(nextMood)
      setSpeech({ message: detail?.message || '任務完成！這次有做到欸，繼續保持。', mood: nextMood, important: nextMood === 'celebration' })
      window.setTimeout(() => setSpeech(null), nextMood === 'celebration' ? 6500 : 5000)
    }
    window.addEventListener('mintverse:quest-event', handleQuestEvent)
    return () => window.removeEventListener('mintverse:quest-event', handleQuestEvent)
  }, [settings.enabled])

  const interact = (option: string) => { setOpen(true); setSpeech(null); setMood(option === '花太多' ? 'caring' : option === '存更多' ? 'excited' : option === '想買東西' ? 'thinking' : 'happy'); setMessage(interactionMessage(option)) }
  const updateSettings = (next: MintySettings) => { setSettings(saveMintySettings(next)); if (!next.autonomous) setSpeech(null); setShowSettings(false) }
  const toggleOpen = () => { setOpen((value) => !value); setSpeech(null); setMessage(pickMessage('welcome')); setMood('neutral') }

  return <div className="minty-floating">
    {speech && !open && <MintySpeechBubble message={speech.message} mood={speech.mood} small important={speech.important} animations={settings.animations} testMode={settings.testMode} onClose={() => setSpeech(null)} />}
    <MintyCharacter mood={mood} animations={settings.animations} testMode={settings.testMode} onClick={toggleOpen} />
    {open && <div className="minty-dialog">
      <div className="minty-dialog-head"><strong>MINTY</strong><button onClick={() => setOpen(false)} aria-label="收合"><X size={15} /></button></div>
      <div className="minty-speech"><MintyCharacter mood={mood} small animations={settings.animations} testMode={settings.testMode} /><p>{message}</p></div>
      <div className="minty-options"><button onClick={() => interact('花太多')}>我最近花太多錢了</button><button onClick={() => interact('存更多')}>我想存更多錢</button><button onClick={() => interact('想買東西')}>我想買一樣東西</button><button onClick={() => interact('今天表現')}>我今天表現如何？</button></div>
      <div className="minty-dialog-footer"><button onClick={() => setShowSettings(!showSettings)}>提醒設定</button>{showSettings && <div className="minty-settings">
        <label><input type="checkbox" checked={settings.autonomous} onChange={(e) => updateSettings({ ...settings, autonomous: e.target.checked })} /> 自主對話</label>
        <label><input type="checkbox" checked={settings.animations} onChange={(e) => updateSettings({ ...settings, animations: e.target.checked })} /> 動畫效果</label>
        <label>對話頻率<select value={settings.frequency} onChange={(e) => updateSettings({ ...settings, frequency: e.target.value as MintySettings['frequency'] })}><option value="normal">正常</option><option value="low">低</option></select></label>
        <label><input type="checkbox" checked={settings.sound} onChange={(e) => updateSettings({ ...settings, sound: e.target.checked })} /> MINTY 音效（預留）</label>
        <label><input type="checkbox" checked={settings.testMode} onChange={(e) => updateSettings({ ...settings, testMode: e.target.checked })} /> 開發測試模式（5–10 秒）</label>
      </div>}</div>
    </div>}
  </div>
}
