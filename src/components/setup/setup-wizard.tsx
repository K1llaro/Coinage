"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileKey,
  Info,
  KeyRound,
  Landmark,
  Laptop,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { CoinMark } from "@/components/brand/coin";
import { useFinance } from "@/components/finance-provider";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { BankSummary } from "@/lib/bank-types";
import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODEL_OPTIONS,
} from "@/lib/gemini-models";
import { cn, formatCurrency, formatDate } from "@/lib/utils";

const ENABLE_BANKING_URL = "https://enablebanking.com/sign-in/";
const ENABLE_BANKING_DOCS = "https://enablebanking.com/docs/api/quick-start/";
const LOCAL_HTTPS_CALLBACK =
  "https://localhost:3443/api/bank/callback";
const GEMINI_KEY_URL = "https://aistudio.google.com/app/apikey";
const GEMINI_RATE_LIMITS_URL = "https://ai.google.dev/gemini-api/docs/rate-limits";
const GEMINI_TERMS_URL = "https://ai.google.dev/gemini-api/terms";

const GOLD_TEXT =
  "bg-[linear-gradient(102deg,#8a5a00_0%,#c88a00_28%,#eab308_54%,#b45309_100%)] bg-clip-text text-transparent dark:bg-[linear-gradient(102deg,#fef3c7_0%,#fde047_35%,#f59e0b_100%)]";

const subscribeToBrowser = () => () => {};
const getOriginSnapshot = () => window.location.origin;
const getHttpsSnapshot = () =>
  window.location.protocol === "https:" ||
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.hostname === "[::1]";
const getServerOriginSnapshot = () => "";
const getServerHttpsSnapshot = () => true;

type Stage = "account" | "bank" | "ai" | "connected";

const INTRO_SLIDES = [
  {
    eyebrow: "A calmer way to handle money",
    lead: "Tired of losing ",
    accent: "money you never meant to spend",
    tail: "?",
    description: "You don’t need another budget. You need one clear plan.",
  },
  {
    eyebrow: "Built to stay out of your way",
    lead: "Your money shouldn’t need ",
    accent: "a second job.",
    tail: "",
    description:
      "No daily checking. No spreadsheet. Just one plan that runs quietly.",
  },
] as const;

function SetupBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-dot-grid opacity-50" />
      <div className="absolute -left-36 -top-48 size-[34rem] rounded-full bg-gold/[0.11] blur-3xl" />
      <div className="absolute -right-40 top-1/3 size-[30rem] rounded-full bg-brand/[0.07] blur-3xl" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/35 to-transparent" />
    </div>
  );
}

function SetupHeader({ onBack }: { onBack?: () => void }) {
  return (
    <header className="relative z-20 mx-auto flex w-full max-w-[1180px] items-center justify-between gap-3 px-5 py-5 sm:px-8">
      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <Logo />
      </Link>
      <div className="flex items-center gap-1.5">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="mr-1 inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[10.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <ArrowLeft className="size-3.5" />
            Back
          </button>
        ) : null}
        <ThemeToggle />
      </div>
    </header>
  );
}

function StepDots({ active }: { active: number }) {
  return (
    <div
      className="flex items-center gap-1.5"
      role="img"
      aria-label={`Step ${Math.min(active + 1, 3)} of 3`}
    >
      {[0, 1, 2].map((step) => (
        <span
          key={step}
          className={cn(
            "h-1.5 rounded-full transition-all duration-300",
            step === active ? "w-7 bg-gold" : "w-1.5 bg-border",
          )}
        />
      ))}
    </div>
  );
}

function StepNumber({ children }: { children: React.ReactNode }) {
  return (
    <span className="number-tabular grid size-5 shrink-0 place-items-center rounded-full border border-gold/35 bg-gold/10 text-[9px] font-semibold text-gold-deep dark:text-gold">
      {children}
    </span>
  );
}

function InfoTip({
  label,
  triggerText,
  children,
}: {
  label: string;
  triggerText?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex shrink-0"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex shrink-0 items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
          triggerText
            ? "h-6 px-1 text-[10px] font-semibold text-gold-deep underline decoration-gold/50 decoration-2 underline-offset-4 hover:text-gold dark:text-gold"
            : "size-6 rounded-full border border-border bg-muted/40 text-muted-foreground hover:border-gold/40 hover:text-foreground",
        )}
      >
        {triggerText ?? <Info className="size-3.5" />}
      </button>
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute right-0 top-8 z-40 w-[min(22rem,calc(100vw-2.5rem))] rounded-xl border border-border bg-card p-3 text-left text-[10px] leading-relaxed text-muted-foreground shadow-[0_18px_50px_-24px_rgba(0,0,0,0.45)]",
          open ? "block animate-rise" : "hidden",
        )}
      >
        <span className="mb-1 block text-[10.5px] font-semibold text-foreground">
          {label}
        </span>
        {children}
      </span>
    </span>
  );
}

function HelpDetails({
  summary,
  children,
}: {
  summary: string;
  children: React.ReactNode;
}) {
  return (
    <details className="rounded-xl border border-border/70 bg-muted/20 px-3 py-2">
      <summary className="cursor-pointer text-[10px] font-medium text-foreground">
        {summary}
      </summary>
      <div className="mt-1.5 space-y-1.5 text-[10px] leading-relaxed text-muted-foreground">
        {children}
      </div>
    </details>
  );
}

function FullScreenLoader({ label }: { label: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-background px-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <Loader2 className="size-5 animate-spin text-gold-deep dark:text-gold" />
        <p className="text-[12px] text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

function AccountList({
  accounts,
}: {
  accounts: {
    id: string;
    name: string;
    iban: string | null;
    balance: number | null;
  }[];
}) {
  if (accounts.length === 0) {
    return (
      <p className="rounded-xl border border-border/70 bg-muted/20 p-3 text-[10.5px] text-muted-foreground">
        The bank did not return any accounts. Try reconnecting and approving at
        least one account.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {accounts.map((account) => (
        <div
          key={account.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/60 px-3 py-2.5"
        >
          <div className="min-w-0">
            <p className="truncate text-[11.5px] font-medium">{account.name}</p>
            <p className="mt-0.5 text-[9.5px] text-muted-foreground">
              {account.iban
                ? `••${account.iban.slice(-4)}`
                : "Connected account"}
            </p>
          </div>
          <span className="number-tabular shrink-0 text-[12px] font-semibold">
            {account.balance === null ? "—" : formatCurrency(account.balance)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function SetupWizard() {
  const searchParams = useSearchParams();
  const {
    ready,
    connection,
    connectionError,
    syncing,
    refreshConnection,
    syncBank,
    disconnectBank,
    removeCredentials,
  } = useFinance();

  const [stageOverride, setStageOverride] = useState<Stage | null>(null);
  const [introStep, setIntroStep] = useState(0);
  const [appId, setAppId] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [keyFileName, setKeyFileName] = useState<string | null>(null);
  const [keyHint, setKeyHint] = useState<string | null>(null);
  const [pasteKey, setPasteKey] = useState(false);
  const [countryDraft, setCountryDraft] = useState<string | null>(null);
  const [redirectDraft, setRedirectDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [banks, setBanks] = useState<BankSummary[]>([]);
  const [selectedBank, setSelectedBank] = useState("");
  const [loadingBanks, setLoadingBanks] = useState(false);
  const [banksError, setBanksError] = useState<string | null>(null);
  const [banksRefresh, setBanksRefresh] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(searchParams.get("error"));
  const [message, setMessage] = useState<string | null>(null);
  const [aiKey, setAiKey] = useState("");
  const [aiModel, setAiModel] = useState(DEFAULT_GEMINI_MODEL);
  const [aiFreeTierAccepted, setAiFreeTierAccepted] = useState(false);
  const [aiShowKey, setAiShowKey] = useState(false);
  const [aiSaving, setAiSaving] = useState(false);

  const origin = useSyncExternalStore(
    subscribeToBrowser,
    getOriginSnapshot,
    getServerOriginSnapshot,
  );
  const httpsOrigin = useSyncExternalStore(
    subscribeToBrowser,
    getHttpsSnapshot,
    getServerHttpsSnapshot,
  );

  const country = countryDraft ?? connection.country ?? "IE";
  const usesLocalRelay =
    origin === "http://127.0.0.1:3210" || origin === "http://localhost:3210";
  const storedRedirectUrl =
    usesLocalRelay &&
    (connection.redirectUrl === "http://127.0.0.1:3210/api/bank/callback" ||
      connection.redirectUrl === "http://localhost:3210/api/bank/callback")
      ? LOCAL_HTTPS_CALLBACK
      : connection.redirectUrl;
  const redirectUrl =
    redirectDraft ??
    storedRedirectUrl ??
    (origin
      ? usesLocalRelay
        ? LOCAL_HTTPS_CALLBACK
        : `${origin}/api/bank/callback`
      : "");
  const appOrigin = origin;
  const privacyUrl = appOrigin ? `${appOrigin}/privacy` : "";
  const termsUrl = appOrigin ? `${appOrigin}/terms` : "";

  const baseStage: Stage = !connection.connected
    ? connection.configured
      ? "bank"
      : "account"
    : connection.aiConfigured
      ? "connected"
      : "ai";
  const stage = stageOverride ?? baseStage;
  const addingBank = stage === "bank" && connection.connected;
  const showSetup =
    connection.connected || connection.configured || introStep >= 2;
  const showBack =
    !connection.connected && !connection.configured && introStep > 0;

  useEffect(() => {
    if (!ready || !connection.configured || stage !== "bank") return;

    let cancelled = false;
    const run = async () => {
      // Keep the state update out of the synchronous effect body.
      await Promise.resolve();
      if (cancelled) return;

      setLoadingBanks(true);
      setBanksError(null);
      try {
        const response = await fetch(
          `/api/banks?country=${encodeURIComponent(country)}`,
          {
            cache: "no-store",
          },
        );
        const payload = (await response.json().catch(() => ({}))) as {
          banks?: BankSummary[];
          error?: string;
        };
        if (!response.ok)
          throw new Error(payload.error || "Could not load the bank list.");
        if (cancelled) return;

        const nextBanks = payload.banks ?? [];
        setBanks(nextBanks);
        setSelectedBank((current) =>
          current && nextBanks.some((bank) => bank.name === current)
            ? current
            : (nextBanks[0]?.name ?? ""),
        );
      } catch (loadError) {
        if (!cancelled) {
          setBanksError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load the bank list.",
          );
        }
      } finally {
        if (!cancelled) setLoadingBanks(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [ready, connection.configured, stage, country, banksRefresh]);

  const connectedThisTime = searchParams.get("connected") === "1";

  const handleKeyFile = async (file: File) => {
    const text = await file.text();
    setPrivateKey(text);
    setKeyFileName(file.name);
    setPasteKey(false);

    const match = file.name.match(
      /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i,
    );
    if (match) {
      setAppId(match[1].toLowerCase());
      setKeyHint("App ID filled in from the file name.");
    } else {
      setKeyHint("App ID not in the file name. Copy it from Enable Banking.");
    }
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/setup/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appId, privateKey, country, redirectUrl }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        banks?: number;
      };
      if (!response.ok)
        throw new Error(payload.error || "Could not verify the credentials.");
      setMessage(
        `Key verified. ${payload.banks ?? 0} banks are available for ${country.toUpperCase()}.`,
      );
      setPrivateKey("");
      setKeyFileName(null);
      setKeyHint(null);
      setCountryDraft(null);
      setRedirectDraft(null);
      await refreshConnection();
      setStageOverride("bank");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not verify the credentials.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copied");
    } catch {
      toast.info("Select the text and copy it manually.");
    }
  };

  const handleSaveAi = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (!aiKey.trim()) {
      setError("Paste your Gemini API key before continuing.");
      return;
    }
    if (!aiFreeTierAccepted) {
      setError(
        "Confirm that you understand Free Tier data handling. Google may use Free Tier prompts to improve Google products.",
      );
      return;
    }

    setAiSaving(true);
    try {
      const response = await fetch("/api/setup/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: aiKey.trim(),
          model: aiModel,
          freeTierAcknowledged: true,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        model?: string;
        available?: string[];
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || "Could not verify the Gemini key.");
      }
      setAiKey("");
      setAiShowKey(false);
      setAiFreeTierAccepted(false);
      await refreshConnection();
      setStageOverride(null);
      setMessage(
        `Gemini is connected with ${payload.model ?? aiModel}. Centuro can open now.`,
      );
      toast.success("Gemini connected");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not verify the Gemini key.",
      );
    } finally {
      setAiSaving(false);
    }
  };

  const handleConnect = async () => {
    if (!selectedBank) return;
    setConnecting(true);
    setError(null);
    try {
      const response = await fetch("/api/bank/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: selectedBank, country }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!response.ok || !payload.url) {
        throw new Error(
          payload.error || "Could not start the bank authorisation.",
        );
      }
      window.location.assign(payload.url);
    } catch (connectError) {
      setError(
        connectError instanceof Error
          ? connectError.message
          : "Could not start the bank authorisation.",
      );
      setConnecting(false);
    }
  };

  const handleSync = async () => {
    const ok = await syncBank();
    if (ok) {
      toast.success("Transactions refreshed");
    } else {
      toast.error("Could not refresh", {
        description:
          connectionError ?? "Check the bank connection and try again.",
      });
    }
  };

  const handleDisconnect = async (institution?: string) => {
    const subject = institution ?? "this bank";
    if (
      !window.confirm(
        `Disconnect ${subject}? Its local transactions will be removed from Centuro. Your other banks stay connected.`,
      )
    )
      return;
    try {
      await disconnectBank(institution);
      setStageOverride(null);
      toast.info(`${subject} disconnected`);
    } catch (disconnectError) {
      setError(
        disconnectError instanceof Error
          ? disconnectError.message
          : "Could not disconnect the bank.",
      );
    }
  };

  const handleRemove = async () => {
    if (
      !window.confirm(
        "Remove the Enable Banking credentials from this device? You will need the .pem file to add them again.",
      )
    ) {
      return;
    }
    try {
      await removeCredentials();
      setStageOverride("account");
      setIntroStep(2);
      setAppId("");
      setPrivateKey("");
      setKeyFileName(null);
      setKeyHint(null);
      setCountryDraft(null);
      setRedirectDraft(null);
      setBanks([]);
      setSelectedBank("");
      setMessage(null);
      toast.info("Credentials removed");
    } catch (removeError) {
      setError(
        removeError instanceof Error
          ? removeError.message
          : "Could not remove the credentials.",
      );
    }
  };

  const lastSync = useMemo(() => {
    if (!connection.lastSync) return "Not synced yet";
    const date = new Date(connection.lastSync);
    return Number.isNaN(date.getTime())
      ? "Not synced yet"
      : `${formatDate(date.toISOString().slice(0, 10))} at ${date.toLocaleTimeString(
          "en-IE",
          {
            hour: "2-digit",
            minute: "2-digit",
          },
        )}`;
  }, [connection.lastSync]);

  const bankConnections =
    connection.connections.length > 0
      ? connection.connections
      : connection.institution
        ? [
            {
              institution: connection.institution,
              country: connection.country ?? "",
              accounts: connection.accounts,
              accessValidUntil: "",
              expired: false,
            },
          ]
        : [];
  const totalAccounts = bankConnections.reduce(
    (total, bank) => total + bank.accounts.length,
    0,
  );

  if (!ready) {
    return <FullScreenLoader label="Reading the local setup…" />;
  }

  if (!showSetup) {
    const slide = INTRO_SLIDES[introStep];

    return (
      <div className="relative flex min-h-screen flex-col overflow-hidden bg-background">
        <SetupBackdrop />
        <SetupHeader
          onBack={introStep > 0 ? () => setIntroStep(introStep - 1) : undefined}
        />

        <main className="relative z-10 mx-auto flex w-full max-w-[1120px] flex-1 items-center px-5 py-8 sm:px-8">
          <div className="max-w-[930px] animate-rise">
            <div className="mb-7 flex items-center gap-3">
              <CoinMark className="size-10 sm:size-12" />
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                {slide.eyebrow}
              </p>
            </div>

            <h1 className="max-w-[930px] text-balance text-[clamp(2.55rem,7.2vw,6rem)] font-semibold leading-[0.94] tracking-[-0.07em]">
              {slide.lead}
              <span className={cn(GOLD_TEXT, "inline pb-1")}>
                {slide.accent}
              </span>
              {slide.tail}
            </h1>

            <p className="mt-6 max-w-[570px] text-balance text-[13px] leading-relaxed text-muted-foreground sm:text-[15px]">
              {slide.description}
            </p>
          </div>
        </main>

        <footer className="relative z-10 mx-auto flex w-full max-w-[1120px] items-center justify-between gap-4 px-5 pb-7 sm:px-8 sm:pb-9">
          <div className="flex items-center gap-3">
            <StepDots active={introStep} />
            <span className="number-tabular text-[9px] tracking-[0.14em] text-muted-foreground">
              0{introStep + 1} / 03
            </span>
          </div>
          <Button
            size="lg"
            onClick={() => setIntroStep(introStep + 1)}
            className="h-11 min-w-[146px] rounded-full bg-[linear-gradient(112deg,#facc15,#f59e0b)] px-6 text-gold-foreground shadow-[0_16px_36px_-18px_rgba(234,179,8,0.85)] hover:brightness-105"
          >
            Continue
            <ArrowRight className="size-4" />
          </Button>
        </footer>
      </div>
    );
  }

  const setupTitle =
    stage === "connected" ? (
      <>
        You&apos;re <span className={GOLD_TEXT}>all set.</span>
      </>
    ) : stage === "ai" ? (
      <>
        One AI step. <span className={GOLD_TEXT}>Then Centuro opens.</span>
      </>
    ) : stage === "bank" ? (
      <>
        One last step. <span className={GOLD_TEXT}>Then you&apos;re done.</span>
      </>
    ) : (
      <>
        Twenty minutes now.{" "}
        <span className={GOLD_TEXT}>Then get on with your life.</span>
      </>
    );

  const setupDescription =
    stage === "connected"
      ? "Your banks and Gemini are connected. Centuro keeps the plan up to date on this PC."
      : stage === "ai"
        ? "Gemini is required before Centuro opens. A Free Tier key works; Google may use Free Tier prompts to improve its products. Centuro caps AI traffic at free-tier limits."
        : stage === "bank"
          ? "Your key is saved. Approve your accounts once, then choose your bank."
          : "Connect your existing bank account once. Centuro creates no bank account and no Centuro cloud account.";

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <SetupBackdrop />
      <SetupHeader onBack={showBack ? () => setIntroStep(1) : undefined} />

      <main className="relative z-10 mx-auto grid w-full max-w-[1180px] gap-7 px-5 pb-10 pt-1 sm:px-8 lg:grid-cols-[0.92fr_1.08fr] lg:items-start lg:gap-12 lg:pt-4">
        <section className="animate-rise flex flex-col lg:sticky lg:top-8 lg:min-h-[calc(100vh-10rem)]">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="muted" className="gap-1.5">
              <Clock3 className="size-2.5" />
              One-time setup
            </Badge>
            <span className="text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
              4 steps
            </span>
          </div>

          <h1 className="mt-5 max-w-[560px] text-balance text-[clamp(2.25rem,4.8vw,4.55rem)] font-semibold leading-[0.97] tracking-[-0.065em]">
            {setupTitle}
          </h1>
          <p className="mt-4 max-w-[480px] text-balance text-[12.5px] leading-relaxed text-muted-foreground">
            {setupDescription}
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/70 px-2.5 py-1.5 text-[9.5px] text-muted-foreground">
              <Laptop className="size-3" />
              Stored on this PC
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/70 px-2.5 py-1.5 text-[9.5px] text-muted-foreground">
              <ShieldCheck className="size-3" />
              Read-only
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/70 px-2.5 py-1.5 text-[9.5px] text-muted-foreground">
              <Lock className="size-3" />
              Free for personal use
            </span>
          </div>

          <div className="mt-8 flex max-w-[460px] gap-3 border-t border-border/60 pt-4 lg:mt-auto">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold-deep dark:text-gold" />
            <div>
              <p className="text-[10.5px] font-medium">Local by design</p>
              <p className="mt-1 text-[9.5px] leading-relaxed text-muted-foreground">
                Centuro runs entirely on this PC. Your private key and bank data
                stay in the local vault; your plan stays in this app&apos;s
                local profile. Nothing is sent to a Centuro server, access is
                read-only, and you can remove it at any time.
              </p>
            </div>
          </div>
        </section>

        <section className="animate-rise space-y-3">
          {error ? (
            <div className="rounded-xl border border-coral/30 bg-coral/[0.07] p-3 text-[11px] leading-relaxed text-coral">
              {error}
            </div>
          ) : null}
          {message ? (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3 text-[11px] leading-relaxed text-emerald-700 dark:text-emerald-300">
              {message}
            </div>
          ) : null}

          {stage === "connected" ? (
            <Card className="p-4 sm:p-5">
              {connectedThisTime ? (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3 text-[10.5px] text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="size-4 shrink-0" />
                  Bank connected. Your real transactions are ready.
                </div>
              ) : null}

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-[#0a1a2b] text-white ring-1 ring-inset ring-white/10">
                    <Landmark className="size-5" />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold">
                      {bankConnections.length}{" "}
                      {bankConnections.length === 1 ? "bank" : "banks"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {totalAccounts}{" "}
                      {totalAccounts === 1 ? "account" : "accounts"} ·
                      read-only
                    </p>
                  </div>
                </div>
                <Badge variant="brand" className="gap-1">
                  <span className="size-1 rounded-full bg-brand" />
                  Connected
                </Badge>
              </div>

              <div className="mt-4 space-y-2">
                {bankConnections.map((bank) => (
                  <div
                    key={bank.institution}
                    className="rounded-xl border border-border/70 bg-muted/10 p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-semibold">
                          {bank.institution}
                        </p>
                        <p className="mt-0.5 text-[9.5px] text-muted-foreground">
                          {bank.accounts.length}{" "}
                          {bank.accounts.length === 1
                            ? "account"
                            : "accounts"}
                          {bank.expired ? " · consent expired" : " · read-only"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDisconnect(bank.institution)}
                        className="shrink-0 text-[9px] text-muted-foreground underline underline-offset-2 hover:text-coral"
                      >
                        Disconnect
                      </button>
                    </div>
                    <div className="mt-2">
                      <AccountList accounts={bank.accounts} />
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-3 text-[9.5px] text-muted-foreground">
                Last sync: {lastSync}
              </p>

              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-violet/25 bg-violet/[0.055] p-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-violet/12 text-violet">
                  <Sparkles className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold">Gemini AI · ready</p>
                  <p className="mt-0.5 truncate text-[9.5px] text-muted-foreground">
                    {connection.aiModel ?? "Gemini"} · direct API · free-tier limits
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStageOverride("ai")}
                  className="shrink-0 text-[9px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
                >
                  Change
                </button>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <Button asChild className="h-10">
                  <Link href="/">
                    Open Centuro
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button
                  variant="secondary"
                  className="h-10"
                  onClick={handleSync}
                  disabled={syncing}
                >
                  <RefreshCw
                    className={syncing ? "size-3.5 animate-spin" : "size-3.5"}
                  />
                  {syncing ? "Syncing…" : "Sync now"}
                </Button>
              </div>
              <Button
                variant="secondary"
                className="mt-2 h-10 w-full"
                onClick={() => setStageOverride("bank")}
              >
                <Plus className="size-4" />
                Add another bank
              </Button>

              <details className="mt-3 border-t border-border/70 pt-3">
                <summary className="cursor-pointer text-[10px] font-medium text-muted-foreground hover:text-foreground">
                  Manage connection
                </summary>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-[9.5px] text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => setStageOverride("bank")}
                    className="underline underline-offset-2 hover:text-foreground"
                  >
                    Add or reconnect a bank
                  </button>
                  <button
                    type="button"
                    onClick={handleRemove}
                    className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-coral"
                  >
                    <Trash2 className="size-3" />
                    Remove key from this PC
                  </button>
                </div>
              </details>

              <p className="mt-4 text-[9px] leading-relaxed text-muted-foreground">
                Centuro stays in the system tray. Close this window whenever you
                like.
              </p>
            </Card>
          ) : stage === "ai" ? (
            <Card className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.15em] text-violet">
                    Gemini AI · required
                  </p>
                  <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.035em]">
                    {connection.aiConfigured ? "Replace Gemini key" : "Connect Gemini"}
                  </h2>
                </div>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet/12 text-violet ring-1 ring-violet/20">
                  <Brain className="size-5" />
                </span>
              </div>

              <p className="mt-2 text-[10.5px] leading-relaxed text-muted-foreground">
                Centuro uses Gemini for the coach and for automatic transaction
                categories. The app will not open until this step is complete.
                Use your own API key. A Free Tier key works; Google may use
                Free Tier prompts to improve its products. Centuro keeps requests
                within free-tier limits.
              </p>

              <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.055] p-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
                <p className="text-[9.5px] leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">Free Tier notice:</span>{" "}
                  With a Free Tier key, Google may use prompts to improve its
                  products. Paid billing is optional and is not required by
                  Centuro. Requests go directly from this PC to Google; there is
                  no Centuro cloud relay. Google still processes requests for
                  safety, abuse prevention and legal compliance.
                </p>
              </div>

              <div className="mt-3 rounded-xl border border-border/70 bg-muted/20 p-3">
                <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  What Gemini receives
                </p>
                <p className="mt-1 text-[9.5px] leading-relaxed text-muted-foreground">
                  Merchant, cleaned description, date and amount. No IBAN, account
                  holder name, account ID, bank password or Enable Banking private
                  key. Requests go directly from this PC to Google; there is no
                  Centuro cloud relay.
                </p>
              </div>

              <form onSubmit={handleSaveAi} className="mt-4 space-y-3" autoComplete="off">
                <div>
                  <label htmlFor="gemini-key" className="text-[10.5px] font-medium">
                    Gemini API key
                  </label>
                  <div className="relative mt-1">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="gemini-key"
                      type={aiShowKey ? "text" : "password"}
                      value={aiKey}
                      onChange={(event) => {
                        setAiKey(event.target.value);
                        setError(null);
                      }}
                      placeholder={connection.aiConfigured ? "Paste a new key to replace the saved one" : "AIza…"}
                      autoComplete="off"
                      spellCheck={false}
                      className="h-10 pl-9 pr-10 font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      aria-label={aiShowKey ? "Hide API key" : "Show API key"}
                      onClick={() => setAiShowKey((current) => !current)}
                      className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      {aiShowKey ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    </button>
                  </div>
                  <p className="mt-1 text-[9px] text-muted-foreground">
                    The key is stored in the local vault with mode 0600. It is never
                    returned to the browser after saving.
                  </p>
                </div>

                <div>
                  <label htmlFor="gemini-model" className="text-[10.5px] font-medium">
                    Model
                  </label>
                  <select
                    id="gemini-model"
                    value={aiModel}
                    onChange={(event) => setAiModel(event.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    {GEMINI_MODEL_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label} — {option.description}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border/70 bg-card/60 p-3">
                  <input
                    type="checkbox"
                    checked={aiFreeTierAccepted}
                    onChange={(event) => {
                      setAiFreeTierAccepted(event.target.checked);
                      setError(null);
                    }}
                    className="mt-0.5 size-4 shrink-0 accent-violet"
                  />
                  <span className="text-[9.5px] leading-relaxed text-muted-foreground">
                    I understand this key may be on Google&apos;s Free Tier and that
                    Google may use Free Tier prompts to improve its products. I
                    choose to use it for AI features.
                  </span>
                </label>

                <Button
                  type="submit"
                  className="h-11 w-full"
                  disabled={aiSaving || !aiKey.trim() || !aiFreeTierAccepted}
                >
                  {aiSaving ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Sparkles className="size-4" />
                  )}
                  {aiSaving
                    ? "Checking with Google…"
                    : connection.aiConfigured
                      ? "Verify and replace key"
                      : "Verify and finish setup"}
                </Button>
              </form>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[9.5px] text-muted-foreground">
                <a
                  href={GEMINI_KEY_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground"
                >
                  Get a Gemini API key
                  <ExternalLink className="size-2.5" />
                </a>
                <a
                  href={GEMINI_RATE_LIMITS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground"
                >
                  Free-tier limits
                  <ExternalLink className="size-2.5" />
                </a>
                <a
                  href={GEMINI_TERMS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground"
                >
                  Gemini API terms
                  <ExternalLink className="size-2.5" />
                </a>
              </div>

              {connection.aiConfigured ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 h-8 w-full text-[10px]"
                  onClick={() => setStageOverride(null)}
                >
                  <ArrowLeft className="size-3" />
                  Back to connected setup
                </Button>
              ) : null}
            </Card>
          ) : stage === "bank" ? (
            <Card className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                    Final step
                  </p>
                  <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.035em]">
                    {addingBank
                      ? "Add another bank"
                      : connection.needsReauth
                        ? "Reconnect your bank"
                        : "Choose your bank"}
                  </h2>
                </div>
                <Badge variant="brand" className="gap-1">
                  <Check className="size-2.5" />
                  Key saved
                </Badge>
              </div>

              <p className="mt-2 text-[10.5px] leading-relaxed text-muted-foreground">
                {addingBank
                  ? "Link the new bank in Enable Banking, then choose it here. Your existing banks stay connected."
                  : connection.needsReauth
                    ? "Your consent expired. Link the accounts again, then reconnect here."
                    : "Link your accounts in Enable Banking first. It takes a minute."}
              </p>

              <div className="mt-3 rounded-xl border border-border/70 bg-muted/20 p-3">
                <ol className="space-y-1.5 text-[10px] leading-relaxed text-muted-foreground">
                  <li>
                    <span className="font-medium text-foreground">1.</span>{" "}
                    Enable Banking → your app →{" "}
                    <span className="font-medium text-foreground">
                      Link accounts
                    </span>
                    .
                  </li>
                  <li>
                    <span className="font-medium text-foreground">2.</span>{" "}
                    Approve the same bank and accounts in your bank&apos;s app.
                  </li>
                  <li>
                    <span className="font-medium text-foreground">3.</span> Pick
                    that bank below and connect.
                  </li>
                </ol>
                <a
                  href={ENABLE_BANKING_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-[9.5px] font-medium text-foreground underline underline-offset-2"
                >
                  Open Enable Banking
                  <ExternalLink className="size-2.5" />
                </a>
              </div>

              {httpsOrigin ? null : (
                <p className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-2.5 text-[9.5px] leading-relaxed text-amber-700 dark:text-amber-300">
                  You are on plain HTTP. Use a tunnel or HTTPS address for a
                  real bank connection.
                </p>
              )}

              <div className="mt-4">
                {loadingBanks ? (
                  <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-muted/20 p-3 text-[10.5px] text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" />
                    Loading banks for {country.toUpperCase()}…
                  </div>
                ) : banksError ? (
                  <div className="rounded-xl border border-coral/30 bg-coral/[0.06] p-3">
                    <p className="text-[10.5px] leading-relaxed text-coral">
                      {banksError}
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-2 h-8"
                      onClick={() => setBanksRefresh((current) => current + 1)}
                    >
                      Try again
                    </Button>
                  </div>
                ) : banks.length === 0 ? (
                  <p className="rounded-xl border border-border/70 bg-muted/20 p-3 text-[10.5px] text-muted-foreground">
                    No banks returned. Check the country code, or link your
                    accounts in Enable Banking first.
                  </p>
                ) : (
                  <>
                    <label htmlFor="bank" className="text-[10.5px] font-medium">
                      Bank
                    </label>
                    <select
                      id="bank"
                      value={selectedBank}
                      onChange={(event) => setSelectedBank(event.target.value)}
                      className="mt-1.5 h-10 w-full rounded-xl border border-input bg-card px-3 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                    >
                      {banks.map((bank) => (
                        <option
                          key={`${bank.country}-${bank.name}`}
                          value={bank.name}
                        >
                          {bank.name}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-[9px] text-muted-foreground">
                      {banks.length} banks available in {country.toUpperCase()}.
                    </p>
                  </>
                )}
              </div>

              <Button
                className="mt-4 h-11 w-full"
                onClick={handleConnect}
                disabled={!selectedBank || connecting || loadingBanks}
              >
                {connecting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ExternalLink className="size-4" />
                )}
                {connecting
                  ? "Opening your bank…"
                  : addingBank
                    ? "Connect another bank"
                    : "Connect bank"}
              </Button>

              {addingBank ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 h-8 w-full text-[10px]"
                  onClick={() => setStageOverride(null)}
                >
                  <ArrowLeft className="size-3" />
                  Back to connected banks
                </Button>
              ) : null}

              <div className="mt-3 flex items-center justify-between gap-2 text-[9.5px] text-muted-foreground">
                <button
                  type="button"
                  onClick={() => setStageOverride("account")}
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  Change key
                </button>
                <button
                  type="button"
                  onClick={handleRemove}
                  className="underline underline-offset-2 hover:text-coral"
                >
                  Remove key
                </button>
              </div>
            </Card>
          ) : (
            <Card className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                    Enable Banking
                  </p>
                  <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.035em]">
                    Your own bank connection
                  </h2>
                </div>{" "}
                <InfoTip
                  label="Why do I need my own Enable Banking account?"
                  triggerText="Why?"
                >
                  <span className="block">
                    Enable Banking is the regulated open-banking service that
                    talks to your bank. It only grants access through an
                    application registered in your name. A shared Centuro key
                    would give every user the same access and would not let you
                    revoke only your own consent, so each person registers their
                    own free personal app.
                  </span>
                  <span className="mt-2 block">
                    Centuro never sees your online-banking password. The
                    connection is read-only: Centuro cannot move money or create
                    payments. Your private key stays in the local vault on this
                    PC and is used only to sign requests to Enable Banking.
                  </span>
                  <span className="mt-2 block">
                    Your bank returns only the accounts you explicitly approve.
                    You can revoke access in Enable Banking or remove the key
                    from Centuro at any time. Nothing is sent to a Centuro
                    server, and your data is not sold or shared.
                  </span>
                </InfoTip>
              </div>

              <div className="mt-3 rounded-xl border border-gold/25 bg-gold/[0.045] p-3">
                <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Before you start
                </p>
                <ul className="mt-1.5 space-y-1 text-[9.5px] leading-relaxed text-muted-foreground">
                  <li>• <span className="font-medium text-foreground">An existing bank account</span> at Revolut, AIB or another supported bank. Centuro does not create a bank account.</li>
                  <li>• <span className="font-medium text-foreground">An Enable Banking account</span> for the developer application. This is not a bank account either; it is the regulated connection service.</li>
                  <li>• <span className="font-medium text-foreground">No Centuro account</span> is created. Centuro runs only on this PC with a local vault.</li>
                </ul>
              </div>

              <Button asChild variant="secondary" className="mt-3 h-9 w-full">
                <a href={ENABLE_BANKING_URL} target="_blank" rel="noreferrer">
                  Open Enable Banking
                  <ExternalLink className="size-3.5" />
                </a>
              </Button>

              <ol className="mt-4 space-y-4">
                <li className="flex gap-2.5">
                  <StepNumber>1</StepNumber>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium">
                      Create a free Enable Banking account
                    </p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                      Sign in with your email. A new Enable Banking developer
                      account is created automatically. This is not a bank
                      account; your real bank account stays with your bank. No
                      card and no company are needed for personal Restricted mode.
                    </p>
                  </div>
                </li>

                <li className="flex gap-2.5">
                  <StepNumber>2</StepNumber>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium">
                      Register the Centuro application
                    </p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                      Control Panel → API applications → Add application.
                      Environment: Production. For the key, choose “Generate in
                      the browser”.
                    </p>

                    <div className="mt-2 rounded-xl border border-border/70 bg-muted/20 p-2.5">
                      <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        Fill the form with
                      </p>
                      <dl className="mt-1.5 grid grid-cols-[94px_minmax(0,1fr)] gap-x-2 gap-y-1 text-[9.5px] leading-relaxed">
                        <dt className="text-muted-foreground">Name</dt>
                        <dd className="font-medium">Centuro</dd>
                        <dt className="text-muted-foreground">Description</dt>
                        <dd>
                          Private local finance app for my own bank accounts.
                          Read-only data through Enable Banking; everything
                          stays on this PC.
                        </dd>
                        <dt className="text-muted-foreground">
                          Data protection email
                        </dt>
                        <dd>Your own email address</dd>
                      </dl>

                      <div className="mt-2">
                        <p className="text-[8.5px] font-medium text-muted-foreground">
                          Privacy URL
                        </p>
                        <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-2 py-1.5">
                          {privacyUrl ? (
                            <a
                              href={privacyUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="min-w-0 flex-1 truncate font-mono text-[9px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
                            >
                              {privacyUrl}
                            </a>
                          ) : (
                            <span className="min-w-0 flex-1 truncate font-mono text-[9px] text-muted-foreground">
                              Loading…
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopy(privacyUrl)}
                            aria-label="Copy privacy URL"
                            className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                          >
                            <Copy className="size-3" />
                          </button>
                        </div>

                        <p className="mt-2 text-[8.5px] font-medium text-muted-foreground">
                          Terms URL
                        </p>
                        <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-2 py-1.5">
                          {termsUrl ? (
                            <a
                              href={termsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="min-w-0 flex-1 truncate font-mono text-[9px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
                            >
                              {termsUrl}
                            </a>
                          ) : (
                            <span className="min-w-0 flex-1 truncate font-mono text-[9px] text-muted-foreground">
                              Loading…
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopy(termsUrl)}
                            aria-label="Copy terms URL"
                            className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                          >
                            <Copy className="size-3" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <p className="mt-1.5 text-[9px] leading-relaxed text-muted-foreground">
                      For personal Restricted mode Enable Banking does not
                      verify these links. Keep Centuro running while you
                      register. If the form rejects these local legal links, use
                      any public page you control.
                    </p>

                    <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/25 px-2 py-1.5">
                      <code className="min-w-0 flex-1 truncate font-mono text-[9px] text-muted-foreground">
                        {redirectUrl || "Loading callback URL…"}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy(redirectUrl)}
                        aria-label="Copy callback URL"
                        className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      >
                        <Copy className="size-3" />
                      </button>
                    </div>
                    <p className="mt-1 text-[9px] text-muted-foreground">
                      Enable Banking Production requires HTTPS. Centuro serves
                      this local callback on port 3443; add the exact URL under
                      Redirect URLs.
                    </p>
                    {redirectUrl && !redirectUrl.startsWith("https://") ? (
                      <p className="mt-1 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-2 py-1.5 text-[9px] leading-relaxed text-amber-700 dark:text-amber-300">
                        Enable Banking will reject this callback because it is
                        not HTTPS. Use the HTTPS address above.
                      </p>
                    ) : null}

                    <details className="mt-1">
                      <summary className="cursor-pointer text-[9px] text-muted-foreground underline underline-offset-2 hover:text-foreground">
                        Change callback URL
                      </summary>
                      <Input
                        value={redirectUrl}
                        onChange={(event) =>
                          setRedirectDraft(event.target.value)
                        }
                        aria-label="Callback URL"
                        className="mt-1.5 h-8 font-mono text-[9px]"
                      />
                    </details>

                    <p className="mt-2 rounded-lg border border-gold/20 bg-gold/[0.04] px-2 py-1.5 text-[9px] leading-relaxed text-muted-foreground">
                      After Register, open your application → Link accounts and
                      choose the bank where you already have an account. This is
                      what activates Restricted mode and lets Centuro read that
                      account. Centuro will never create an account at your bank.
                    </p>
                  </div>
                </li>

                <li className="flex gap-2.5">
                  <StepNumber>3</StepNumber>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium">
                      Add your private key
                    </p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                      Download the .pem file from Enable Banking, then upload it
                      here.
                    </p>

                    <form
                      onSubmit={handleSave}
                      className="mt-2 space-y-2.5"
                      autoComplete="off"
                    >
                      <label
                        htmlFor="key-file"
                        className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-border/90 bg-muted/20 px-3 py-2.5 text-left transition-colors hover:border-gold/40 hover:bg-gold/[0.035]"
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-card text-muted-foreground ring-1 ring-inset ring-border/70">
                          {keyFileName ? (
                            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-300" />
                          ) : (
                            <Upload className="size-4" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[10.5px] font-medium">
                            {keyFileName ?? "Upload your .pem file"}
                          </span>
                          <span className="mt-0.5 block text-[9px] text-muted-foreground">
                            It stays in your local vault.
                          </span>
                        </span>
                        <input
                          id="key-file"
                          type="file"
                          accept=".pem,.key,text/plain"
                          className="sr-only"
                          onChange={async (event) => {
                            const file = event.target.files?.[0];
                            if (file) await handleKeyFile(file);
                            event.target.value = "";
                          }}
                        />
                      </label>

                      {keyHint ? (
                        <p className="text-[9px] leading-relaxed text-muted-foreground">
                          {keyHint}
                        </p>
                      ) : null}

                      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_5rem]">
                        <div>
                          <label
                            htmlFor="app-id"
                            className="text-[9.5px] font-medium"
                          >
                            Application ID
                          </label>
                          <Input
                            id="app-id"
                            value={appId}
                            onChange={(event) => setAppId(event.target.value)}
                            placeholder="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
                            className="mt-1 h-9 font-mono text-[10px]"
                            required
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="country"
                            className="text-[9.5px] font-medium"
                          >
                            Country
                          </label>
                          <Input
                            id="country"
                            value={country}
                            onChange={(event) =>
                              setCountryDraft(
                                event.target.value
                                  .replace(/[^a-zA-Z]/g, "")
                                  .slice(0, 2)
                                  .toUpperCase(),
                              )
                            }
                            placeholder="IE"
                            maxLength={2}
                            className="mt-1 h-9 text-center font-mono text-[11px] uppercase"
                            required
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setPasteKey((current) => !current)}
                        className="text-[9px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
                      >
                        {pasteKey
                          ? "Hide manual key entry"
                          : "Paste the key manually"}
                      </button>

                      {pasteKey ? (
                        <div>
                          <label
                            htmlFor="private-key"
                            className="text-[9.5px] font-medium"
                          >
                            Private key (.pem)
                          </label>
                          <textarea
                            id="private-key"
                            value={privateKey}
                            onChange={(event) => {
                              setPrivateKey(event.target.value);
                              setKeyFileName(null);
                            }}
                            placeholder="-----BEGIN PRIVATE KEY-----&#10;…&#10;-----END PRIVATE KEY-----"
                            rows={4}
                            required
                            spellCheck={false}
                            className="mt-1 w-full resize-y rounded-xl border border-input bg-card px-3 py-2 font-mono text-[10px] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                          />
                        </div>
                      ) : null}

                      <HelpDetails summary="Need help?">
                        <p>
                          <span className="font-medium text-foreground">
                            Key rejected:
                          </span>{" "}
                          use the .pem exactly as downloaded. The App ID is
                          usually the file name without .pem.
                        </p>
                        <p>
                          <span className="font-medium text-foreground">
                            No banks later:
                          </span>{" "}
                          in Enable Banking, open your app → Link accounts and
                          approve them.
                        </p>
                        <a
                          href={ENABLE_BANKING_DOCS}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2"
                        >
                          Enable Banking help
                          <ExternalLink className="size-2.5" />
                        </a>
                      </HelpDetails>

                      <Button
                        type="submit"
                        className="h-10 w-full"
                        disabled={saving || !privateKey || !appId}
                      >
                        {saving ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <FileKey className="size-4" />
                        )}
                        {saving
                          ? "Checking with Enable Banking…"
                          : "Verify and save"}
                      </Button>
                    </form>
                  </div>
                </li>
              </ol>
            </Card>
          )}

          {connection.configured && stage === "account" ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-full text-[10px]"
              onClick={() => setStageOverride(null)}
            >
              <ArrowLeft className="size-3" />
              Back to saved key
            </Button>
          ) : null}
        </section>
      </main>
    </div>
  );
}
