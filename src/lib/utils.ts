import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Transaction } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(
  value: number,
  options: { decimals?: number; signed?: boolean; compact?: boolean } = {},
) {
  const { decimals = 2, signed = false, compact = false } = options;
  const formatter = new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
    notation: compact ? "compact" : "standard",
    minimumFractionDigits: compact ? 0 : decimals,
    maximumFractionDigits: compact ? 1 : decimals,
  });

  const absolute = formatter.format(Math.abs(value));
  if (value < 0) return `−${absolute}`;
  if (signed && value > 0) return `+${absolute}`;
  return absolute;
}

export function formatNumber(value: number, decimals = 0) {
  return new Intl.NumberFormat("en-IE", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercent(value: number, decimals = 0) {
  return `${value > 0 ? "+" : ""}${value.toFixed(decimals)}%`;
}

export function parseISODate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function monthKeyOf(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 7);
  return `${value.getFullYear()}-${`${value.getMonth() + 1}`.padStart(2, "0")}`;
}

export function currentMonthKey(reference = new Date()): string {
  return monthKeyOf(reference);
}

export function addMonthsToKey(key: string, delta: number): string {
  const [year, month] = key.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return monthKeyOf(date);
}

export function monthLabel(key: string, style: "long" | "short" = "long"): string {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return "";
  return new Intl.DateTimeFormat("en-IE", {
    month: style,
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
}

export function daysInMonthKey(key: string): number {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return 30;
  return new Date(year, month, 0).getDate();
}

export function formatDate(value: string, style: "short" | "long" | "day" = "short"): string {
  const date = parseISODate(value);
  if (style === "day") {
    return new Intl.DateTimeFormat("en-IE", { weekday: "short" }).format(date);
  }
  if (style === "long") {
    return new Intl.DateTimeFormat("en-IE", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  }
  return new Intl.DateTimeFormat("en-IE", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function relativeDayLabel(value: string, reference = new Date()): string {
  const date = parseISODate(value);
  const today = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const diff = Math.round((today.getTime() - date.getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff > 1 && diff < 7) return formatDate(value, "day");
  return formatDate(value, "short");
}

export function getAvailableMonths(transactions: Transaction[]): string[] {
  const unique = new Set(transactions.map((transaction) => monthKeyOf(transaction.date)));
  return Array.from(unique).sort().reverse();
}

/**
 * Picks the month that best represents the transaction history. If the current
 * month has barely started, the last fully populated month is a better landing view.
 */
export function getDefaultMonth(transactions: Transaction[]): string {
  const counts = new Map<string, number>();
  for (const transaction of transactions) {
    if (transaction.category === "Income" || transaction.category === "Transfers") continue;
    const key = monthKeyOf(transaction.date);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  let best = "";
  let bestCount = -1;
  for (const [key, count] of counts) {
    if (count > bestCount) {
      best = key;
      bestCount = count;
    }
  }
  return best || currentMonthKey();
}

export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

export function parseAmount(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (raw === null || raw === undefined) return null;
  let value = String(raw).trim();
  if (!value) return null;

  const isNegative = /^\(.*\)$/.test(value) || value.startsWith("-");
  value = value
    .replace(/[()]/g, "")
    .replace(/[€£$,\s]/g, "")
    .replace(/[^\d.-]/g, "");
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return isNegative ? -Math.abs(num) : num;
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export function downloadTextFile(filename: string, content: string, mime = "text/csv") {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function transactionKey(
  transaction: Pick<Transaction, "date" | "merchant" | "amount" | "bank">,
): string {
  return `${transaction.date}|${transaction.merchant.toLowerCase().trim()}|${transaction.amount.toFixed(2)}|${transaction.bank}`;
}

export function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
