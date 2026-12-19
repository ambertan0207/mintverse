import { useMemo, useState } from 'react'
import { Check, CircleAlert, Clock3, ShoppingBag } from 'lucide-react'
import { evaluatePurchase, formatMoney, type BuyingDecision, type BuyingEvaluation, type BuyingInput } from './src/BuyingRoomEngine'
import { loadBuyingEvaluations, markBuyingEvaluationPurchased, saveBuyingEvaluation } from './src/buyingRoomStorage'
import { calculateBudgetUsage, isBudgetExpense } from './src/storage'
import { categories, type BudgetSettings, type SavingsGoal, type Transaction, type TransactionInput } from './src/types'
import { generateBuyingPersonality } from './src/minty/MintyPersonality'

type Props = { items: Transaction[]; budget: BudgetSettings; goals: SavingsGoal[]; onPurchase: (input: TransactionInput) => void }
const emptyInput: BuyingInput = { name: '', price: 0, category: '購物', priority: 'WANT', urgent: false, note: '', necessaryMonthlyExpense: null }
const decisionCopy: Record<BuyingDecision, { title: string; className: string; message: string }> = { BUY: { title: 'BUY', className: 'buy', message: '可以買！這次錢包君應該還承受得住。' }, WAIT: { title: 'WAIT', className: 'wait', message: '欸，先等等啦！再存一點，買下去會比較安心。' }, "DON'T BUY": { title: "DON'T BUY", className: 'dont-buy', message: '我知道你很想要，但現在買下去可能會影響更重要的事情。' } }
const moodLabels: Record<string, string> = { happy: '開心', excited: '興奮', proud: '得意', thinking: '思考中', worried: '擔心', shocked: '震驚', angry: '嚴肅提醒' }

export default function BuyingRoom({ items, budget, goals, onPurchase }: Props) {
  const [input, setInput] = useState<BuyingInput>(emptyInput)
  const [result, setResult] = useState<BuyingEvaluation | null>(null)
  const [history, setHistory] = useState<BuyingEvaluation[]>(loadBuyingEvaluations)
  const [error, setError] = useState('')
  const [purchasePending, setPurchasePending] = useState(false)
  const usage = useMemo(() => calculateBudgetUsage(items, budget), [items, budget])
  const income = items.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0)
  const expenses = items.filter(isBudgetExpense).reduce((sum, item) => sum + item.amount, 0)

  const update = <K extends keyof BuyingInput>(key: K, value: BuyingInput[K]) => setInput((current) => ({ ...current, [key]: value }))
  const evaluate = () => {
    if (!input.name.trim() || !Number.isFinite(input.price) || input.price <= 0) { setError('請輸入商品名稱與大於 0 的商品價格。'); return }
    setError('')
    const baseEvaluation = evaluatePurchase({ ...input, name: input.name.trim() }, items, budget, goals)
    const evaluation = { ...baseEvaluation, ...generateBuyingPersonality(baseEvaluation, items, budget, goals, history) }
    setResult(evaluation); setHistory(saveBuyingEvaluation(evaluation)); setPurchasePending(false)
  }
  const confirmPurchase = () => {
    if (!result || result.purchased || result.decision !== 'BUY') return
    onPurchase({ type: 'expense', name: result.name, amount: result.price, category: result.category, date: new Date().toISOString().slice(0, 10), note: result.note ? `購物評估：${result.note}` : '購物評估後實際購買' })
    const updated = markBuyingEvaluationPurchased(result.id)
    setHistory(updated); setResult({ ...result, purchased: true }); setPurchasePending(false)
  }
  const showHistory = (item: BuyingEvaluation) => { setResult(item); setPurchasePending(false) }
  const copy = result ? decisionCopy[result.decision] : null

  return <div className="buying-room">
    <section className="welcome-row"><div><p className="eyebrow">MINTVERSE WORKSPACE</p><h1>購物評估室</h1><p className="subheading">想買東西之前，先讓 MINTY 幫你想一想。</p></div><div className="buying-room-balance"><span>目前記錄收入</span><strong>{formatMoney(income)}</strong><small>一般支出 {formatMoney(expenses)} · 預算餘額 {budget.monthlyTotal > 0 ? formatMoney(usage.remaining) : '尚未設定'}</small></div></section>
    <div className="buying-room-grid">
      <article className="panel buying-form-card"><div className="panel-heading"><div><h2><ShoppingBag size={17} /> 商品資訊</h2><p>評估不等於購買，不會直接改變交易紀錄。</p></div></div>
        <label>商品名稱<input value={input.name} onChange={(e) => update('name', e.target.value)} placeholder="例如：降噪耳機" /></label>
        <div className="form-row"><label>商品價格（NT$）<input type="number" min="0" value={input.price || ''} onChange={(e) => update('price', Number(e.target.value))} placeholder="0" /></label><label>商品類別<select value={input.category} onChange={(e) => update('category', e.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label></div>
        <div className="buying-choice"><span>這是？</span><button className={input.priority === 'WANT' ? 'selected want' : ''} onClick={() => update('priority', 'WANT')}>WANT 想要</button><button className={input.priority === 'NEED' ? 'selected need' : ''} onClick={() => update('priority', 'NEED')}>NEED 需要</button></div>
        <label className="buying-check"><input type="checkbox" checked={input.urgent} onChange={(e) => update('urgent', e.target.checked)} /> 這是急需品</label>
        <label>每月必要生活支出（NT$）<input type="number" min="0" value={input.necessaryMonthlyExpense ?? ''} onChange={(e) => update('necessaryMonthlyExpense', e.target.value === '' ? null : Number(e.target.value))} placeholder="請補充，避免高估可用資金" /></label>
        <label>備註（選填）<textarea value={input.note} onChange={(e) => update('note', e.target.value)} placeholder="例如：舊的已經壞了、限時優惠到週末" /></label>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button buying-submit" onClick={evaluate}>開始評估</button>
      </article>
      <article className={`panel buying-result-card ${copy?.className || 'empty'}`}>
        {!result && <div className="buying-empty"><CircleAlert size={28} /><h2>等待你的購物念頭</h2><p>輸入商品與必要支出後，MINTY 會把預算、現金流與儲蓄目標一起放進來評估。</p></div>}
        {result && copy && <><div className="buying-result-head"><div><span className="buying-result-label">MINTY 評估</span><h2>{copy.title}</h2></div><div className="buying-mood" aria-label={`MINTY 情緒：${moodLabels[result.personalityMood || result.mood]}`}>MINTY<br /><small>{moodLabels[result.personalityMood || result.mood]}</small></div></div><p className="buying-minty-message">{result.personalityMessage || copy.message}</p><div className="buying-metrics"><div><span>購買後估算資金</span><strong>{result.projectedFunds === null ? '資料不足' : formatMoney(result.projectedFunds)}</strong></div><div><span>購買後預算</span><strong>{result.projectedBudget === null ? '尚未設定' : formatMoney(result.projectedBudget)}</strong></div></div><div className="buying-reasons"><h3>為什麼？</h3>{result.reasons.map((reason) => <p key={reason}><Check size={14} />{reason}</p>)}</div><div className="buying-impact"><p><strong>預算影響：</strong>{result.budgetImpact}</p><p><strong>儲蓄影響：</strong>{result.savingsImpact}</p><p><strong>建議：</strong>{result.suggestion}</p></div>{result.decision === 'BUY' && !result.purchased && !purchasePending && <button className="primary-button buying-purchase" onClick={() => setPurchasePending(true)}>我已購買</button>}{result.decision === 'BUY' && !result.purchased && purchasePending && <div className="buying-confirm"><span>確認後才會新增正式交易。</span><button className="primary-button" onClick={confirmPurchase}>確認新增交易</button><button onClick={() => setPurchasePending(false)}>取消</button></div>}{result.purchased && <p className="buying-purchased">已新增一次正式交易，不會重複記帳。</p>}</>}
      </article>
    </div>
    <article className="panel buying-history"><div className="panel-heading"><div><h2><Clock3 size={16} /> 最近評估紀錄</h2><p>保存於本機，不會自動轉成交易。</p></div></div>{history.length ? <div className="buying-history-list">{history.map((item) => <button key={item.id} onClick={() => showHistory(item)}><span><strong>{item.name}</strong><small>{item.priority} · {new Date(item.evaluatedAt).toLocaleDateString('zh-TW')} {item.purchased ? '· 已購買' : ''}</small></span><b className={decisionCopy[item.decision].className}>{item.decision}</b><em>{formatMoney(item.price)}</em></button>)}</div> : <p className="empty-copy">還沒有評估紀錄。</p>}</article>
  </div>
}
