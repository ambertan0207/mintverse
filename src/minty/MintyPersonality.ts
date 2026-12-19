import { calculateBudgetUsage } from '../storage'
import type { BudgetSettings, SavingsGoal, Transaction } from '../types'
import { formatMoney, type BuyingEvaluation } from '../BuyingRoomEngine'

const RECENT_KEY = 'mintverse.minty.personality.recent'
type Mood = 'happy' | 'excited' | 'proud' | 'thinking' | 'worried' | 'shocked' | 'angry'
type PersonalityResult = { personalityId: string; personalityMessage: string; personalityMood: Mood }
type Context = { product: string; amount: string; budgetUsage: number; repeated: boolean; wantBurst: boolean; recentSpending: boolean; goalProgress: number; productLines: string[] }

const lines = {
  buy: ['蛤？這筆居然過關，錢包今天吃到維他命喔。', '笑死，這次不是腦袋關機式消費，准你帶它回家。', '可以啦，數字沒有在尖叫，今天先不罵你。', '這筆買得起，生活費也沒被你拿去祭天，漂亮。', '錢包君點頭了，但你不要把這當成連買十件的通行證。', '今天表現有像個會看帳本的人，MINTY 有感動到。', '這次我站你這邊，買完記帳，別裝失憶。', '好，這筆沒有把未來的你賣掉，通過。', '你認真？這次居然算得很乾淨，可以買。', '購物車今天沒有贏，是你先把數字看懂了。', '這筆不會讓月底變生存遊戲，MINTY 暫時放下拳頭。', '可以買，但請只買這一件，手不要順便滑去別的分頁。', '這次是有計畫的消費，不是慾望開車撞進結帳頁。', '好啦，讓你贏一次，買下去還留得住安全感。', '判定放行，錢包還活著，請珍惜這個和平時刻。'],
  wait: ['蛤？購物車在急什麼，你的錢包根本還沒準備好。', '欸不是，這筆現在買下去，未來的你會回來翻白眼。', '先別結帳，慾望跑很快，存款還在後面喘。', '這件先放著，商品不會長腳跑掉，帳單倒是會準時來。', '再存一點啦，買下去才不會一路心虛到月底。', '你錢包知道這件事嗎？看起來它本人還沒同意。', '先冷靜七天，明天還想要再來，現在不要被購物車綁架。', '這不是不能買，是現在買會讓生活費開始玩躲貓貓。', '拜託先按暫停，安全感不是結帳後才會自動配送。', '目前硬買有點勇，我們不需要用月底來證明膽量。', '這筆先延後，讓存款追上你的購買慾，好嗎。', '購物車沒有倒數到世界末日，先關掉它，真的。', '你不是買不起，是現在買會把緩衝壓扁，先別逞強。', 'MINTY 先當那個很煩的朋友：等等，買晚一點比較爽。', '今天先不買，這叫策略，不叫輸給一個商品頁。'],
  dontBuy: ['欸不是，這筆下去可能連生活費都要排隊，你認真？', '蛤？預算已經躺平了，你還想把它踩醒繼續買？', '先不要，這不是小任性，是會動到安全底線的那種。', '我知道你很想要，但現在硬買，月底會笑不出來。', '商品頁的燈光很會騙，數字已經在拿大聲公喊停。', '拜託把結帳頁關掉，錢包現在需要急救，不是開箱。', '這筆會跟必要支出搶錢，讓它先輸一場，保護你比較重要。', '我真的會謝，這種金額還想直接刷下去？先停。', '不要讓一時手癢，變成月底看帳單的恐怖片。', '這次不是買了再想，是想完也不該現在買。', 'MINTY 今天不客氣：先不要，這筆真的太會傷人。', '你的存款準備迎接衝擊了嗎？看起來它想請假。', '商品可以很可愛，但財務安全不能拿來開玩笑。', '這不是掃興，是我站你這邊才把你的手從結帳鍵拉開。', '今天的暴走吐槽送你：不要買，先把生活費和目標救回來。'],
  want: ['WANT 很誠實，但購買慾也很會演，先別讓它當導演。', '你是真的需要，還是購物車在對你施法？', '想要沒有錯，問題是它有沒有重要到值得動用這筆錢。', '這種 WANT 最愛裝成命中注定，先放 24 小時看看。', '先問自己：沒有它會怎樣？如果答案是沒怎樣，懂了吧。', '購物慾比存款積極欸，這風氣不太對喔。', 'WANT 可以留在清單，不用現在就跟錢包私奔。', '你可以喜歡它，但不要讓它決定你的月底長什麼樣。', '這件不是必需品，先確認你要的是商品還是開箱那三秒。', '如果只是因為打折，那折扣可能正在打你的預算。', '先別被「最後一天」嚇到，商店很會製造緊張感。', '購物車今天有點囂張，請把它關小聲一點。', '喜歡可以收藏，付款請等數字一起點頭。', '這件很會誘惑人，但 MINTY 更會看帳本，抱歉喔。', 'WANT 不是免責卡，先想清楚再刷，手指不要自己行動。'],
  need: ['NEED 也不是免死金牌，數字還是要過關，拜託。', '真的需要可以處理，但不要用買完吃土的方式處理。', '需求是真的，預算也是真的，兩邊都不要裝沒看到。', '如果舊的還能撐，先撐一下；壞到不能用，再找安全方案。', 'NEED 優先級高沒錯，但它不會自動變出收入。', '必要品要買得聰明，不是看到 NEED 就直接刷卡。', '先找平價替代，需求有很多解法，不要只選最貴那個。', '生活必需品可以談，但付款後的緩衝也要留，懂？', '我相信你是真的需要，只是我們不能讓需要變成財務事故。', 'NEED 可以優先，不能跳過生活費檢查，這是底線。', '這筆值得安排，不值得衝動完成。', '先把需求照顧好，也別把下個月的自己丟在路邊。', '必要不等於現在買最貴，先看有沒有比較不痛的版本。', '我不會因為標籤寫 NEED 就放行，帳本沒有這麼好騙。', '需求要解決，錢包也要活著，這兩件事可以同時做到。']
}

const productContext: Record<string, string[]> = {
  alcohol: ['梅酒又在誘惑你是不是？酒不會長腳跑掉，但錢包真的會哭。', '你的酒櫃還有空位嗎？還是打算拿薪水跟酒瓶交朋友？', '這瓶很會裝無辜，但它的價格可不是從天上掉下來的欸。', '先確認你是想喝梅酒，還是只是被那個漂亮瓶子迷昏頭。', '買酒可以，別讓月底的你喝下「我怎麼又刷了」這杯苦酒。', '酒可以晚點喝，預算超支的宿醉可是隔天還會痛。'],
  shoes: ['鞋櫃已經快開分店了吧？你的腳只有兩隻欸。', '新鞋很會發光，但舊鞋是不是還能再戰一下？', '這雙想帶你走向結帳頁，MINTY 先幫你踩煞車。', '你是要買鞋，還是準備組一支鞋子足球隊？', '鞋帶都還沒綁，預算先被你綁死了，冷靜。', '先想想上次那雙鞋穿幾次，別讓它們在鞋櫃裡開同學會。'],
  coffee: ['每天一杯看起來沒什麼，月底再問錢去哪裡就很有戲。', '咖啡可以喝，但不要讓拿鐵偷偷把你的儲蓄喝掉。', '這杯香，累積起來的金額更香，頻率先交代一下。', '你買的是咖啡還是每天一個「我值得」的儀式感？兩個都要算錢喔。', '一杯 150 不可怕，可怕的是它每天準時來報到。', '咖啡店在笑，你的存款在旁邊默默搖頭。'],
  tech: ['哇，電子產品一出手就不是小數目，你的存款準備迎接衝擊了嗎？', '規格會升級，預算不會自動升級，別被開箱影片洗腦。', '新科技很香，但不要讓它把重要目標變成舊版本。', '這個價格不是滑一下就沒事，你的生活費也會一起滑走。', '先確認舊設備真的壞了，還是只是新品廣告讓你心跳加速。', '買的是功能，不是買一個月底抱頭的紀念品，懂？'],
  clothing: ['衣櫃都快塞不下了，你還在跟我說沒有衣服穿？', '這件很會讓你覺得缺它，但衣架可能已經在翻白眼。', '先看看吊牌，不要讓它成為衣櫃裡最貴的裝飾品。', '你買的是衣服，還是又一次「明天一定會穿」的幻想？', '衣櫃快爆了，預算也快爆了，這兩個爆點不太浪漫。', '如果要靠新衣服拯救心情，錢包可能會先需要心理諮商。'],
  food: ['吃的確實重要，但外送和加點很容易一起來開派對。', '這筆先看看是解決肚子，還是只是被照片說服。', '餐點不會跑掉，但加點按鈕很會讓錢包失蹤。', '你是餓了，還是只是滑到美食照就突然失去理智？', '好吃可以，別讓一餐變成月底財務紀錄片。'],
  generic: ['這件商品很會誘惑人，但你的錢包不是無限復活。', '商品頁很熱鬧，真正要一起生活的是你的預算。', '先看它解決什麼問題，別讓它只製造一個新的付款通知。', '它看起來很需要你，但先確認你是不是更需要那筆錢。', '購物車又在演偶像劇了，先讓數字說最後一句。']
}

function categoryFor(name: string, category: string) {
  const value = `${name} ${category}`.toLowerCase()
  if (/梅酒|啤酒|紅酒|酒|飲料/.test(value)) return 'alcohol'
  if (/鞋|球鞋|靴/.test(value)) return 'shoes'
  if (/咖啡|拿鐵|美式/.test(value)) return 'coffee'
  if (/筆電|手機|耳機|平板|電腦|相機|電子/.test(value)) return 'tech'
  if (/衣|外套|裙|褲|洋裝|服飾/.test(value)) return 'clothing'
  if (/餐|吃|食物|外送/.test(value)) return 'food'
  return 'generic'
}

function uniqueLine(lineset: string[], prefix: string) {
  let recent: string[] = []
  try { recent = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') as string[] } catch { recent = [] }
  const available = lineset.map((line, index) => ({ line, id: `${prefix}-${index}` })).filter((item) => !recent.includes(item.id))
  const choice = (available.length ? available : lineset.map((line, index) => ({ line, id: `${prefix}-${index}` })))[Math.floor(Math.random() * (available.length || lineset.length))]
  localStorage.setItem(RECENT_KEY, JSON.stringify([choice.id, ...recent].slice(0, 12)))
  return choice
}

export function generateBuyingPersonality(evaluation: BuyingEvaluation, items: Transaction[], budget: BudgetSettings, goals: SavingsGoal[], history: BuyingEvaluation[]): PersonalityResult {
  const usage = calculateBudgetUsage(items, budget)
  const normalized = evaluation.name.trim().toLowerCase()
  const repeated = history.some((item) => item.name.trim().toLowerCase() === normalized)
  const wantBurst = history.filter((item) => item.priority === 'WANT' && Date.now() - new Date(item.evaluatedAt).getTime() < 7 * 86400000).length >= 2
  const recentSpending = items.filter((item) => item.type === 'expense' && Date.now() - new Date(`${item.date}T00:00:00`).getTime() < 7 * 86400000).reduce((sum, item) => sum + item.amount, 0) > 5000
  const goalProgress = goals.length ? goals.reduce((sum, goal) => sum + (goal.targetAmount ? Math.min(1, goal.savedAmount / goal.targetAmount) : 0), 0) / goals.length : 0
  const context: Context = { product: evaluation.name, amount: formatMoney(evaluation.price), budgetUsage: usage.usage, repeated, wantBurst, recentSpending, goalProgress, productLines: productContext[categoryFor(evaluation.name, evaluation.category)] }
  const category = categoryFor(evaluation.name, evaluation.category)
  const decisionSet = evaluation.decision === 'BUY' ? lines.buy : evaluation.decision === 'WAIT' ? lines.wait : lines.dontBuy
  const decision = uniqueLine(decisionSet, evaluation.decision)
  const product = uniqueLine(context.productLines, `product-${category}`)
  const behavior = repeated ? '你還沒放棄它喔？這個執著先留著，錢不要跟著一起消失。' : wantBurst ? '今天購物慾有點太勤勞，先把購物車關起來，讓手指休息。' : recentSpending ? '你最近花錢的手有點勤勞，帳本都快認不出你了。' : context.budgetUsage > 1 ? `預算已經超過 ${Math.round(context.budgetUsage * 100)}%，現在還買真的會讓我皺眉。` : context.budgetUsage >= .8 ? `本月預算用到 ${Math.round(context.budgetUsage * 100)}%，先留一點緩衝，不要把月底玩成生存遊戲。` : context.goalProgress >= .75 ? '儲蓄目標都快到終點了，別讓順手消費把終點線推遠。' : ''
  const priorityLine = evaluation.priority === 'NEED' ? uniqueLine(lines.need, 'need').line : uniqueLine(lines.want, 'want').line
  const mode = Math.floor(Math.random() * 5)
  let message = `${context.product} ${context.amount}：${decision.line}`
  if (evaluation.decision === 'BUY') {
    if (evaluation.priority === 'NEED' && mode === 0) message = `${context.product} 這個是真的要用就買，這次數字也沒在亂叫。買完記帳，別讓我下次幫你抓。`
    else if (mode === 1) message = `${product.line} ${context.product} ${context.amount} 這筆可以過，生活費還留得住。`
    else if (mode === 2) message = `這次可以，我先不碎念。${evaluation.urgent ? '急用的先處理好。' : '但別看到放行就開始加購。'}`
    else if (mode === 3 && evaluation.price <= 200) message = `才 ${context.amount}，買啊……但你不要明天又跟我說這個月錢不夠。`
    else message = `${context.product} ${context.amount} 可以，這次不是腦袋關機式消費。${priorityLine}`
  } else if (evaluation.decision === 'WAIT') {
    if (evaluation.availableFunds === null) message = `先把收入和必要生活費補齊啦，不然我現在叫你買或不買都只是在通靈。`
    else if (evaluation.necessaryMonthlyExpense === null) message = `先填每月生活費。沒有這個數字，我不敢放你刷 ${context.amount}，萬一生活費被吃掉就不好笑了。`
    else if (evaluation.projectedBudget !== null && evaluation.projectedBudget < 0) message = `預算都不夠了，${context.product} 先放著。你現在買的是東西，月底收到的是壓力。`
    else if (evaluation.priority === 'NEED') message = `${context.product} 如果真的急用可以找便宜一點的版本，先別用買完吃土的方式解決需求。`
    else if (mode === 0) message = `${product.line} 先放幾天，不要讓購物車替你做決定。`
    else message = `${context.product} ${context.amount} 先等等，存款還沒追上購買慾。${mode === 1 ? '商品不會跑掉，帳單倒是很準時。' : ''}`
  } else if (evaluation.projectedFunds !== null && evaluation.necessaryMonthlyExpense !== null && evaluation.projectedFunds < evaluation.necessaryMonthlyExpense) {
    message = `先不要。買完只剩 ${formatMoney(evaluation.projectedFunds)}，連每月生活費 ${formatMoney(evaluation.necessaryMonthlyExpense)} 都顧不到，這不是勇，是拿下個月開玩笑。`
  } else if (evaluation.projectedBudget !== null && evaluation.projectedBudget < 0) {
    message = `預算已經不夠，${context.product} 現在下單就是把壓力寄到月底。結帳頁先關掉。`
  } else {
    message = `${context.product} ${context.amount} 這筆先不要，我知道很想要，但數字已經在叫停。${product.line}`
  }
  if (behavior && (repeated || wantBurst || context.budgetUsage >= .8 || mode === 4)) message = `${message} ${behavior}`
  const mood: Mood = evaluation.decision === 'BUY' ? (context.goalProgress >= .75 ? 'proud' : evaluation.price > 2000 ? 'excited' : 'happy') : evaluation.decision === 'WAIT' ? (context.budgetUsage >= .8 ? 'worried' : 'thinking') : 'shocked'
  return { personalityId: `${evaluation.decision}-${decision.id}-${product.id}-${priorityLine.slice(0, 8)}`, personalityMessage: message, personalityMood: mood }
}
