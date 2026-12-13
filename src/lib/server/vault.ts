import type { BankAccount } from "@/lib/bank-types";
import type { Transaction } from "@/lib/types";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export interface StoredCredentials {
  appId: string;
  privateKey: string;
  country: string;
  redirectUrl: string;
  createdAt: string;
}

export interface StoredSession {
  sessionId: string;
  aspspName: string;
  aspspCountry: string;
  accounts: BankAccount[];
  accessValidUntil: string;
  createdAt: string;
}

export interface StoredAi {
  apiKey: string;
  model: string;
  createdAt: string;
  paidConfirmed?: boolean;
  freeTierAcknowledged?: boolean;
}

export interface StoredPending {
  state: string;
  aspspName: string;
  aspspCountry: string;
  redirectUrl: string;
  accessValidUntil: string;
  createdAt: string;
}

export interface StoredCache {
  fetchedAt: string;
  institutions: string[];
  accounts: BankAccount[];
  transactions: Transaction[];
  /** Legacy single-bank cache, migrated when read. */
  institution?: string;
}

export interface Vault {
  version: 1;
  credentials?: StoredCredentials;
  /** Legacy single session, migrated into sessions when read. */
  session?: StoredSession;
  sessions?: StoredSession[];
  pending?: StoredPending;
  cache?: StoredCache;
  /** Gemini API key used by server-side chat and categorisation. */
  ai?: StoredAi;
}

interface StoredObject {
  text(): Promise<string>;
}

interface FileBucket {
  get(key: string): Promise<StoredObject | null>;
  put(key: string, value: string): Promise<unknown>;
}

const DATA_DIR = process.env.CENTURO_DATA_DIR?.trim() || "data";
const VAULT_FILE = `${DATA_DIR}/centuro.json`;
const LEGACY_VAULT_FILE = `${DATA_DIR}/coinage.json`;
const OWNER_FILE = `${DATA_DIR}/owner.json`;
const VAULT_KEY = "vault.json";
const OWNER_KEY = "owner.json";

let writeQueue: Promise<unknown> = Promise.resolve();
let ownerQueue: Promise<unknown> = Promise.resolve();
let vaultMigration: Promise<void> | null = null;

function emptyVault(): Vault {
  return { version: 1 };
}

function fileBucket(): FileBucket | null {
  try {
    const { env } = getCloudflareContext();
    return (env as unknown as { FILES?: FileBucket }).FILES ?? null;
  } catch {
    return null;
  }
}

async function nodeFs() {
  return import("node:fs/promises");
}

async function migrateLegacyVault(): Promise<void> {
  if (vaultMigration) return vaultMigration;

  vaultMigration = (async () => {
    if (fileBucket()) return;

    const fs = await nodeFs();
    try {
      await fs.access(VAULT_FILE);
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }

    try {
      await fs.rename(LEGACY_VAULT_FILE, VAULT_FILE);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  })();

  return vaultMigration;
}

async function readText(key: string, file: string): Promise<string | null> {
  const bucket = fileBucket();
  if (bucket) {
    const object = await bucket.get(key);
    return object ? object.text() : null;
  }

  const fs = await nodeFs();
  try {
    return await fs.readFile(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function writeText(key: string, file: string, value: string): Promise<void> {
  const bucket = fileBucket();
  if (bucket) {
    await bucket.put(key, value);
    return;
  }

  const fs = await nodeFs();
  await fs.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
  const temporary = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(temporary, value, { mode: 0o600 });
  try {
    await fs.rename(temporary, file);
  } catch {
    // Windows can refuse to replace an existing file.
    await fs.rm(file, { force: true });
    await fs.rename(temporary, file);
  }
  await fs.chmod(file, 0o600).catch(() => undefined);
}

function uniqueInstitutions(values: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const name = typeof value === "string" ? value.trim() : "";
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }
  return result;
}

function normalizeCache(cache: StoredCache | undefined): StoredCache | undefined {
  if (!cache) return undefined;
  const accounts = Array.isArray(cache.accounts) ? cache.accounts : [];
  const institutions = uniqueInstitutions([
    ...(Array.isArray(cache.institutions) ? cache.institutions : []),
    cache.institution,
    ...accounts.map((account) => account.institution),
  ]);
  return { ...cache, accounts, institutions };
}

function parseVault(raw: string): Vault {
  const parsed = JSON.parse(raw) as Partial<Vault>;
  if (!parsed || typeof parsed !== "object") return emptyVault();
  const sessions = Array.isArray(parsed.sessions)
    ? parsed.sessions.filter(
        (session): session is StoredSession =>
          Boolean(session && typeof session.sessionId === "string"),
      )
    : parsed.session && typeof parsed.session.sessionId === "string"
      ? [parsed.session]
      : undefined;
  return {
    version: 1,
    credentials: parsed.credentials,
    sessions,
    pending: parsed.pending,
    cache: normalizeCache(parsed.cache),
    ai:
      parsed.ai &&
      typeof parsed.ai.apiKey === "string" &&
      parsed.ai.apiKey.trim() &&
      typeof parsed.ai.model === "string" &&
      parsed.ai.model.trim()
        ? {
            apiKey: parsed.ai.apiKey.trim(),
            model: parsed.ai.model.trim(),
            createdAt:
              typeof parsed.ai.createdAt === "string"
                ? parsed.ai.createdAt
                : new Date().toISOString(),
            paidConfirmed: parsed.ai.paidConfirmed === true,
            freeTierAcknowledged: parsed.ai.freeTierAcknowledged === true,
          }
        : undefined,
  };
}

export function vaultPath() {
  return fileBucket() ? `r2://FILES/${VAULT_KEY}` : VAULT_FILE;
}

export async function readVault(): Promise<Vault> {
  await migrateLegacyVault();
  const raw = await readText(VAULT_KEY, VAULT_FILE);
  return raw ? parseVault(raw) : emptyVault();
}

export function updateVault<T>(
  mutate: (current: Vault) => T | Promise<T>,
): Promise<{ vault: Vault; result: T }> {
  const run = writeQueue.then(async () => {
    const current = await readVault();
    const result = await mutate(current);
    const next = current.version === 1 ? current : emptyVault();
    await writeText(VAULT_KEY, VAULT_FILE, JSON.stringify(next, null, 2));
    return { vault: next, result };
  });

  writeQueue = run.then(
    () => undefined,
    () => undefined,
  );

  return run;
}

export async function readOwnerSub(): Promise<string | null> {
  const raw = await readText(OWNER_KEY, OWNER_FILE);
  if (!raw) return null;
  const parsed = JSON.parse(raw) as { sub?: unknown };
  if (!parsed || typeof parsed !== "object" || typeof parsed.sub !== "string") {
    throw new Error("The Centuro owner record is invalid.");
  }
  return parsed.sub;
}

/**
 * The first signed-in Freebuff account claims this private instance. Later
 * accounts are refused by the access guard instead of sharing bank data.
 */
export function claimOwner(sub: string): Promise<string> {
  const run = ownerQueue.then(async () => {
    const existing = await readOwnerSub();
    if (existing) return existing;
    await writeText(
      OWNER_KEY,
      OWNER_FILE,
      JSON.stringify({ sub, claimedAt: new Date().toISOString() }, null, 2),
    );
    return sub;
  });

  ownerQueue = run.then(
    () => undefined,
    () => undefined,
  );

  return run;
}
