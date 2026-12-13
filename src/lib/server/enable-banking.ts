import type { BankSummary } from "@/lib/bank-types";

const API_BASE = "https://api.enablebanking.com";
const REQUEST_TIMEOUT_MS = 25_000;

export interface EbCredentials {
  appId: string;
  privateKey: string;
}

export class EnableBankingError extends Error {
  status: number;
  details: unknown;

  constructor(message: string, status = 0, details: unknown = null) {
    super(message);
    this.name = "EnableBankingError";
    this.status = status;
    this.details = details;
  }
}

export interface Aspsp {
  name: string;
  country: string;
  logo?: string | null;
  psu_types?: string[];
  auth_methods?: unknown[];
}

interface RawTransaction {
  entry_reference?: string;
  transaction_amount?: { amount?: string; currency?: string };
  credit_debit_indicator?: string;
  status?: string;
  booking_date?: string;
  value_date?: string;
  transaction_date?: string;
  creditor?: { name?: string };
  debtor?: { name?: string };
  remittance_information?: string | string[];
  reference_number?: string;
}

interface RawTransactionsResponse {
  transactions?: RawTransaction[];
  continuation_key?: string | null;
}

interface RawBalancesResponse {
  balances?: {
    name?: string;
    balance_type?: string;
    balance_amount?: { amount?: string; currency?: string };
  }[];
}

interface RawSessionAccount {
  uid?: string;
  name?: string;
  details?: string;
  product?: string;
  currency?: string;
  cash_account_type?: string;
  account_id?: { iban?: string };
  account_servicer?: { name?: string };
}

export interface RawSessionResponse {
  session_id?: string;
  accounts?: Array<RawSessionAccount | string>;
  aspsp?: { name?: string; country?: string };
  access?: { valid_until?: string };
}

export interface RawAccountDetails extends RawSessionAccount {
  uid?: string;
}

export function normalizePrivateKey(value: string): string {
  const normalized = value.replace(/\\n/g, "\n").trim();
  if (!normalized) return "";
  return normalized.endsWith("\n") ? normalized : `${normalized}\n`;
}

export function validateAppId(value: string): boolean {
  const trimmed = value.trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);
}

async function importPrivateKey(pem: string): Promise<CryptoKey> {
  const base64 = pem
    .replace(/-----[^-]+-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return globalThis.crypto.subtle.importKey(
    "pkcs8",
    bytes.buffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

export async function validatePrivateKey(value: string): Promise<string | null> {
  const normalized = normalizePrivateKey(value);
  if (!normalized.includes("BEGIN") || !normalized.includes("PRIVATE KEY")) {
    return "Paste the complete PEM file, including the BEGIN and END lines.";
  }
  try {
    await importPrivateKey(normalized);
  } catch {
    return "That private key could not be read. Use the .pem file downloaded from Enable Banking.";
  }
  return null;
}

function base64url(input: string | Uint8Array): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function createJwt(credentials: EbCredentials): Promise<string> {
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = base64url(
    JSON.stringify({
      typ: "JWT",
      alg: "RS256",
      kid: credentials.appId,
    }),
  );
  const payload = base64url(
    JSON.stringify({
      iss: "enablebanking.com",
      aud: "api.enablebanking.com",
      iat: issuedAt,
      exp: issuedAt + 3600,
    }),
  );
  const key = await importPrivateKey(credentials.privateKey);
  const signature = await globalThis.crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(`${header}.${payload}`),
  );
  return `${header}.${payload}.${base64url(new Uint8Array(signature))}`;
}

function errorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const record = payload as Record<string, unknown>;
  const candidates = [
    record.error_description,
    record.message,
    record.error,
    record.detail,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return fallback;
}

async function apiRequest<T>(
  credentials: EbCredentials,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${await createJwt(credentials)}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch (error) {
    throw new EnableBankingError(
      error instanceof Error
        ? `Could not reach Enable Banking: ${error.message}`
        : "Could not reach Enable Banking.",
      0,
    );
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    throw new EnableBankingError(
      errorMessage(payload, `Enable Banking returned HTTP ${response.status}.`),
      response.status,
      payload,
    );
  }

  return payload as T;
}

const bankCache = new Map<string, { expiresAt: number; banks: Aspsp[] }>();

export async function listAspsps(
  credentials: EbCredentials,
  country: string,
): Promise<Aspsp[]> {
  const normalizedCountry = country.trim().toUpperCase();
  const key = `${credentials.appId}:${normalizedCountry}`;
  const cached = bankCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.banks;

  const payload = await apiRequest<{ aspsps?: Aspsp[] }>(
    credentials,
    `/aspsps?country=${encodeURIComponent(normalizedCountry)}`,
  );
  const banks = Array.isArray(payload.aspsps)
    ? payload.aspsps
        .filter((bank) => bank && typeof bank.name === "string")
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];
  bankCache.set(key, { expiresAt: Date.now() + 5 * 60_000, banks });
  return banks;
}

export function toBankSummary(bank: Aspsp): BankSummary {
  return {
    name: bank.name,
    country: bank.country,
    logo: typeof bank.logo === "string" ? bank.logo : null,
  };
}

export async function createAuthorization(
  credentials: EbCredentials,
  input: {
    aspspName: string;
    country: string;
    state: string;
    redirectUrl: string;
    validUntil: string;
  },
): Promise<{ url: string; authorizationId: string | null }> {
  const payload = await apiRequest<{ url?: string; authorization_id?: string }>(
    credentials,
    "/auth",
    {
      method: "POST",
      body: JSON.stringify({
        access: { valid_until: input.validUntil },
        aspsp: { name: input.aspspName, country: input.country },
        state: input.state,
        redirect_url: input.redirectUrl,
        psu_type: "personal",
      }),
    },
  );

  if (!payload.url) {
    throw new EnableBankingError(
      "Enable Banking did not return an authorisation link.",
      502,
      payload,
    );
  }

  return {
    url: payload.url,
    authorizationId: payload.authorization_id ?? null,
  };
}

export function authorizeSession(
  credentials: EbCredentials,
  code: string,
): Promise<RawSessionResponse> {
  return apiRequest<RawSessionResponse>(credentials, "/sessions", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export async function deleteSession(
  credentials: EbCredentials,
  sessionId: string,
): Promise<void> {
  await apiRequest(credentials, `/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
  });
}

export function getAccountDetails(
  credentials: EbCredentials,
  accountId: string,
): Promise<RawAccountDetails> {
  return apiRequest<RawAccountDetails>(
    credentials,
    `/accounts/${encodeURIComponent(accountId)}/details`,
  );
}

export function getAccountBalances(
  credentials: EbCredentials,
  accountId: string,
): Promise<RawBalancesResponse> {
  return apiRequest<RawBalancesResponse>(
    credentials,
    `/accounts/${encodeURIComponent(accountId)}/balances`,
  );
}

export async function getAllTransactions(
  credentials: EbCredentials,
  accountId: string,
  dateFrom: string,
  dateTo: string,
): Promise<RawTransaction[]> {
  const transactions: RawTransaction[] = [];
  let continuationKey: string | null = null;

  for (let page = 0; page < 20; page += 1) {
    const query = new URLSearchParams({
      date_from: dateFrom,
      date_to: dateTo,
    });
    if (continuationKey) query.set("continuation_key", continuationKey);

    const payload: RawTransactionsResponse = await apiRequest<RawTransactionsResponse>(
      credentials,
      `/accounts/${encodeURIComponent(accountId)}/transactions?${query.toString()}`,
    );

    if (Array.isArray(payload.transactions)) transactions.push(...payload.transactions);
    continuationKey = payload.continuation_key ?? null;
    if (!continuationKey) break;
  }

  return transactions;
}

export type { RawTransaction, RawBalancesResponse, RawSessionAccount };
