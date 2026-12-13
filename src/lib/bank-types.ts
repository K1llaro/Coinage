import type { Transaction } from "./types";

export interface BankAccount {
  id: string;
  name: string;
  iban: string | null;
  currency: string;
  balance: number | null;
  institution: string;
}

export interface BankConnection {
  institution: string;
  country: string;
  accounts: BankAccount[];
  accessValidUntil: string;
  expired: boolean;
}

export interface BankConnectionStatus {
  configured: boolean;
  connected: boolean;
  needsReauth: boolean;
  institution: string | null;
  institutions: string[];
  connections: BankConnection[];
  accounts: BankAccount[];
  lastSync: string | null;
  country: string | null;
  redirectUrl: string | null;
  /** Gemini is mandatory in this build; the key itself never leaves the vault. */
  aiConfigured: boolean;
  aiModel: string | null;
}

export interface BankDataResponse {
  accounts: BankAccount[];
  transactions: Transaction[];
  lastSync: string;
  institution: string;
  institutions: string[];
}

export interface BankSummary {
  name: string;
  country: string;
  logo: string | null;
}
