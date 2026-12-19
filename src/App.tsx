import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  ChartNoAxesCombined,
  ChevronRight,
  Leaf,
  LayoutDashboard,
  ListChecks,
  Plus,
  ReceiptText,
  Search,
  Settings,
  ShoppingBag,
  Sprout,
  Target,
  Wallet,
} from "lucide-react";
import TransactionForm from "./TransactionForm";
import SavingsEntryForm from "./SavingsEntryForm";
import SavingsGoalForm from "./SavingsGoalForm";
import FinancialInsights from "./FinancialInsights";
import { insights } from "./analytics";
import MintyFloatingWidget from "./minty/MintyFloatingWidget";
import BuyingRoom from "../BuyingRoom";
import QuestCenter from "./QuestCenter";
import { getQuestSnapshot } from "./questEngine";
import { markQuestActivity } from "./questStorage";
import {
  addSavings,
  calculateBudgetUsage,
  createSavingsGoal,
  createTransaction,
  deleteSavingsGoal,
  deleteTransaction,
  isBudgetExpense,
  loadBudget,
  loadSavingsGoals,
  loadTransactions,
  saveBudget,
  updateSavingsGoal,
  updateTransaction,
} from "./storage";
import {
  categories,
  type BudgetSettings,
  type SavingsGoal,
  type Transaction,
  type TransactionInput,
} from "./types";

type Page =
  | "overview"
  | "transactions"
  | "budget"
  | "goals"
  | "analysis"
  | "shopping"
  | "tasks";
const nav = [
  { key: "overview" as Page, label: "總覽", icon: LayoutDashboard },
  { key: "transactions" as Page, label: "交易紀錄", icon: ReceiptText },
  { key: "budget" as Page, label: "預算管理", icon: Wallet },
  { key: "goals" as Page, label: "儲蓄目標", icon: Sprout },
  { key: "analysis" as Page, label: "財務分析", icon: ChartNoAxesCombined },
  { key: "shopping" as Page, label: "購物評估室", icon: ShoppingBag },
  { key: "tasks" as Page, label: "任務中心", icon: ListChecks },
];
const money = (n: number) => `NT$ ${Math.round(n).toLocaleString("en-US")}`;
const dateText = (date: string) =>
  new Intl.DateTimeFormat("zh-TW", { month: "short", day: "numeric" }).format(
    new Date(`${date}T00:00:00`),
  );

export default function App() {
  const [page, setPage] = useState<Page>("overview");
  const [items, setItems] = useState(loadTransactions);
  const [budget, setBudget] = useState<BudgetSettings>(loadBudget);
  const [goals, setGoals] = useState<SavingsGoal[]>(loadSavingsGoals);
  const [editing, setEditing] = useState<Transaction | null | undefined>();
  const [editingGoal, setEditingGoal] = useState<
    SavingsGoal | null | undefined
  >();
  const [savingGoalId, setSavingGoalId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [category, setCategory] = useState("all");
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState(false);
  useEffect(() => {
    const refresh = () => {
      setItems(loadTransactions());
      setBudget(loadBudget());
      setGoals(loadSavingsGoals());
    };
    window.addEventListener("storage", refresh);
    window.addEventListener("mintverse:transactions-updated", refresh);
    window.addEventListener("mintverse:budget-updated", refresh);
    window.addEventListener("mintverse:savings-updated", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("mintverse:transactions-updated", refresh);
      window.removeEventListener("mintverse:budget-updated", refresh);
      window.removeEventListener("mintverse:savings-updated", refresh);
    };
  }, []);
  useEffect(() => {
    if (page === "analysis") markQuestActivity("analysisViewed");
    if (page === "budget") markQuestActivity("budgetViewed");
  }, [page]);
  const income = items
    .filter((i) => i.type === "income")
    .reduce((s, i) => s + i.amount, 0);
  const expenses = items
    .filter(isBudgetExpense)
    .reduce((s, i) => s + i.amount, 0);
  const budgetUsage = calculateBudgetUsage(items, budget);
  const filtered = useMemo(
    () =>
      items
        .filter(
          (i) =>
            (type === "all" || i.type === type) &&
            (category === "all" || i.category === category) &&
            `${i.name} ${i.category} ${i.note}`
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [items, type, category, query],
  );
  const notify = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(""), 2400);
  };
  const save = (input: TransactionInput) => {
    setItems(
      editing?.id
        ? updateTransaction(editing.id, input)
        : [createTransaction(input), ...items],
    );
    setEditing(undefined);
    notify(editing?.id ? "交易已更新" : "交易已儲存");
  };
  const remove = (item: Transaction) => {
    if (window.confirm(`確定刪除「${item.name}」嗎？`)) {
      setItems(deleteTransaction(item.id));
      notify("交易已刪除");
    }
  };
  const saveGoal = (
    input: Omit<SavingsGoal, "id" | "entries" | "milestones">,
  ) => {
    setGoals(
      editingGoal?.id
        ? updateSavingsGoal(editingGoal.id, input)
        : [createSavingsGoal(input), ...goals],
    );
    setEditingGoal(undefined);
    notify(editingGoal?.id ? "儲蓄目標已更新" : "儲蓄目標已新增");
  };
  const removeGoal = (goal: SavingsGoal) => {
    if (window.confirm(`確定刪除「${goal.name}」嗎？`)) {
      setGoals(deleteSavingsGoal(goal.id));
      notify("儲蓄目標已刪除");
    }
  };
  const saveSaving = (amount: number, note: string) => {
    if (!savingGoalId) return;
    const result = addSavings(savingGoalId, amount, note);
    setGoals(result.goals);
    setSavingGoalId(null);
    notify(
      result.milestones.length
        ? `MINTY：達成 ${result.milestones.join("%、")}% 里程碑！`
        : "儲蓄已新增",
    );
  };
  const recordPurchase = (input: TransactionInput) => { setItems([createTransaction(input), ...items]); notify("已新增購物交易"); };
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <Leaf size={22} />
          </span>
          <div>
            <strong>MINTVERSE</strong>
            <small>YOUR MONEY GARDEN</small>
          </div>
        </div>
        <div className="profile-card">
          <div className="avatar">🌱</div>
          <div>
            <strong>財務生活家</strong>
            <small>讓每一筆錢都更有意義</small>
          </div>
        </div>
        <p className="nav-caption">工作空間</p>
        <nav>
          {nav.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              className={`nav-item ${page === key ? "active" : ""}`}
              onClick={() => setPage(key)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={() => setPage("tasks")}>
            <Settings size={18} />
            <span>設定與任務</span>
          </button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="breadcrumb">MINTVERSE</span>
            <ChevronRight size={14} />
            <strong>{nav.find((i) => i.key === page)?.label}</strong>
          </div>
          <div className="top-actions">
            {search && (
              <input
                className="top-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜尋交易"
                autoFocus
              />
            )}
            <button
              className="icon-button"
              onClick={() => setSearch(!search)}
              aria-label="搜尋"
            >
              <Search size={18} />
            </button>
            <button
              className="icon-button"
              onClick={() => notify("目前沒有新的通知")}
              aria-label="通知"
            >
              <Bell size={18} />
            </button>
          </div>
        </header>
        <div className="page-content">
          {page === "overview" && (
            <Overview
              items={filtered}
              goals={goals}
              income={income}
              expenses={expenses}
              budget={budget}
              usage={budgetUsage.usage}
              onAdd={() => setEditing(null)}
              onPage={setPage}
            />
          )}
          {page === "transactions" && (
            <Transactions
              items={filtered}
              query={query}
              setQuery={setQuery}
              type={type}
              setType={setType}
              category={category}
              setCategory={setCategory}
              onAdd={() => setEditing(null)}
              onEdit={setEditing}
              onDelete={remove}
            />
          )}
          {page === "budget" && (
            <Budget
              budget={budget}
              items={items}
              spent={budgetUsage.spent}
              onSave={(value) => {
                setBudget(saveBudget(value));
                notify("預算設定已儲存");
              }}
            />
          )}
          {page === "goals" && (
            <Goals
              goals={goals}
              onAdd={() => setEditingGoal(null)}
              onEdit={setEditingGoal}
              onDelete={removeGoal}
              onSaveSaving={setSavingGoalId}
            />
          )}
          {!["overview", "transactions", "budget", "goals"].includes(page) && (
            <Workspace
              page={page}
              income={income}
              expenses={expenses}
              remaining={budgetUsage.remaining}
              items={items}
              budget={budget}
              goals={goals}
              onPurchase={recordPurchase}
            />
          )}
        </div>
      </main>
      <MintyFloatingWidget items={items} budget={budget} goals={goals} />
      {editing !== undefined && (
        <TransactionForm
          transaction={editing}
          onClose={() => setEditing(undefined)}
          onSave={save}
        />
      )}
      {editingGoal !== undefined && (
        <SavingsGoalForm
          goal={editingGoal}
          onClose={() => setEditingGoal(undefined)}
          onSave={saveGoal}
        />
      )}
      {savingGoalId && (
        <SavingsEntryForm
          onClose={() => setSavingGoalId(null)}
          onSave={saveSaving}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function Stat({
  title,
  value,
  note,
}: {
  title: string;
  value: string;
  note: string;
}) {
  const insight =
    title === "總收入"
      ? insights(loadTransactions(), loadSavingsGoals(), loadBudget())[0]
      : "";
  return (
    <article className="summary-card">
      <div className="card-top">
        <span>{title}</span>
        <span className="card-icon green">●</span>
      </div>
      <div className="metric">{value}</div>
      <div className="metric-note muted">{note}</div>
      {insight && <small className="dashboard-insight">💡 {insight}</small>}
    </article>
  );
}
function Overview({
  items,
  goals,
  income,
  expenses,
  budget,
  usage,
  onAdd,
  onPage,
}: {
  items: Transaction[];
  goals: SavingsGoal[];
  income: number;
  expenses: number;
  budget: BudgetSettings;
  usage: number;
  onAdd: () => void;
  onPage: (page: Page) => void;
}) {
  const totalSaved = goals.reduce((sum, goal) => sum + goal.savedAmount, 0);
  const latest = goals[0];
  const progress = latest?.targetAmount
    ? Math.min(100, (latest.savedAmount / latest.targetAmount) * 100)
    : 0;
  const quest = getQuestSnapshot(items, budget, goals);
  const dailyTasks = quest.tasks.filter((task) => task.period === "daily");
  const claimedDaily = dailyTasks.filter((task) => task.completed && quest.state.claimed.includes(task.claimKey)).length;
  return (
    <>
      <section className="welcome-row">
        <div>
          <p className="eyebrow">YOUR FINANCIAL JOURNEY</p>
          <h1>
            你好，今天也一起照顧<em>財務花園</em>吧
          </h1>
          <p className="subheading">記錄每一筆流動，讓你的每個目標都更清晰。</p>
        </div>
        <button className="primary-button" onClick={onAdd}>
          <Plus size={18} /> 新增交易
        </button>
      </section>
      <section className="summary-grid">
        <Stat title="總收入" value={money(income)} note="實際累計收入" />
        <Stat title="總支出" value={money(expenses)} note="實際累計支出" />
        <Stat
          title="淨現金流"
          value={money(income - expenses)}
          note="收入減去支出"
        />
        <Stat
          title="本月預算"
          value={
            budget.monthlyTotal ? money(budget.monthlyTotal) : "尚未設定預算"
          }
          note={
            budget.monthlyTotal
              ? `使用率 ${(usage * 100).toFixed(2)}%`
              : "請先設定本月預算"
          }
        />
      </section>
      <section className="content-grid">
        <article className="panel">
          <div className="panel-heading">
            <div>
              <h2>最近交易</h2>
              <p>按日期最新優先</p>
            </div>
            <button
              className="text-button"
              onClick={() => onPage("transactions")}
            >
              查看全部 <ChevronRight size={15} />
            </button>
          </div>
          {items.slice(0, 5).map((item) => (
            <Row key={item.id} item={item} />
          ))}
          {!items.length && <p className="empty-copy">還沒有交易紀錄。</p>}
        </article>
        <article className="panel savings-panel">
          <div className="panel-heading">
            <div>
              <h2>儲蓄目標</h2>
              <p>
                {goals.length} 個目標 · 累積 {money(totalSaved)}
              </p>
            </div>
            <button className="text-button" onClick={() => onPage("goals")}>
              管理 <ChevronRight size={15} />
            </button>
          </div>
          {latest ? (
            <>
              <div className="goal-visual">
                <div className="goal-plant">🌱</div>
                <div className="goal-copy">
                  <strong>{latest.name}</strong>
                  <span>
                    {money(latest.savedAmount)}{" "}
                    <small>/ {money(latest.targetAmount)}</small>
                  </span>
                </div>
              </div>
              <div className="progress-track goal-progress">
                <span style={{ width: `${progress}%` }} />
              </div>
              <div className="progress-caption">
                <span>{progress.toFixed(0)}% 完成</span>
                <span>目標 {dateText(latest.targetDate)}</span>
              </div>
            </>
          ) : (
            <p className="empty-copy">還沒有儲蓄目標。</p>
          )}
          <button className="outline-button" onClick={() => onPage("goals")}>
            查看儲蓄目標
          </button>
        </article>
      </section>
      <section className="panel dashboard-quest-card">
        <div className="panel-heading"><div><h2><Target size={16} /> 任務進度</h2><p>Level {quest.level} · 目前連續記錄 {quest.streak} 天</p></div><button className="text-button" onClick={() => onPage("tasks")}>前往任務中心 <ChevronRight size={15} /></button></div>
        <div className="dashboard-quest-stats"><strong>{quest.state.xp} EXP</strong><span>今日完成 {claimedDaily} / {dailyTasks.length} 個任務</span><span>最高 Streak {quest.bestStreak} 天</span></div>
        <div className="progress-track"><span style={{ width: `${Math.min(100, quest.levelXp / quest.nextLevelXp * 100)}%` }} /></div>
      </section>
    </>
  );
}
function Row({
  item,
  actions = false,
  onEdit,
  onDelete,
}: {
  item: Transaction;
  actions?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  return (
    <div className="transaction-row">
      <div className="transaction-icon">
        {item.type === "income" ? "💰" : "🧾"}
      </div>
      <div className="transaction-info">
        <strong>{item.name}</strong>
        <small>
          {item.category} · {dateText(item.date)}
          {item.note && ` · ${item.note}`}
        </small>
      </div>
      <strong
        className={`transaction-amount ${item.type === "income" ? "income" : ""}`}
      >
        {item.type === "income" ? "+" : "-"} {money(item.amount)}
      </strong>
      {actions && (
        <div className="row-actions">
          <button onClick={onEdit}>編輯</button>
          <button onClick={onDelete}>刪除</button>
        </div>
      )}
    </div>
  );
}
function Transactions({
  items,
  query,
  setQuery,
  type,
  setType,
  category,
  setCategory,
  onAdd,
  onEdit,
  onDelete,
}: {
  items: Transaction[];
  query: string;
  setQuery: (v: string) => void;
  type: string;
  setType: (v: string) => void;
  category: string;
  setCategory: (v: string) => void;
  onAdd: () => void;
  onEdit: (item: Transaction) => void;
  onDelete: (item: Transaction) => void;
}) {
  return (
    <>
      <section className="welcome-row">
        <div>
          <p className="eyebrow">MINTVERSE WORKSPACE</p>
          <h1>交易紀錄</h1>
        </div>
        <button className="primary-button" onClick={onAdd}>
          <Plus size={18} /> 新增交易
        </button>
      </section>
      <article className="panel full-panel">
        <div className="filter-bar">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋名稱或備註"
          />
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">全部類型</option>
            <option value="income">收入</option>
            <option value="expense">支出</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">全部類別</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <h2>所有交易（{items.length} 筆）</h2>
        {items.map((item) => (
          <Row
            key={item.id}
            item={item}
            actions
            onEdit={() => onEdit(item)}
            onDelete={() => onDelete(item)}
          />
        ))}
        {!items.length && <p className="empty-copy">找不到符合條件的交易。</p>}
      </article>
    </>
  );
}
function Budget({
  budget,
  items,
  spent,
  onSave,
}: {
  budget: BudgetSettings;
  items: Transaction[];
  spent: number;
  onSave: (budget: BudgetSettings) => void;
}) {
  const [draft, setDraft] = useState(budget);
  return (
    <>
      <section className="welcome-row">
        <div>
          <p className="eyebrow">MINTVERSE WORKSPACE</p>
          <h1>預算管理</h1>
        </div>
      </section>
      <article className="panel budget-editor">
        <label>
          每月總預算
          <input
            type="number"
            min="0"
            value={draft.monthlyTotal || ""}
            onChange={(e) =>
              setDraft({ ...draft, monthlyTotal: Number(e.target.value) })
            }
          />
        </label>
        <div className="budget-summary">
          <strong>本月已使用 {money(spent)}</strong>
          <span>剩餘 {money(draft.monthlyTotal - spent)}</span>
        </div>
        <div className="budget-categories">
          <h2>類別預算</h2>
          {categories.map((c) => {
            const limit =
              draft.categories.find((i) => i.category === c)?.amount || 0;
            const used = items
              .filter(
                (i) =>
                  isBudgetExpense(i) &&
                  i.category === c &&
                  i.date.startsWith(new Date().toISOString().slice(0, 7)),
              )
              .reduce((s, i) => s + i.amount, 0);
            return (
              <div className="budget-category" key={c}>
                <label>
                  {c}
                  <input
                    type="number"
                    min="0"
                    value={limit || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        categories: [
                          ...draft.categories.filter((i) => i.category !== c),
                          { category: c, amount: Number(e.target.value) },
                        ],
                      })
                    }
                  />
                </label>
                <div className="progress-track">
                  <span
                    style={{
                      width: `${limit ? Math.min(100, (used / limit) * 100) : 0}%`,
                    }}
                  />
                </div>
                <small>已使用 {money(used)}</small>
              </div>
            );
          })}
        </div>
        <button className="primary-button" onClick={() => onSave(draft)}>
          儲存預算設定
        </button>
      </article>
    </>
  );
}
function Goals({
  goals,
  onAdd,
  onEdit,
  onDelete,
  onSaveSaving,
}: {
  goals: SavingsGoal[];
  onAdd: () => void;
  onEdit: (goal: SavingsGoal) => void;
  onDelete: (goal: SavingsGoal) => void;
  onSaveSaving: (id: string) => void;
}) {
  return (
    <>
      <section className="welcome-row">
        <div>
          <p className="eyebrow">MINTVERSE WORKSPACE</p>
          <h1>儲蓄目標</h1>
          <p className="subheading">為每個夢想建立清楚的下一步。</p>
        </div>
        <button className="primary-button" onClick={onAdd}>
          <Plus size={18} /> 新增目標
        </button>
      </section>
      <div className="goals-grid">
        {goals.map((goal) => {
          const percent = goal.targetAmount
            ? (goal.savedAmount / goal.targetAmount) * 100
            : 0;
          const progress = Math.min(100, percent);
          const days = Math.ceil(
            (new Date(`${goal.targetDate}T00:00:00`).getTime() - Date.now()) /
              86400000,
          );
          const milestone =
            percent >= 100
              ? "🎉 Celebration"
              : percent >= 75
                ? "⚡ Excited"
                : percent >= 50
                  ? "✨ Excited"
                  : percent >= 25
                    ? "🌿 Proud"
                    : "";
          return (
            <article className="panel goal-card" key={goal.id}>
              <div className="goal-card-head">
                <div>
                  <h2>{goal.name}</h2>
                  <p>{goal.description || "持續累積，靠近你的目標。"}</p>
                </div>
                <span>{milestone}</span>
              </div>
              <div className="goal-amount">
                <strong>{money(goal.savedAmount)}</strong>
                <small>/ {money(goal.targetAmount)}</small>
              </div>
              <div className="progress-track">
                <span style={{ width: `${progress}%` }} />
              </div>
              <div className="progress-caption">
                <span>{percent.toFixed(2)}%</span>
                <span>
                  尚需{" "}
                  {money(Math.max(0, goal.targetAmount - goal.savedAmount))}
                </span>
              </div>
              <p className="goal-date">
                目標日期：{dateText(goal.targetDate)} ·{" "}
                {days >= 0 ? `剩餘 ${days} 天` : `已過期 ${Math.abs(days)} 天`}
              </p>
              <div className="goal-actions">
                <button
                  className="primary-button"
                  onClick={() => onSaveSaving(goal.id)}
                >
                  新增儲蓄
                </button>
                <button onClick={() => onEdit(goal)}>編輯</button>
                <button onClick={() => onDelete(goal)}>刪除</button>
              </div>
              {goal.entries.length > 0 && (
                <details className="saving-history">
                  <summary>儲蓄紀錄（{goal.entries.length} 筆）</summary>
                  {goal.entries.map((entry) => (
                    <div key={entry.id}>
                      <span>
                        {dateText(entry.date)} · {entry.note || "儲蓄"}
                      </span>
                      <strong>+ {money(entry.amount)}</strong>
                    </div>
                  ))}
                </details>
              )}
            </article>
          );
        })}
        {!goals.length && (
          <article className="panel empty-goals">
            <h2>還沒有儲蓄目標</h2>
            <p>建立第一個目標，讓每次儲蓄都看得見進度。</p>
          </article>
        )}
      </div>
    </>
  );
}
function Workspace({
  page,
  income,
  expenses,
  remaining,
  items,
  budget,
  goals,
  onPurchase,
}: {
  page: Page;
  income: number;
  expenses: number;
  remaining: number;
  items: Transaction[];
  budget: BudgetSettings;
  goals: SavingsGoal[];
  onPurchase: (input: TransactionInput) => void;
}) {
  if (page === "analysis")
    return (
      <FinancialInsights
        items={loadTransactions()}
        goals={loadSavingsGoals()}
        budget={loadBudget()}
        onBack={() => window.history.back()}
      />
    );
  if (page === "shopping") return <BuyingRoom items={items} budget={budget} goals={goals} onPurchase={onPurchase} />;
  if (page === "tasks") return <QuestCenter items={items} budget={budget} goals={goals} />;
  const title = nav.find((i) => i.key === page)?.label;
  return (
    <article className="panel workspace-card">
      <div className="workspace-icon">✅</div>
      <h2>{title}</h2>
      <p>
        目前收入 {money(income)}、支出 {money(expenses)}、剩餘預算{" "}
        {money(remaining)}。此頁面已連接即時財務資料。
      </p>
    </article>
  );
}
