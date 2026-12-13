import type {
  RecurringDraft,
  RecurringEntry,
  RecurringKind,
  RecurringPeriodUnit,
} from "./types";
import { formatDate, roundCurrency, toISODate } from "./utils";

export const RECURRING_PERIOD_PRESETS = [
  { value: "weekly", label: "Every week", count: 1, unit: "weeks" },
  { value: "fortnightly", label: "Every 2 weeks", count: 2, unit: "weeks" },
  { value: "monthly", label: "Every month", count: 1, unit: "months" },
  { value: "quarterly", label: "Every 3 months", count: 3, unit: "months" },
  { value: "yearly", label: "Every year", count: 12, unit: "months" },
  { value: "custom", label: "Custom interval", count: 1, unit: "days" },
] as const;

export type RecurringPreset = (typeof RECURRING_PERIOD_PRESETS)[number]["value"];

export const RECURRING_KIND_LABELS: Record<RecurringKind, string> = {
  income: "Income",
  expense: "Required spending",
};

export const RECURRING_UNIT_LABELS: Record<RecurringPeriodUnit, string> = {
  days: "days",
  weeks: "weeks",
  months: "months",
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanPeriodUnit(value: unknown): RecurringPeriodUnit | null {
  const normalized = String(value ?? "").toLowerCase().replace(/s$/, "");
  if (normalized === "day") return "days";
  if (normalized === "week") return "weeks";
  if (normalized === "month") return "months";
  return null;
}

export function normalizeRecurringDraft(value: unknown): RecurringDraft | null {
  const source = asRecord(value);
  const kind: RecurringKind | null =
    source.kind === "income" || source.kind === "expense" ? source.kind : null;
  if (!kind) return null;

  const name = cleanText(source.name, 80);
  const amount = Number(source.amount);
  if (!name || !Number.isFinite(amount) || amount <= 0) return null;

  const periodUnit = cleanPeriodUnit(source.periodUnit);
  const rawCount = Number(source.periodCount);
  const periodCount =
    Number.isFinite(rawCount) && rawCount > 0
      ? Math.min(365, Math.floor(rawCount))
      : 1;
  if (!periodUnit) return null;

  const startDate = isIsoDate(String(source.startDate ?? ""))
    ? String(source.startDate)
    : toISODate(new Date());
  const rawEndDate = cleanText(source.endDate, 10);
  const endDate =
    isIsoDate(rawEndDate) && rawEndDate >= startDate ? rawEndDate : null;
  const category =
    cleanText(source.category, 60) || (kind === "income" ? "Income" : "Other");
  const rawTransactionId = cleanText(source.transactionId, 140);
  const transactionId =
    rawTransactionId &&
    !["null", "undefined", "none", "__none__"].includes(
      rawTransactionId.toLowerCase(),
    )
      ? rawTransactionId
      : null;

  return {
    kind,
    name,
    amount: roundCurrency(amount),
    periodCount,
    periodUnit,
    startDate,
    endDate,
    category,
    transactionId,
  };
}

export function sanitizeRecurringEntry(value: unknown): RecurringEntry | null {
  const source = asRecord(value);
  const draft = normalizeRecurringDraft(source);
  if (!draft) return null;
  return {
    ...draft,
    id: cleanText(source.id, 100) || `rec-${Date.now().toString(36)}`,
    createdAt:
      typeof source.createdAt === "string" && source.createdAt
        ? source.createdAt
        : new Date().toISOString(),
  };
}

export function sanitizeRecurringList(value: unknown): RecurringEntry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value
    .map(sanitizeRecurringEntry)
    .filter((entry): entry is RecurringEntry => Boolean(entry))
    .filter((entry) => {
      if (seen.has(entry.id)) return false;
      seen.add(entry.id);
      return true;
    });
}

export function presetFor(
  entry: Pick<RecurringDraft, "periodCount" | "periodUnit"> | null,
): RecurringPreset {
  if (!entry) return "monthly";
  const match = RECURRING_PERIOD_PRESETS.find(
    (preset) =>
      preset.value !== "custom" &&
      preset.count === entry.periodCount &&
      preset.unit === entry.periodUnit,
  );
  return match?.value ?? "custom";
}

export function periodLabel(
  entry: Pick<RecurringDraft, "periodCount" | "periodUnit">,
): string {
  const { periodCount, periodUnit } = entry;
  if (periodCount === 1) {
    return periodUnit === "days"
      ? "Every day"
      : periodUnit === "weeks"
        ? "Every week"
        : "Every month";
  }
  return `Every ${periodCount} ${periodUnit}`;
}

export function monthlyEquivalent(
  entry: Pick<RecurringDraft, "amount" | "periodCount" | "periodUnit">,
): number {
  const perMonth =
    entry.periodUnit === "months"
      ? entry.amount / entry.periodCount
      : entry.periodUnit === "weeks"
        ? (entry.amount * (52 / 12)) / entry.periodCount
        : (entry.amount * (365.25 / 12)) / entry.periodCount;
  return roundCurrency(perMonth);
}

export function annualEquivalent(
  entry: Pick<RecurringDraft, "amount" | "periodCount" | "periodUnit">,
): number {
  return roundCurrency(monthlyEquivalent(entry) * 12);
}

export function isRecurringActive(
  entry: Pick<RecurringDraft, "startDate" | "endDate">,
  date = toISODate(new Date()),
): boolean {
  return entry.startDate <= date && (!entry.endDate || entry.endDate >= date);
}

function dateFromIso(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

function monthOccurrence(start: Date, months: number): Date {
  const base = new Date(start.getFullYear(), start.getMonth() + months, 1);
  const day = Math.min(
    start.getDate(),
    new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate(),
  );
  return new Date(base.getFullYear(), base.getMonth(), day);
}

export function nextOccurrence(
  entry: Pick<RecurringDraft, "periodCount" | "periodUnit" | "startDate" | "endDate">,
  from = toISODate(new Date()),
): string | null {
  if (entry.endDate && entry.endDate < from) return null;
  if (entry.startDate >= from) return entry.startDate;

  const start = dateFromIso(entry.startDate);
  let candidate: Date;

  if (entry.periodUnit === "months") {
    let index = 0;
    candidate = start;
    while (toISODate(candidate) < from) {
      index += 1;
      if (index > 10_000) return null;
      candidate = monthOccurrence(start, index * entry.periodCount);
    }
  } else {
    const stepDays =
      entry.periodCount * (entry.periodUnit === "weeks" ? 7 : 1);
    const reference = dateFromIso(from);
    const elapsedDays = Math.max(
      0,
      Math.ceil(
        (reference.getTime() - start.getTime()) / (24 * 60 * 60 * 1000),
      ),
    );
    candidate = new Date(start);
    candidate.setDate(
      candidate.getDate() + Math.ceil(elapsedDays / stepDays) * stepDays,
    );
  }

  const next = toISODate(candidate);
  if (entry.endDate && next > entry.endDate) return null;
  return next;
}

export function durationLabel(
  entry: Pick<RecurringDraft, "endDate">,
): string {
  return entry.endDate ? `Until ${formatDate(entry.endDate, "long")}` : "Ongoing";
}

export function recurringSummary(
  entries: RecurringEntry[],
  reference = toISODate(new Date()),
) {
  const active = entries.filter((entry) => isRecurringActive(entry, reference));
  const income = roundCurrency(
    active
      .filter((entry) => entry.kind === "income")
      .reduce((sum, entry) => sum + monthlyEquivalent(entry), 0),
  );
  const expenses = roundCurrency(
    active
      .filter((entry) => entry.kind === "expense")
      .reduce((sum, entry) => sum + monthlyEquivalent(entry), 0),
  );
  return {
    income,
    expenses,
    leftover: roundCurrency(income - expenses),
    annualIncome: roundCurrency(income * 12),
    annualExpenses: roundCurrency(expenses * 12),
    activeCount: active.length,
  };
}
