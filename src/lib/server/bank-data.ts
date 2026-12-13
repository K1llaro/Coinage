import { createHash } from "node:crypto";
import type { BankAccount, BankDataResponse } from "@/lib/bank-types";
import type { Bank, Transaction } from "@/lib/types";
import { categorizeMerchant } from "@/lib/import";
import { toISODate } from "@/lib/utils";
import {
  EnableBankingError,
  getAllTransactions,
  getAccountBalances,
  getAccountDetails,
  type EbCredentials,
  type RawBalancesResponse,
  type RawSessionAccount,
  type RawTransaction,
} from "./enable-banking";
import type { StoredCache, Vault } from "./vault";

const CACHE_TTL_MS = 10 * 60_000;
const HISTORY_DAYS = 365;
const TRANSACTION_WINDOW_DAYS = 30;

function institutionToBank(name: string): Bank {
  if (/revolut/i.test(name)) return "Revolut";
  if (/\baib\b|allied irish/i.test(name)) return "AIB";
  return "Other";
}

function cleanText(value: unknown, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned || fallback;
}

function shortHash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 18);
}

function balanceValue(payload: RawBalancesResponse | null): number | null {
  if (!payload || !Array.isArray(payload.balances)) return null;
  const preferred = ["CLBD", "ITBD", "CLAV", "XPCD"];
  const ordered = [...payload.balances].sort((a, b) => {
    const aIndex = preferred.indexOf(String(a.balance_type ?? ""));
    const bIndex = preferred.indexOf(String(b.balance_type ?? ""));
    return (aIndex === -1 ? 99 : aIndex) - (bIndex === -1 ? 99 : bIndex);
  });
  for (const balance of ordered) {
    const amount = Number(balance.balance_amount?.amount);
    if (Number.isFinite(amount)) return amount;
  }
  return null;
}

export function accountFromSession(
  raw: RawSessionAccount | string,
  institution: string,
): BankAccount | null {
  if (typeof raw === "string") {
    if (!raw.trim()) return null;
    return {
      id: raw,
      name: "Bank account",
      iban: null,
      currency: "EUR",
      balance: null,
      institution,
    };
  }

  if (!raw || typeof raw !== "object" || typeof raw.uid !== "string") return null;
  const iban = cleanText(raw.account_id?.iban) || null;
  const name =
    cleanText(raw.name) ||
    cleanText(raw.product) ||
    (iban ? `Account ••${iban.slice(-4)}` : "Bank account");

  return {
    id: raw.uid,
    name,
    iban,
    currency: cleanText(raw.currency, "EUR").toUpperCase(),
    balance: null,
    institution,
  };
}

export function normalizeTransaction(
  raw: RawTransaction,
  account: BankAccount,
  institution: string,
): Transaction | null {
  const rawAmount = Number(raw.transaction_amount?.amount);
  if (!Number.isFinite(rawAmount) || rawAmount === 0) return null;

  const indicator = cleanText(raw.credit_debit_indicator).toUpperCase();
  const amount =
    indicator === "DBIT"
      ? -Math.abs(rawAmount)
      : indicator === "CRDT"
        ? Math.abs(rawAmount)
        : rawAmount;

  const date = cleanText(
    raw.booking_date || raw.value_date || raw.transaction_date,
  ).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  const remittance = Array.isArray(raw.remittance_information)
    ? raw.remittance_information.join(" ")
    : raw.remittance_information;
  const party = amount < 0 ? raw.creditor?.name : raw.debtor?.name;
  const merchant = cleanText(
    party || remittance || raw.reference_number,
    "Bank transaction",
  ).slice(0, 90);
  const description = cleanText(
    remittance || raw.reference_number || merchant,
    merchant,
  ).slice(0, 180);

  const reference =
    cleanText(raw.entry_reference) ||
    `${date}|${amount.toFixed(2)}|${description}|${raw.status ?? ""}`;

  return {
    id: `eb-${shortHash(`${account.id}|${reference}`)}`,
    date,
    merchant,
    description,
    amount: Math.round(amount * 100) / 100,
    currency: "EUR",
    category: categorizeMerchant(`${merchant} ${description}`, amount),
    bank: institutionToBank(institution),
    bankName: institution,
    source: "bank",
  };
}

function historyRange(): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to.getTime() - HISTORY_DAYS * 86_400_000);
  return { from: toISODate(from), to: toISODate(to) };
}

interface TransactionHistory {
  rows: RawTransaction[];
  /** False when the bank exposes only recent history (for example AIB). */
  complete: boolean;
}

async function getAllTransactionsInWindows(
  credentials: EbCredentials,
  accountId: string,
  from: string,
  to: string,
): Promise<TransactionHistory> {
  const rows: RawTransaction[] = [];
  const overallStart = new Date(`${from}T12:00:00`);
  let end = new Date(`${to}T12:00:00`);

  while (end >= overallStart) {
    const start = new Date(end);
    start.setDate(start.getDate() - TRANSACTION_WINDOW_DAYS);
    if (start < overallStart) start.setTime(overallStart.getTime());

    try {
      rows.push(
        ...(await getAllTransactions(
          credentials,
          accountId,
          toISODate(start),
          toISODate(end),
        )),
      );
    } catch (error) {
      // AIB exposes only recent history. Keep the windows that worked and
      // let the cached older transactions fill the gap.
      if (error instanceof EnableBankingError && error.status === 400) {
        return { rows, complete: false };
      }
      throw error;
    }

    if (start.getTime() <= overallStart.getTime()) break;
    end = new Date(start);
    end.setDate(end.getDate() - 1);
  }

  return { rows, complete: true };
}

async function getTransactionHistory(
  credentials: EbCredentials,
  accountId: string,
  from: string,
  to: string,
): Promise<TransactionHistory> {
  try {
    return { rows: await getAllTransactions(credentials, accountId, from, to), complete: true };
  } catch (error) {
    // AIB (and some other ASPSPs) reject long transaction ranges with a 400.
    // Fall back to 30-day windows so the available history can still load.
    if (!(error instanceof EnableBankingError) || error.status !== 400) throw error;
    return getAllTransactionsInWindows(credentials, accountId, from, to);
  }
}

export function cacheIsFresh(cache: StoredCache | undefined): boolean {
  if (!cache?.fetchedAt) return false;
  const fetched = new Date(cache.fetchedAt).getTime();
  return Number.isFinite(fetched) && Date.now() - fetched < CACHE_TTL_MS;
}

function uniqueNames(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const name = value.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }
  return result;
}

export async function loadBankData(
  vault: Vault,
  options: { force?: boolean } = {},
): Promise<{ data: BankDataResponse; cache: StoredCache }> {
  const credentials = vault.credentials;
  const sessions = vault.sessions ?? [];

  if (!credentials) throw new Error("Enable Banking credentials are not configured.");
  if (sessions.length === 0) throw new Error("No bank is connected yet.");

  const activeSessions = sessions.filter(
    (session) => new Date(session.accessValidUntil).getTime() >= Date.now(),
  );
  if (activeSessions.length === 0) {
    throw new Error("Bank consent has expired. Reconnect the bank to continue.");
  }

  const everySessionIsActive = activeSessions.length === sessions.length;
  if (
    !options.force &&
    everySessionIsActive &&
    cacheIsFresh(vault.cache) &&
    vault.cache
  ) {
    return { data: cacheToResponse(vault.cache), cache: vault.cache };
  }

  const credentialsForApi: EbCredentials = {
    appId: credentials.appId,
    privateKey: credentials.privateKey,
  };
  const { from, to } = historyRange();
  const accounts: BankAccount[] = [];
  const institutions: string[] = [];
  const transactions = new Map<string, Transaction>();

  for (const session of activeSessions) {
    const institution = session.aspspName;
    institutions.push(institution);

    for (const storedAccount of session.accounts) {
      let details: Awaited<ReturnType<typeof getAccountDetails>> | null = null;
      let balances: RawBalancesResponse | null = null;

      try {
        details = await getAccountDetails(credentialsForApi, storedAccount.id);
      } catch {
        // Some banks do not expose account details; the session data is enough.
      }

      try {
        balances = await getAccountBalances(credentialsForApi, storedAccount.id);
      } catch {
        // A balance failure must not hide the transactions.
      }

      const iban =
        cleanText(details?.account_id?.iban) || storedAccount.iban || null;
      const account: BankAccount = {
        id: storedAccount.id,
        name:
          cleanText(details?.name) ||
          cleanText(details?.product) ||
          storedAccount.name ||
          (iban ? `Account ••${iban.slice(-4)}` : "Bank account"),
        iban,
        currency:
          cleanText(details?.currency).toUpperCase() ||
          storedAccount.currency ||
          "EUR",
        balance: balanceValue(balances),
        institution,
      };
      accounts.push(account);

      const history = await getTransactionHistory(
        credentialsForApi,
        storedAccount.id,
        from,
        to,
      );
      if (!history.complete) {
        // Keep older local history when the ASPSP only returns a short window.
        for (const cached of vault.cache?.transactions ?? []) {
          if (cached.bankName === institution) {
            transactions.set(cached.id, cached);
          }
        }
      }
      for (const row of history.rows) {
        const transaction = normalizeTransaction(row, account, institution);
        if (transaction) transactions.set(transaction.id, transaction);
      }
    }
  }

  const cache: StoredCache = {
    fetchedAt: new Date().toISOString(),
    institutions: uniqueNames(institutions),
    accounts,
    transactions: Array.from(transactions.values()).sort((a, b) =>
      b.date.localeCompare(a.date),
    ),
  };

  return { data: cacheToResponse(cache), cache };
}

export function cacheToResponse(cache: StoredCache): BankDataResponse {
  const institutions = uniqueNames(cache.institutions ?? []);
  return {
    accounts: cache.accounts,
    transactions: cache.transactions,
    lastSync: cache.fetchedAt,
    institution: institutions.join(" · "),
    institutions,
  };
}
