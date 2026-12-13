"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import {
  ArrowUpRight,
  ChevronsUpDown,
  CircleHelp,
  Landmark,
  LayoutDashboard,
  Loader2,
  ReceiptText,
  RefreshCw,
  Repeat2,
  Settings2,
  Sparkles,
  UploadCloud,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/components/finance-provider";
import { Logo } from "@/components/brand/logo";
import { CoinMark } from "@/components/brand/coin";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn, initials } from "@/lib/utils";

const NAV: ReadonlyArray<{
  href: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}> = [
  { href: "/", label: "Home", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/transactions", label: "Spending", shortLabel: "Spending", icon: ReceiptText },
  { href: "/recurring", label: "Recurring", shortLabel: "Plan", icon: Repeat2 },
  { href: "/import", label: "Import", shortLabel: "Import", icon: UploadCloud },
  { href: "/connect-bank", label: "Bank", shortLabel: "Bank", icon: Landmark },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function ProfileMenu({ compact = false, hosted = false }: { compact?: boolean; hosted?: boolean }) {
  const { profile, connection, syncBank, syncing } = useFinance();

  const handleSync = async () => {
    const ok = await syncBank();
    if (ok) {
      toast.success("Bank synced", {
        description: "Your latest transactions are now in Centuro.",
      });
    } else {
      toast.error("Could not sync the bank", {
        description: "Open Bank to check the connection.",
      });
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Open profile menu"
          className={cn(
            "group flex items-center gap-2.5 rounded-xl text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/40",
            compact
              ? "p-0.5 hover:opacity-85"
              : "w-full border border-border/70 bg-card p-2 hover:bg-muted/60",
          )}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#facc15,#f59e0b)] text-[10px] font-bold tracking-tight text-[#2a1c00] ring-2 ring-background">
            {initials(profile.name)}
          </span>
          {compact ? null : (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium leading-tight">
                  {profile.name}
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
                  {profile.plan}
                </span>
              </span>
              <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={compact ? "end" : "start"}
        side={compact ? "bottom" : "top"}
        className="w-[248px]"
      >
        <DropdownMenuLabel>
          {connection.connected ? connection.institution : "This PC"}
        </DropdownMenuLabel>
        <div className="px-2.5 pb-2">
          <p className="truncate text-[12px] font-medium">{profile.email}</p>
          <p className="mt-0.5 text-[10.5px] text-muted-foreground">{profile.city}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={handleSync} disabled={!connection.connected || syncing}>
          <RefreshCw className={syncing ? "animate-spin" : undefined} />
          Sync bank now
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/setup">
            <Settings2 />
            Bank setup
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/coach">
            <CircleHelp />
            Ask Coin for help
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <div className="flex items-center justify-between px-2.5 py-1.5">
          <span className="text-[11.5px] text-muted-foreground">On this PC</span>
          <span
            className={cn(
              "size-1.5 rounded-full",
              connection.connected ? "bg-brand" : "bg-gold",
            )}
          />
        </div>
        {hosted ? (
          <form action="/auth/freebuff/signout" method="post" className="px-2.5 pb-1.5">
            <button
              type="submit"
              className="w-full rounded-lg py-1.5 text-left text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
            >
              Sign out
            </button>
          </form>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AskCoinShortcut() {
  return (
    <Link
      href="/coach"
      className="group relative block overflow-hidden rounded-2xl border border-gold/25 bg-card p-3.5 transition-colors hover:border-gold/45"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(110%_130%_at_0%_0%,rgba(245,197,66,0.1),transparent_58%)]" />
      <div className="relative z-10">
        <div className="flex items-center gap-2">
          <CoinMark className="size-7" />
          <span className="text-[12.5px] font-semibold">Ask Coin</span>
          <ArrowUpRight className="ml-auto size-3.5 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          Stress-test a goal or ask where this month&apos;s money went.
        </p>
      </div>
    </Link>
  );
}

export function AppShell({ children, hosted = false }: { children: ReactNode; hosted?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, connection } = useFinance();
  const isSetup = pathname === "/setup";

  useEffect(() => {
    if (
      !isSetup &&
      ready &&
      (!connection.connected || !connection.aiConfigured)
    ) {
      router.replace("/setup");
    }
  }, [isSetup, ready, connection.connected, connection.aiConfigured, router]);

  if (isSetup) return <>{children}</>;

  if (!ready || !connection.connected || !connection.aiConfigured) {
    return (
      <div className="grid min-h-screen place-items-center bg-background px-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="relative grid size-12 place-items-center">
            <span className="absolute inset-0 animate-pulse rounded-full bg-gold/10" />
            <Loader2 className="size-5 animate-spin text-gold-deep dark:text-gold" />
          </span>
          <div>
            <p className="text-[14px] font-medium">Opening your local workspace…</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {ready
                ? !connection.connected
                  ? "Connect a bank to unlock Centuro."
                  : "Add your Gemini key to unlock Centuro."
                : "Reading the connection stored on this device."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[252px] flex-col border-r border-border/70 bg-[var(--sidebar)] lg:flex">
        <div className="px-5 pb-7 pt-6">
          <Link href="/" className="inline-flex rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
            <Logo />
          </Link>
        </div>

        <nav className="flex-1 px-3">
          <p className="mb-2 px-3 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
            Your money
          </p>
          <div className="space-y-1">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[12.5px] font-medium transition-colors",
                    active
                      ? "bg-card text-foreground ring-1 ring-border/70"
                      : "text-muted-foreground hover:bg-card/70 hover:text-foreground",
                  )}
                >
                  {active ? (
                    <span className="absolute -left-3 h-5 w-[2px] rounded-r-full bg-gold" />
                  ) : null}
                  <span
                    className={cn(
                      "grid size-7 place-items-center rounded-lg transition-colors",
                      active
                        ? "bg-gold/10 text-gold-deep dark:text-gold"
                        : "bg-transparent text-muted-foreground group-hover:bg-muted group-hover:text-foreground",
                    )}
                  >
                    <Icon className="size-[15px]" strokeWidth={1.9} />
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="mt-6 px-1">
            <AskCoinShortcut />
          </div>
        </nav>

        <div className="p-3 pt-4">
          <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-dashed border-border/80 px-3 py-2 text-[10px] leading-relaxed text-muted-foreground">
            <span className="pulse-dot size-1.5 shrink-0 rounded-full bg-brand" />
            <span className="truncate">
              {connection.institution} · {connection.accounts.length}{" "}
              {connection.accounts.length === 1 ? "account" : "accounts"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="min-w-0 flex-1">
              <ProfileMenu hosted={hosted} />
            </div>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-[60px] items-center justify-between border-b border-border/60 bg-background px-4 lg:hidden">
        <Link href="/" className="inline-flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
          <Logo compact />
          <span className="text-[16px] font-semibold tracking-[-0.045em]">Centuro</span>
        </Link>
        <div className="flex items-center gap-1.5">
          <Link
            href="/coach"
            aria-label="Ask Coin"
            className="grid size-9 place-items-center rounded-xl border border-gold/25 bg-gold/[0.07] text-gold-deep transition-colors hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 dark:text-gold"
          >
            <Sparkles className="size-4" />
          </Link>
          <ThemeToggle />
          <ProfileMenu compact hosted={hosted} />
        </div>
      </header>

      <main className="lg:pl-[252px]">
        <div className="mx-auto w-full max-w-[1260px] px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-12 lg:pt-8">
          {children}
          <footer className="mt-12 hidden items-center justify-between border-t border-border/60 pt-5 text-[10.5px] text-muted-foreground lg:flex">
            <span>© 2026 Centuro · Built for Ireland</span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-gold" />
              Local app · this PC only
            </span>
          </footer>
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border/70 bg-[var(--sidebar)] pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto grid h-[62px] max-w-lg grid-cols-5 px-2">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[9px] font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "grid h-7 w-10 place-items-center rounded-lg transition-colors",
                    active ? "bg-gold/10 text-gold-deep dark:text-gold" : "text-muted-foreground",
                  )}
                >
                  <Icon className="size-[18px]" strokeWidth={active ? 2.2 : 1.8} />
                </span>
                <span className={cn(active && "font-semibold")}>{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
