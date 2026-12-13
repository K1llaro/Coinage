"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Link2,
  Pencil,
  Plus,
  ReceiptText,
  Repeat2,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/components/finance-provider";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { RecurringDialog } from "@/components/recurring/recurring-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  durationLabel,
  isRecurringActive,
  monthlyEquivalent,
  nextOccurrence,
  periodLabel,
  recurringSummary,
} from "@/lib/recurring";
import type { RecurringDraft, RecurringEntry, Transaction } from "@/lib/types";
import { cn, formatCurrency, formatDate, toISODate } from "@/lib/utils";

function money(value: number) {
  return formatCurrency(value, { decimals: value % 1 === 0 ? 0 : 2 });
}

function SummaryCard({
  label,
  value,
  hint,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  accent: "brand" | "coral" | "gold";
}) {
  const tile = {
    brand: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    coral: "bg-coral/10 text-coral",
    gold: "bg-gold/10 text-gold-deep dark:text-gold",
  }[accent];

  return (
    <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-[0_16px_50px_-48px_rgba(0,0,0,0.55)]">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
          {label}
        </p>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", tile)}>
          <Icon className="size-3.5" strokeWidth={2} />
        </span>
      </div>
      <p className="number-tabular mt-2.5 text-[23px] font-semibold leading-none tracking-[-0.045em]">
        {value}
      </p>
      <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">{hint}</p>
    </div>
  );
}

function RecurringCard({
  entry,
  transaction,
  onEdit,
}: {
  entry: RecurringEntry;
  transaction: Transaction | null;
  onEdit: () => void;
}) {
  const today = toISODate(new Date());
  const active = isRecurringActive(entry);
  const upcoming = entry.startDate > today;
  const ended = Boolean(entry.endDate && entry.endDate < today);
  const next = active ? nextOccurrence(entry) : null;
  const Icon = entry.kind === "income" ? ArrowDownLeft : ReceiptText;

  return (
    <div
      className={cn(
        "rounded-2xl border bg-card p-4 shadow-[0_16px_50px_-48px_rgba(0,0,0,0.5)]",
        active ? "border-border/80" : "border-border/50 opacity-70",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-xl",
            entry.kind === "income"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "bg-coral/10 text-coral",
          )}
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-[13px] font-semibold">{entry.name}</p>
            <Badge
              variant={entry.kind === "income" ? "brand" : "warning"}
              className="px-1.5 py-0 text-[8.5px]"
            >
              {entry.kind === "income" ? "Income" : "Required"}
            </Badge>
            {upcoming ? (
              <Badge variant="violet" className="px-1.5 py-0 text-[8.5px]">
                Upcoming
              </Badge>
            ) : ended ? (
              <Badge variant="muted" className="px-1.5 py-0 text-[8.5px]">
                Ended
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {money(entry.amount)} · {periodLabel(entry)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="number-tabular text-[15px] font-semibold">
            {money(monthlyEquivalent(entry))}
          </p>
          <p className="text-[9px] text-muted-foreground">per month</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border/60 pt-2.5 text-[9.5px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <CalendarClock className="size-3" />
          {active && next
            ? `Next ${formatDate(next, "long")}`
            : upcoming
              ? `Starts ${formatDate(entry.startDate, "long")}`
              : durationLabel(entry)}
        </span>
        <span>{durationLabel(entry)}</span>
        <span>{entry.category}</span>
        {transaction ? (
          <span className="flex min-w-0 items-center gap-1">
            <Link2 className="size-3 shrink-0" />
            <span className="truncate">
              {transaction.merchant} · {formatDate(transaction.date)}
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground/70">No linked transaction</span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onEdit}
          aria-label={`Edit ${entry.name}`}
          className="ml-auto size-7 shrink-0"
        >
          <Pencil className="size-3" />
        </Button>
      </div>
    </div>
  );
}

export default function RecurringPage() {
  const {
    ready,
    transactions,
    recurring,
    addRecurring,
    updateRecurring,
    deleteRecurring,
  } = useFinance();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringEntry | null>(null);

  const summary = useMemo(() => recurringSummary(recurring), [recurring]);
  const transactionById = useMemo(
    () => new Map(transactions.map((transaction) => [transaction.id, transaction])),
    [transactions],
  );
  const today = toISODate(new Date());
  const active = recurring.filter((entry) => isRecurringActive(entry));
  const upcoming = recurring.filter(
    (entry) => entry.startDate > today && (!entry.endDate || entry.endDate >= today),
  );
  const ended = recurring.filter(
    (entry) => Boolean(entry.endDate && entry.endDate < today),
  );

  if (!ready) return <PageSkeleton />;

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (entry: RecurringEntry) => {
    setEditing(entry);
    setDialogOpen(true);
  };

  const handleSave = (draft: RecurringDraft) => {
    if (editing) {
      updateRecurring(editing.id, draft);
      toast.success("Recurring entry updated", {
        description: `${draft.name} is now part of the plan.`,
      });
    } else {
      const created = addRecurring(draft);
      if (!created) {
        toast.error("Could not add the entry", { description: "Check the amount and dates." });
        return;
      }
      toast.success("Recurring entry added", {
        description: `${draft.name} is now in your plan.`,
      });
    }
    setDialogOpen(false);
    setEditing(null);
  };

  const handleDelete = () => {
    if (!editing) return;
    deleteRecurring(editing.id);
    toast.info("Recurring entry removed", {
      description: `${editing.name} is off the plan. No bank transactions changed.`,
    });
    setDialogOpen(false);
    setEditing(null);
  };

  const grouped = [
    { title: "Income", entries: active.filter((entry) => entry.kind === "income") },
    { title: "Required spending", entries: active.filter((entry) => entry.kind === "expense") },
  ];

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={
          <>
            <Repeat2 className="size-4" />
            Recurring · {formatDate(today, "long")}
          </>
        }
        title="Money that repeats."
        description="Salary, SUSI, rent, bills and other commitments — with the amount, rhythm and end date in one place. Coin can use this plan when it answers."
        actions={
          <Button
            size="sm"
            onClick={openNew}
            className="h-9 gap-1.5 bg-gold px-3.5 text-gold-foreground shadow-[0_12px_30px_-14px_rgba(234,179,8,0.75)] hover:brightness-105"
          >
            <Plus className="size-3.5" />
            Add recurring
          </Button>
        }
      />

      <section className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3">
        <SummaryCard
          label="Monthly income"
          value={money(summary.income)}
          hint={`${money(summary.annualIncome)} a year · active repeating income`}
          icon={ArrowDownLeft}
          accent="brand"
        />
        <SummaryCard
          label="Required spending"
          value={money(summary.expenses)}
          hint={`${money(summary.annualExpenses)} a year · rent, bills and commitments`}
          icon={ReceiptText}
          accent="coral"
        />
        <SummaryCard
          label="Left after required"
          value={money(summary.leftover)}
          hint={
            summary.income > 0
              ? `${Math.max(0, Math.round((summary.leftover / summary.income) * 100))}% of recurring income`
              : "Add income to see what the plan leaves"
          }
          icon={Wallet}
          accent="gold"
        />
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-gold/20 bg-gold/[0.045] px-3.5 py-3 text-[10.5px] leading-relaxed text-muted-foreground">
        <Repeat2 className="size-3.5 shrink-0 text-gold-deep dark:text-gold" />
        <span>
          This is a planning layer. It never creates or edits a bank transaction.
        </span>
        <Link
          href="/coach"
          className="ml-auto inline-flex shrink-0 items-center gap-1 font-medium text-foreground transition-opacity hover:opacity-70"
        >
          Tell Coin to add one
          <ArrowUpRight className="size-3" />
        </Link>
      </div>

      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.025em]">The plan</h2>
            <p className="mt-0.5 text-[10.5px] text-muted-foreground">
              {summary.activeCount > 0
                ? `${summary.activeCount} active ${summary.activeCount === 1 ? "entry" : "entries"} · ${money(summary.leftover)} left each month`
                : "Add salary, SUSI, rent or another repeating amount."}
            </p>
          </div>
          {recurring.length > 0 ? (
            <span className="text-[9.5px] text-muted-foreground">
              {recurring.length} {recurring.length === 1 ? "entry" : "entries"} · tap edit to change
            </span>
          ) : null}
        </div>

        {recurring.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/90 bg-card px-6 py-12 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-gold/10 text-gold-deep dark:text-gold">
              <Repeat2 className="size-7" />
            </span>
            <p className="mt-3 text-[15px] font-semibold">Give the month a rhythm</p>
            <p className="mt-1 max-w-[390px] text-[11px] leading-relaxed text-muted-foreground">
              Add your salary and the bills you must pay, or ask Coin in chat. A linked transaction
              fills in the details for you.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={openNew}>
                <Plus className="size-3.5" />
                Add first entry
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/coach">Ask Coin</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map((group) =>
              group.entries.length > 0 ? (
                <div key={group.title}>
                  <div className="mb-2 flex items-center gap-2 px-0.5">
                    <span className="size-1.5 rounded-full bg-gold" />
                    <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      {group.title}
                    </h3>
                  </div>
                  <div className="grid gap-2.5 lg:grid-cols-2">
                    {group.entries.map((entry) => (
                      <RecurringCard
                        key={entry.id}
                        entry={entry}
                        transaction={
                          entry.transactionId
                            ? (transactionById.get(entry.transactionId) ?? null)
                            : null
                        }
                        onEdit={() => openEdit(entry)}
                      />
                    ))}
                  </div>
                </div>
              ) : null,
            )}

            {upcoming.length > 0 ? (
              <div>
                <div className="mb-2 flex items-center gap-2 px-0.5">
                  <span className="size-1.5 rounded-full bg-violet/50" />
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Upcoming
                  </h3>
                </div>
                <div className="grid gap-2.5 lg:grid-cols-2">
                  {upcoming.map((entry) => (
                    <RecurringCard
                      key={entry.id}
                      entry={entry}
                      transaction={
                        entry.transactionId
                          ? (transactionById.get(entry.transactionId) ?? null)
                          : null
                      }
                      onEdit={() => openEdit(entry)}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {ended.length > 0 ? (
              <div>
                <div className="mb-2 flex items-center gap-2 px-0.5">
                  <span className="size-1.5 rounded-full bg-muted-foreground/40" />
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Ended
                  </h3>
                </div>
                <div className="grid gap-2.5 lg:grid-cols-2">
                  {ended.map((entry) => (
                    <RecurringCard
                      key={entry.id}
                      entry={entry}
                      transaction={
                        entry.transactionId
                          ? (transactionById.get(entry.transactionId) ?? null)
                          : null
                      }
                      onEdit={() => openEdit(entry)}
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>

      <div className="mt-5 flex items-start gap-2 rounded-xl border border-border/70 bg-muted/20 p-3 text-[9.5px] leading-relaxed text-muted-foreground">
        <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-violet" />
        Monthly figures convert weekly, fortnightly and custom intervals to an average so you can
        compare them. The actual due date follows the start date and cadence you set.
      </div>

      <RecurringDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
        entry={editing}
        transactions={transactions}
        onSave={handleSave}
        onDelete={handleDelete}
      />
    </div>
  );
}
