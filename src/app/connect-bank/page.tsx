"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  ArrowRight,
  Check,
  ExternalLink,
  Eye,
  Landmark,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/components/finance-provider";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

const SECURITY = [
  {
    icon: Eye,
    title: "Read-only by design",
    description:
      "Centuro can read balances and transactions — never move money, create payments or change your account.",
  },
  {
    icon: UserCheck,
    title: "Consent stays with you",
    description:
      "Access is granted inside your bank, time-limited, and can be revoked whenever you want. No passwords are shared.",
  },
  {
    icon: ShieldCheck,
    title: "Your own Enable Banking app",
    description:
      "This instance uses the application and private key you created. Nothing is shared with other Centuro users.",
  },
];

export default function ConnectBankPage() {
  const router = useRouter();
  const {
    ready,
    connection,
    syncing,
    syncBank,
    disconnectBank,
    connectionError,
  } = useFinance();

  useEffect(() => {
    if (ready && !connection.connected) router.replace("/setup");
  }, [ready, connection.connected, router]);

  if (!ready) return <PageSkeleton />;

  if (!connection.connected) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <div className="flex flex-col items-center gap-2 text-center">
          <Loader2 className="size-5 animate-spin text-gold-deep dark:text-gold" />
          <p className="text-[11px] text-muted-foreground">Opening the bank setup…</p>
        </div>
      </div>
    );
  }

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

  const handleSync = async () => {
    const ok = await syncBank();
    if (ok) {
      toast.success("Bank synced", {
        description: "Balances and transactions are up to date.",
      });
    } else {
      toast.error("Could not sync", {
        description: connectionError ?? "Check the connection and try again.",
      });
    }
  };

  const handleDisconnect = async (institution: string) => {
    if (
      !window.confirm(
        `Disconnect ${institution}? Its local transactions will be removed from Centuro. Your other banks stay connected.`,
      )
    ) {
      return;
    }

    const wasLast = bankConnections.length <= 1;
    try {
      await disconnectBank(institution);
      toast.info(`${institution} disconnected`);
      if (wasLast) router.replace("/setup");
    } catch (error) {
      toast.error("Could not disconnect", {
        description: error instanceof Error ? error.message : "Try again.",
      });
    }
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={
          <>
            <Landmark className="size-3.5" />
            Open Banking · Enable Banking
          </>
        }
        title="Your banks, connected."
        description="Centuro reads the accounts you approved across every connected bank, stores the data on this device, and refreshes it when you ask. No statement files and no shared credentials."
        actions={
          <Badge variant="brand" className="h-8 gap-1.5 px-3 text-[10px]">
            <span className="size-1 rounded-full bg-brand" />
            Connected
          </Badge>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="relative overflow-hidden p-5 sm:p-6">
          <div className="pointer-events-none absolute -right-20 -top-24 size-56 rounded-full bg-gold/[0.06]" />
          <div className="relative">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#0a1a2b] text-white ring-1 ring-inset ring-white/10">
                  <Landmark className="size-5" />
                </span>
                <div>
                  <p className="text-[14px] font-semibold tracking-[-0.015em]">
                    {bankConnections.length}{" "}
                    {bankConnections.length === 1 ? "bank" : "banks"}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {totalAccounts}{" "}
                    {totalAccounts === 1 ? "account" : "accounts"} · read-only
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-2.5 py-1 text-[9px] font-medium text-muted-foreground">
                <Lock className="size-2.5" />
                Consent stored securely
              </span>
            </div>

            <h2 className="mt-5 max-w-[430px] text-[24px] font-semibold leading-[1.12] tracking-[-0.045em] sm:text-[27px]">
              Real balances. Real transactions.
            </h2>
            <p className="mt-2.5 max-w-[500px] text-[11.5px] leading-relaxed text-muted-foreground">
              The numbers on Home and Spending come from these accounts. Centuro refreshes them
              from Enable Banking and keeps a private cache so the app opens instantly.
            </p>

            <div className="mt-5 space-y-3">
              {bankConnections.some((bank) => bank.expired) ? (
                <p className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3 text-[10px] leading-relaxed text-amber-700 dark:text-amber-300">
                  One or more consents have expired. Reconnect that bank from Setup; your other banks stay connected.
                </p>
              ) : null}
              {bankConnections.map((bank) => (
                <div
                  key={bank.institution}
                  className="rounded-xl border border-border/70 bg-card/60 p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold">{bank.institution}</p>
                      <p className="mt-0.5 text-[9.5px] text-muted-foreground">
                        {bank.accounts.length}{" "}
                        {bank.accounts.length === 1 ? "account" : "accounts"}
                        {bank.expired ? " · consent expired" : " · read-only"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {bank.expired ? (
                        <Button asChild variant="secondary" size="sm" className="h-8 text-[10px]">
                          <Link href="/setup">Reconnect</Link>
                        </Button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleDisconnect(bank.institution)}
                        className="text-[9px] text-muted-foreground underline underline-offset-2 hover:text-coral"
                      >
                        Disconnect
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 space-y-2">
                    {bank.accounts.length === 0 ? (
                      <p className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3 text-[10px] leading-relaxed text-amber-700 dark:text-amber-300">
                        No accounts are linked. In Enable Banking, open your application →{" "}
                        <span className="font-medium">Link accounts</span>, approve the accounts, then
                        reconnect from Setup.
                      </p>
                    ) : (
                      bank.accounts.map((account) => (
                        <div
                          key={account.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/15 px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[11.5px] font-medium">{account.name}</p>
                            <p className="mt-0.5 text-[9.5px] text-muted-foreground">
                              {account.iban ? `IBAN ••${account.iban.slice(-4)}` : "Connected account"} ·{" "}
                              {account.currency}
                            </p>
                          </div>
                          <span className="number-tabular shrink-0 text-[12.5px] font-semibold">
                            {account.balance === null ? "—" : formatCurrency(account.balance)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" onClick={handleSync} disabled={syncing} className="h-9">
                <RefreshCw className={syncing ? "size-3.5 animate-spin" : "size-3.5"} />
                {syncing ? "Syncing…" : "Sync now"}
              </Button>
              <Button asChild variant="secondary" size="sm" className="h-9">
                <Link href="/setup">
                  <Plus className="size-3.5" />
                  Add another bank
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm" className="h-9">
                <Link href="/setup">
                  Manage banks
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </Card>

        <div className="space-y-3">
          <div className="rounded-2xl border border-border/80 bg-card p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-3.5 text-brand" />
              <p className="text-[11.5px] font-medium">How the connection works</p>
            </div>
            <div className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-muted-foreground">
              <p className="flex gap-2">
                <span className="text-gold">1.</span>
                You registered your own Enable Banking application.
              </p>
              <p className="flex gap-2">
                <span className="text-gold">2.</span>
                You approved this bank inside its own app.
              </p>
              <p className="flex gap-2">
                <span className="text-gold">3.</span>
                The session ID and account list are stored in your private Centuro vault.
              </p>
            </div>
            <a
              href="https://enablebanking.com/docs/api/quick-start/"
              target="_blank"
              rel="noreferrer"
              className="mt-2.5 inline-flex items-center gap-1 text-[9.5px] font-medium text-violet transition-opacity hover:opacity-75"
            >
              Enable Banking API docs
              <ExternalLink className="size-2.5" />
            </a>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-4">
            <div className="flex items-center gap-2">
              <Lock className="size-3.5 text-muted-foreground" />
              <p className="text-[11.5px] font-medium">Keep this computer private</p>
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
              This local copy has no cloud login. Only this Windows account can open it. Keep the
              PC and your Windows account private; anyone who can use this PC can open Centuro.
            </p>
          </div>
        </div>
      </div>

      <section className="mt-4 grid gap-3 sm:grid-cols-3">
        {SECURITY.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="rounded-2xl border border-border/70 bg-card p-4">
              <span className="grid size-8 place-items-center rounded-xl bg-muted/60 text-muted-foreground ring-1 ring-inset ring-border/70">
                <Icon className="size-4" strokeWidth={1.8} />
              </span>
              <p className="mt-3 text-[11.5px] font-medium">{item.title}</p>
              <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
                {item.description}
              </p>
            </div>
          );
        })}
      </section>

      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-border/70 bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <p className="text-[11.5px] font-medium">Want to add a statement as well?</p>
          <p className="mt-0.5 max-w-[560px] text-[10px] leading-relaxed text-muted-foreground">
            The importer still handles Revolut and AIB CSV and Excel exports locally. Imported
            rows are kept next to your bank transactions and every goal plan updates immediately.
          </p>
        </div>
        <Button asChild variant="secondary" size="sm" className="h-9 shrink-0">
          <Link href="/import">
            Import a statement
            <Check className="size-3.5" />
          </Link>
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[9px] text-muted-foreground/70">
        <p className="flex items-center gap-1.5">
          <Landmark className="size-2.5" />
          Revolut, AIB and other banks are trademarks of their respective owners. Centuro is not
          affiliated with them.
        </p>
        <p className="flex items-center gap-1.5">
          <ArrowRight className="size-2.5" />
          Bank sync powered by Enable Banking
        </p>
      </div>
    </div>
  );
}
