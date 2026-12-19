export type TransactionType = 'income' | 'expense' | 'transfer'
export type Transaction = { id: string; type: TransactionType; name: string; amount: number; category: string; date: string; note: string }
export const categories = ['餐飲', '交通', '購物', '居家', '娛樂', '薪資', '其他']
export type TransactionInput = Omit<Transaction, 'id'>
export type CategoryBudget = { category: string; amount: number }
export type BudgetSettings = { monthlyTotal: number; categories: CategoryBudget[] }
export type SavingsEntry = { id: string; amount: number; date: string; note: string }
export type SavingsGoal = { id: string; name: string; targetAmount: number; savedAmount: number; targetDate: string; description: string; entries: SavingsEntry[]; milestones: number[] }
