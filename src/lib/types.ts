export const BANKS = ["Revolut", "AIB", "Other"] as const;
export type Bank = (typeof BANKS)[number];

export const CATEGORY_NAMES = [
  "Groceries",
  "Dining",
  "Subscriptions",
  "Transport",
  "Utilities",
  "Shopping",
  "Health",
  "Entertainment",
  "Housing",
  "Other",
  "Income",
  "Transfers",
] as const;

/** Built-in categories plus any short category created by the local AI. */
export type Category = string;

export type TransactionSource = "bank" | "import";

export interface Transaction {
  id: string;
  date: string;
  merchant: string;
  description: string;
  amount: number;
  currency: "EUR";
  category: Category;
  /** Short labels assigned by the local AI categoriser. */
  tags?: string[];
  bank: Bank;
  /** The institution name exactly as Enable Banking returned it. */
  bankName?: string;
  source: TransactionSource;
}

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  category: Category;
}

export type GoalDraft = Omit<Goal, "id">;

export interface Subscription {
  id: string;
  merchant: string;
  bank: Bank;
  amount: number;
  annualAmount: number;
  lastCharge: string;
  nextCharge: string;
  occurrences: number;
  priceStable: boolean;
}

export type InsightTone = "warning" | "opportunity" | "info";

export interface FinancialInsight {
  id: string;
  tone: InsightTone;
  title: string;
  description: string;
  amount?: number;
}

export interface ParsedRow {
  date: string;
  merchant: string;
  description: string;
  amount: number;
  currency: "EUR";
  category: Category;
  bank: Bank;
}

export interface ImportResult {
  bank: Bank;
  format: "Revolut" | "AIB" | "Generic";
  rows: ParsedRow[];
  skipped: number;
  warnings: string[];
  columns: string[];
}

export interface CategoryTotal {
  category: Category;
  total: number;
  share: number;
  count: number;
}

export interface MonthStats {
  monthKey: string;
  expenses: number;
  income: number;
  net: number;
  transactionCount: number;
  categoryTotals: CategoryTotal[];
  topCategory: CategoryTotal | null;
  topDiscretionary: CategoryTotal | null;
  biggestExpense: Transaction | null;
  dailyAverage: number;
  savingsRate: number;
}

export interface DuplicateGroup {
  id: string;
  merchant: string;
  amount: number;
  dates: string[];
  total: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export type RecurringKind = "income" | "expense";
export type RecurringPeriodUnit = "days" | "weeks" | "months";

export interface RecurringEntry {
  id: string;
  kind: RecurringKind;
  name: string;
  amount: number;
  periodCount: number;
  periodUnit: RecurringPeriodUnit;
  startDate: string;
  endDate: string | null;
  category: Category;
  transactionId: string | null;
  createdAt: string;
}

export type RecurringDraft = Omit<RecurringEntry, "id" | "createdAt">;
