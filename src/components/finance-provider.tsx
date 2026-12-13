"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { BankConnectionStatus, BankDataResponse } from "@/lib/bank-types";
import {
  CATEGORY_NAMES,
  type Category,
  type Goal,
  type GoalDraft,
  type ParsedRow,
  type RecurringDraft,
  type RecurringEntry,
  type Transaction,
} from "@/lib/types";
import {
  currentMonthKey,
  getAvailableMonths,
  getDefaultMonth,
  roundCurrency,
  transactionKey,
} from "@/lib/utils";
import {
  sanitizeRecurringEntry,
  sanitizeRecurringList,
} from "@/lib/recurring";

const GOALS_KEY = "centuro.goals.v2";
const IMPORTS_KEY = "centuro.imports.v2";
const OVERRIDES_KEY = "centuro.categories.v2";
const AI_ANALYSES_KEY = "centuro.ai.analyses.v1";
const AI_MAX_PARALLEL = 5;
const AI_AUTO_KEY = "centuro.ai.auto.v1";
const RECURRING_KEY = "centuro.recurring.v1";
const LEGACY_STORE_KEY = "centuro.store.v2";

const LEGACY_STORAGE_KEYS: ReadonlyArray<readonly [string, string]> = [
  [GOALS_KEY, "coinage.goals.v2"],
  [IMPORTS_KEY, "coinage.imports.v2"],
  [OVERRIDES_KEY, "coinage.categories.v2"],
  [AI_ANALYSES_KEY, "coinage.ai.analyses.v1"],
  [AI_AUTO_KEY, "coinage.ai.auto.v1"],
  [RECURRING_KEY, "coinage.recurring.v1"],
  [LEGACY_STORE_KEY, "coinage.store.v2"],
  ["centuro.theme", "coinage.theme"],
];

const PROFILE = {
  name: "This PC",
  firstName: "",
  email: "No account needed",
  city: "Data on this computer",
  plan: "Local app",
} as const;

const EMPTY_CONNECTION: BankConnectionStatus = {
  configured: false,
  connected: false,
  needsReauth: false,
  institution: null,
  institutions: [],
  connections: [],
  accounts: [],
  lastSync: null,
  country: null,
  redirectUrl: null,
  aiConfigured: false,
  aiModel: null,
};

interface LegacyStore {
  transactions?: Transaction[];
  goals?: unknown;
}

interface AiAnalysis {
  category: string;
  tags: string[];
  confidence: number;
  analyzedAt: string;
}

interface FinanceContextValue {
  ready: boolean;
  transactions: Transaction[];
  budget: number;
  goals: Goal[];
  recurring: RecurringEntry[];
  selectedMonth: string;
  months: string[];
  profile: typeof PROFILE;
  connection: BankConnectionStatus;
  connectionError: string | null;
  syncing: boolean;
  aiConfigured: boolean;
  aiModel: string | null;
  aiAutoAnalyze: boolean;
  aiAnalyzing: boolean;
  aiError: string | null;
  aiAnalyzedCount: number;
  aiPending: number;
  setAiAutoAnalyze: (enabled: boolean) => void;
  analyzeWithAi: () => Promise<number>;
  setSelectedMonth: (month: string) => void;
  addTransactions: (rows: ParsedRow[]) => { added: number; duplicates: number };
  updateTransactionCategory: (id: string, category: Category) => void;
  addGoal: (goal: GoalDraft) => void;
  updateGoal: (id: string, goal: GoalDraft) => void;
  deleteGoal: (id: string) => void;
  addRecurring: (draft: RecurringDraft) => RecurringEntry | null;
  updateRecurring: (id: string, draft: RecurringDraft) => void;
  deleteRecurring: (id: string) => void;
  syncBank: () => Promise<boolean>;
  refreshConnection: () => Promise<BankConnectionStatus>;
  disconnectBank: (institution?: string) => Promise<void>;
  removeCredentials: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The session still works when storage is blocked or full.
  }
}

function isCategory(value: unknown): value is Category {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= 60
  );
}

function sanitizeAiAnalyses(raw: unknown): Record<string, AiAnalysis> {
  if (!raw || typeof raw !== "object") return {};
  const analyses: Record<string, AiAnalysis> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!id || !value || typeof value !== "object") continue;
    const candidate = value as Partial<AiAnalysis>;
    if (!isCategory(candidate.category)) continue;
    const tags = Array.isArray(candidate.tags)
      ? Array.from(
          new Set(
            candidate.tags
              .filter((tag): tag is string => typeof tag === "string")
              .map((tag) => tag.trim().slice(0, 24))
              .filter(Boolean),
          ),
        ).slice(0, 3)
      : [];
    analyses[id] = {
      category: candidate.category.trim().slice(0, 32),
      tags,
      confidence:
        typeof candidate.confidence === "number" && Number.isFinite(candidate.confidence)
          ? Math.max(0, Math.min(1, candidate.confidence))
          : 0.5,
      analyzedAt:
        typeof candidate.analyzedAt === "string"
          ? candidate.analyzedAt
          : new Date().toISOString(),
    };
  }
  return analyses;
}

function sanitizeGoals(raw: unknown): Goal[] {
  if (!Array.isArray(raw)) return [];
  const goals: Goal[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Partial<Goal>;
    if (
      typeof candidate.id !== "string" ||
      typeof candidate.name !== "string" ||
      !candidate.name.trim() ||
      typeof candidate.targetAmount !== "number" ||
      !Number.isFinite(candidate.targetAmount) ||
      candidate.targetAmount <= 0 ||
      !isCategory(candidate.category)
    ) {
      continue;
    }
    goals.push({
      id: candidate.id,
      name: candidate.name.trim().slice(0, 60),
      targetAmount: candidate.targetAmount,
      savedAmount:
        typeof candidate.savedAmount === "number" && Number.isFinite(candidate.savedAmount)
          ? Math.max(0, candidate.savedAmount)
          : 0,
      category: candidate.category,
    });
  }
  return goals;
}

function sanitizeImports(raw: unknown): Transaction[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (transaction): transaction is Transaction =>
      Boolean(transaction) &&
      typeof transaction.id === "string" &&
      typeof transaction.date === "string" &&
      typeof transaction.merchant === "string" &&
      typeof transaction.description === "string" &&
      typeof transaction.amount === "number" &&
      typeof transaction.category === "string" &&
      isCategory(transaction.category) &&
      (transaction.bank === "Revolut" ||
        transaction.bank === "AIB" ||
        transaction.bank === "Other"),
  );
}

function sanitizeOverrides(raw: unknown): Record<string, Category> {
  if (!raw || typeof raw !== "object") return {};
  const overrides: Record<string, Category> = {};
  for (const [id, category] of Object.entries(raw as Record<string, unknown>)) {
    if (isCategory(category)) overrides[id] = category;
  }
  return overrides;
}

function migrateLegacyStorage() {
  try {
    for (const [currentKey, legacyKey] of LEGACY_STORAGE_KEYS) {
      if (window.localStorage.getItem(currentKey) !== null) continue;
      const value = window.localStorage.getItem(legacyKey);
      if (value !== null) window.localStorage.setItem(currentKey, value);
    }
  } catch {
    // Storage may be blocked; the app can still run for this session.
  }
}

function readLegacy(): { goals: Goal[]; imports: Transaction[] } {
  const legacy = readJson<LegacyStore>(LEGACY_STORE_KEY);
  return {
    goals: sanitizeGoals(legacy?.goals),
    imports: sanitizeImports(legacy?.transactions?.filter((item) => item.source === "import")),
  };
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [bankTransactions, setBankTransactions] = useState<Transaction[]>([]);
  const [imported, setImported] = useState<Transaction[]>([]);
  const [overrides, setOverrides] = useState<Record<string, Category>>({});
  const [goals, setGoals] = useState<Goal[]>([]);
  const [recurring, setRecurring] = useState<RecurringEntry[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey());
  const [connection, setConnection] = useState<BankConnectionStatus>(EMPTY_CONNECTION);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [aiAnalyses, setAiAnalyses] = useState<Record<string, AiAnalysis>>({});
  const [aiAutoAnalyze, setAiAutoAnalyzeState] = useState(false);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const initialized = useRef(false);
  const monthInitialized = useRef(false);
  const aiRequestStarts = useRef<number[]>([]);

  const fetchStatus = useCallback(async (): Promise<BankConnectionStatus> => {
    const response = await fetch("/api/status", { cache: "no-store" });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(payload.error || "Could not read the local connection status.");
    }
    return (await response.json()) as BankConnectionStatus;
  }, []);

  const loadData = useCallback(async (force = false) => {
    const response = await fetch(`/api/bank/data${force ? "?refresh=1" : ""}`, {
      cache: "no-store",
    });

    if (response.status === 401) {
      setConnection((previous) => ({
        ...previous,
        connected: false,
        needsReauth: true,
      }));
      return false;
    }

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(payload.error || "Could not load bank data.");
    }

    const data = (await response.json()) as BankDataResponse;
    setBankTransactions(data.transactions);
    if (!monthInitialized.current && data.transactions.length > 0) {
      monthInitialized.current = true;
      setSelectedMonth(getDefaultMonth(data.transactions));
    }
    setConnection((previous) => ({
      ...previous,
      configured: true,
      connected: true,
      needsReauth: false,
      institution: data.institution,
      institutions:
        data.institutions ??
        (data.institution ? [data.institution] : []),
      accounts: data.accounts,
      lastSync: data.lastSync,
    }));
    return true;
  }, []);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    migrateLegacyStorage();
    const legacy = readLegacy();
    const storedGoals = sanitizeGoals(readJson(GOALS_KEY) ?? legacy.goals);
    const storedImports = sanitizeImports(readJson(IMPORTS_KEY) ?? legacy.imports);
    const storedOverrides = sanitizeOverrides(readJson(OVERRIDES_KEY));
    const storedAi = sanitizeAiAnalyses(readJson(AI_ANALYSES_KEY));
    const storedRecurring = sanitizeRecurringList(readJson(RECURRING_KEY));
    const storedAuto = readJson<boolean>(AI_AUTO_KEY) === true;

    setGoals(storedGoals);
    setImported(storedImports);
    setOverrides(storedOverrides);
    setAiAnalyses(storedAi);
    setRecurring(storedRecurring);
    setAiAutoAnalyzeState(storedAuto);
    writeJson(GOALS_KEY, storedGoals);
    writeJson(IMPORTS_KEY, storedImports);
    writeJson(RECURRING_KEY, storedRecurring);

    const bootstrap = async () => {
      try {
        const status = await fetchStatus();
        setConnection(status);
        if (status.connected) {
          await loadData(false).catch((error: unknown) => {
            setConnectionError(
              error instanceof Error ? error.message : "Could not load bank data.",
            );
          });
        }
      } catch (error) {
        setConnectionError(
          error instanceof Error ? error.message : "Could not reach the local server.",
        );
      } finally {
        setReady(true);
      }
    };

    void bootstrap();
  }, [fetchStatus, loadData]);

  const transactions = useMemo(() => {
    const merged = new Map<string, Transaction>();
    for (const transaction of [...bankTransactions, ...imported]) {
      if (merged.has(transaction.id)) continue;
      const analysis = aiAnalyses[transaction.id];
      const category =
        overrides[transaction.id] ?? analysis?.category ?? transaction.category;
      merged.set(transaction.id, {
        ...transaction,
        category,
        ...(analysis?.tags.length ? { tags: analysis.tags } : {}),
      });
    }
    return Array.from(merged.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [bankTransactions, imported, overrides, aiAnalyses]);

  const aiAnalyzedCount = useMemo(
    () => transactions.filter((transaction) => aiAnalyses[transaction.id]).length,
    [transactions, aiAnalyses],
  );
  const aiPending = Math.max(0, transactions.length - aiAnalyzedCount);

  const months = useMemo(() => {
    const available = getAvailableMonths(transactions);
    return available.length > 0 ? available : [currentMonthKey()];
  }, [transactions]);

  const budget = useMemo(() => {
    const income = transactions
      .filter(
        (transaction) =>
          transaction.date.startsWith(selectedMonth) &&
          transaction.amount > 0 &&
          transaction.category !== "Transfers",
      )
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    return roundCurrency(income);
  }, [transactions, selectedMonth]);

  const addTransactions = useCallback(
    (rows: ParsedRow[]) => {
      const seen = new Set(transactions.map((transaction) => transactionKey(transaction)));
      const incoming: Transaction[] = [];
      let duplicates = 0;

      for (const row of rows) {
        const key = transactionKey(row);
        if (seen.has(key)) {
          duplicates += 1;
          continue;
        }
        seen.add(key);
        incoming.push({
          ...row,
          id: `import-${Date.now().toString(36)}-${incoming.length}-${Math.random()
            .toString(36)
            .slice(2, 6)}`,
          source: "import",
        });
      }

      if (incoming.length > 0) {
        setImported((previous) => {
          const next = [...incoming, ...previous];
          writeJson(IMPORTS_KEY, next);
          return next;
        });
      }

      return { added: incoming.length, duplicates };
    },
    [transactions],
  );

  const updateTransactionCategory = useCallback((id: string, category: Category) => {
    setOverrides((previous) => {
      const next = { ...previous, [id]: category };
      writeJson(OVERRIDES_KEY, next);
      return next;
    });
  }, []);

  const addGoal = useCallback((draft: GoalDraft) => {
    setGoals((previous) => {
      const goal: Goal = {
        ...draft,
        name: draft.name.trim().slice(0, 60) || "Untitled goal",
        targetAmount: Math.max(1, draft.targetAmount),
        savedAmount: Math.max(0, Math.min(draft.savedAmount, draft.targetAmount)),
        id: `goal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      };
      const next = [...previous, goal];
      writeJson(GOALS_KEY, next);
      return next;
    });
  }, []);

  const updateGoal = useCallback((id: string, draft: GoalDraft) => {
    setGoals((previous) => {
      const next = previous.map((goal) =>
        goal.id === id
          ? {
              ...goal,
              ...draft,
              name: draft.name.trim().slice(0, 60) || goal.name,
              targetAmount: Math.max(1, draft.targetAmount),
              savedAmount: Math.max(0, Math.min(draft.savedAmount, draft.targetAmount)),
            }
          : goal,
      );
      writeJson(GOALS_KEY, next);
      return next;
    });
  }, []);

  const deleteGoal = useCallback((id: string) => {
    setGoals((previous) => {
      const next = previous.filter((goal) => goal.id !== id);
      writeJson(GOALS_KEY, next);
      return next;
    });
  }, []);

  const addRecurring = useCallback((draft: RecurringDraft) => {
    const entry = sanitizeRecurringEntry({
      ...draft,
      id: `rec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    });
    if (!entry) return null;
    setRecurring((previous) => {
      const next = [entry, ...previous];
      writeJson(RECURRING_KEY, next);
      return next;
    });
    return entry;
  }, []);

  const updateRecurring = useCallback((id: string, draft: RecurringDraft) => {
    setRecurring((previous) => {
      const next = previous.map((entry) => {
        if (entry.id !== id) return entry;
        return (
          sanitizeRecurringEntry({
            ...draft,
            id: entry.id,
            createdAt: entry.createdAt,
          }) ?? entry
        );
      });
      writeJson(RECURRING_KEY, next);
      return next;
    });
  }, []);

  const deleteRecurring = useCallback((id: string) => {
    setRecurring((previous) => {
      const next = previous.filter((entry) => entry.id !== id);
      writeJson(RECURRING_KEY, next);
      return next;
    });
  }, []);

  const syncBank = useCallback(async () => {
    setSyncing(true);
    setConnectionError(null);
    try {
      return await loadData(true);
    } catch (error) {
      setConnectionError(
        error instanceof Error ? error.message : "Could not refresh bank data.",
      );
      return false;
    } finally {
      setSyncing(false);
    }
  }, [loadData]);

  const refreshConnection = useCallback(async () => {
    const status = await fetchStatus();
    setConnection(status);
    setConnectionError(null);
    if (status.connected) {
      await loadData(false).catch((error: unknown) => {
        setConnectionError(
          error instanceof Error ? error.message : "Could not load bank data.",
        );
      });
    }
    return status;
  }, [fetchStatus, loadData]);

  const disconnectBank = useCallback(
    async (institution?: string) => {
      const response = await fetch("/api/bank/disconnect", {
        method: "POST",
        ...(institution
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ institution }),
            }
          : {}),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(payload.error || "Could not disconnect the bank.");
      }

      const status = await fetchStatus();
      setConnection(status);
      if (status.connected) {
        await loadData(true).catch((error: unknown) => {
          setConnectionError(
            error instanceof Error ? error.message : "Could not load bank data.",
          );
        });
      } else {
        setBankTransactions([]);
      }
    },
    [fetchStatus, loadData],
  );

  const analyzeWithAi = useCallback(async (): Promise<number> => {
    if (!connection.aiConfigured) {
      setAiError("Connect a Gemini key in Setup before using AI analytics.");
      return 0;
    }
    if (aiAnalyzing) return 0;

    const pending = transactions.filter(
      (transaction) => !aiAnalyses[transaction.id],
    );
    if (pending.length === 0) return 0;

    setAiAnalyzing(true);
    setAiError(null);
    let filed = 0;
    try {
      const categories = Array.from(
        new Set([
          ...(CATEGORY_NAMES as readonly string[]),
          ...transactions.map((transaction) => transaction.category),
        ]),
      ).filter(Boolean);
      const tags = Array.from(
        new Set(
          transactions
            .flatMap((transaction) => transaction.tags ?? [])
            .map((tag) => tag.toLowerCase()),
        ),
      ).slice(0, 60);

      // Five batches in flight at most. The server queue also caps Gemini
      // starts at 15 per rolling minute, including calls from other batches.
      const batches: Transaction[][] = [];
      for (let offset = 0; offset < pending.length; offset += 25) {
        batches.push(pending.slice(offset, offset + 25));
      }

      const waitForAiSlot = async () => {
        for (;;) {
          const now = Date.now();
          aiRequestStarts.current = aiRequestStarts.current.filter(
            (startedAt) => now - startedAt < 60_000,
          );
          if (aiRequestStarts.current.length < 15) {
            aiRequestStarts.current.push(now);
            return;
          }
          await new Promise((resolve) =>
            setTimeout(
              resolve,
              60_000 - (now - aiRequestStarts.current[0]) + 50,
            ),
          );
        }
      };

      const analyzeBatch = async (batch: Transaction[]): Promise<number> => {
        await waitForAiSlot();
        const response = await fetch("/api/ai/categorize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            categories,
            tags,
            transactions: batch.map((transaction) => ({
              id: transaction.id,
              merchant: transaction.merchant,
              description: transaction.description,
              amount: transaction.amount,
              date: transaction.date,
            })),
          }),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          results?: {
            id?: string;
            category?: string;
            tags?: string[];
            confidence?: number;
          }[];
          error?: string;
        };
        if (!response.ok) {
          throw new Error(payload.error || "Gemini could not analyse the transactions.");
        }

        const usable = (payload.results ?? []).filter(
          (item): item is { id: string; category: string; tags?: string[]; confidence?: number } =>
            Boolean(item.id && item.category),
        );
        if (usable.length === 0) {
          throw new Error("Gemini did not return usable categories. Try again.");
        }

        const analyzedAt = new Date().toISOString();
        setAiAnalyses((previous) => {
          const next = { ...previous };
          for (const item of usable) {
            next[item.id] = {
              category: item.category.trim().slice(0, 32),
              tags: Array.from(new Set((item.tags ?? []).map((tag) => tag.trim()).filter(Boolean))).slice(0, 3),
              confidence:
                typeof item.confidence === "number" && Number.isFinite(item.confidence)
                  ? Math.max(0, Math.min(1, item.confidence))
                  : 0.5,
              analyzedAt,
            };
          }
          writeJson(AI_ANALYSES_KEY, next);
          return next;
        });
        return usable.length;
      };

      let nextBatch = 0;
      let failure: Error | null = null;
      const workers = Array.from(
        { length: Math.min(AI_MAX_PARALLEL, batches.length) },
        async () => {
          while (!failure) {
            const index = nextBatch++;
            if (index >= batches.length) return;
            try {
              filed += await analyzeBatch(batches[index]);
            } catch (error) {
              failure =
                error instanceof Error
                  ? error
                  : new Error("Gemini could not analyse the transactions.");
            }
          }
        },
      );

      await Promise.all(workers);
      if (failure) throw failure;
      if (filed < pending.length) {
        setAiError(
          `${pending.length - filed} transactions were not categorised. Press Analyse again to retry.`,
        );
      }
      return filed;
    } catch (error) {
      setAiError(
        error instanceof Error ? error.message : "Gemini could not analyse the transactions.",
      );
      return 0;
    } finally {
      setAiAnalyzing(false);
    }
  }, [aiAnalyses, aiAnalyzing, connection.aiConfigured, transactions]);

  const setAiAutoAnalyze = useCallback((enabled: boolean) => {
    setAiAutoAnalyzeState(enabled);
    writeJson(AI_AUTO_KEY, enabled);
    if (enabled) setAiError(null);
  }, []);

  useEffect(() => {
    if (
      !ready ||
      !connection.aiConfigured ||
      !aiAutoAnalyze ||
      aiAnalyzing ||
      aiPending === 0 ||
      aiError
    ) {
      return;
    }
    void analyzeWithAi();
  }, [
    ready,
    connection.aiConfigured,
    aiAutoAnalyze,
    aiAnalyzing,
    aiPending,
    aiError,
    analyzeWithAi,
  ]);

  const removeCredentials = useCallback(async () => {
    const response = await fetch("/api/setup/reset", { method: "POST" });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(payload.error || "Could not remove the credentials.");
    }
    setBankTransactions([]);
    setConnection(EMPTY_CONNECTION);
  }, []);

  const value = useMemo<FinanceContextValue>(
    () => ({
      ready,
      transactions,
      budget,
      goals,
      recurring,
      selectedMonth,
      months,
      profile: PROFILE,
      connection,
      connectionError,
      syncing,
      aiConfigured: connection.aiConfigured,
      aiModel: connection.aiModel,
      aiAutoAnalyze,
      aiAnalyzing,
      aiError,
      aiAnalyzedCount,
      aiPending,
      setAiAutoAnalyze,
      analyzeWithAi,
      setSelectedMonth,
      addTransactions,
      updateTransactionCategory,
      addGoal,
      updateGoal,
      deleteGoal,
      addRecurring,
      updateRecurring,
      deleteRecurring,
      syncBank,
      refreshConnection,
      disconnectBank,
      removeCredentials,
    }),
    [
      ready,
      transactions,
      budget,
      goals,
      recurring,
      selectedMonth,
      months,
      connection,
      connectionError,
      syncing,
      aiAutoAnalyze,
      aiAnalyzing,
      aiError,
      aiAnalyzedCount,
      aiPending,
      setAiAutoAnalyze,
      analyzeWithAi,
      addTransactions,
      updateTransactionCategory,
      addGoal,
      updateGoal,
      deleteGoal,
      addRecurring,
      updateRecurring,
      deleteRecurring,
      syncBank,
      refreshConnection,
      disconnectBank,
      removeCredentials,
    ],
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) throw new Error("useFinance must be used inside FinanceProvider");
  return context;
}
