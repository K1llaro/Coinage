"use client";

import { useState } from "react";
import {
  CalendarClock,
  Repeat2,
  Trash2,
} from "lucide-react";
import { CoinMark } from "@/components/brand/coin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EDITABLE_CATEGORIES } from "@/lib/categories";
import {
  RECURRING_KIND_LABELS,
  RECURRING_PERIOD_PRESETS,
  RECURRING_UNIT_LABELS,
  durationLabel,
  monthlyEquivalent,
  nextOccurrence,
  normalizeRecurringDraft,
  periodLabel,
  presetFor,
  type RecurringPreset,
} from "@/lib/recurring";
import type {
  Category,
  RecurringDraft,
  RecurringEntry,
  RecurringKind,
  RecurringPeriodUnit,
  Transaction,
} from "@/lib/types";
import { formatCurrency, formatDate, toISODate } from "@/lib/utils";

function parseMoney(value: string) {
  const normalized = value.replace(/\s/g, "").replace(",", ".");
  if (!normalized) return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function transactionLabel(transaction: Transaction) {
  return `${formatDate(transaction.date)} · ${transaction.merchant} · ${formatCurrency(
    Math.abs(transaction.amount),
    { decimals: 2 },
  )}`;
}

function RecurringForm({
  entry,
  transactions,
  onSave,
  onDelete,
  onCancel,
}: {
  entry: RecurringEntry | null;
  transactions: Transaction[];
  onSave: (draft: RecurringDraft) => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const initialTransactionId =
    entry?.transactionId && transactions.some((transaction) => transaction.id === entry.transactionId)
      ? entry.transactionId
      : "__none__";
  const [kind, setKind] = useState<RecurringKind>(entry?.kind ?? "income");
  const [name, setName] = useState(entry?.name ?? "");
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const [preset, setPreset] = useState<RecurringPreset>(presetFor(entry));
  const [periodCount, setPeriodCount] = useState(String(entry?.periodCount ?? 1));
  const [periodUnit, setPeriodUnit] = useState<RecurringPeriodUnit>(
    entry?.periodUnit ?? "months",
  );
  const [startDate, setStartDate] = useState(entry?.startDate ?? toISODate(new Date()));
  const [endDate, setEndDate] = useState(entry?.endDate ?? "");
  const [category, setCategory] = useState<Category>(
    entry?.category ?? (entry?.kind === "expense" ? "Housing" : "Income"),
  );
  const [transactionId, setTransactionId] = useState(initialTransactionId);
  const [error, setError] = useState("");

  const categories = Array.from(
    new Set([
      ...EDITABLE_CATEGORIES,
      ...transactions.map((transaction) => transaction.category),
    ]),
  );

  const draft: RecurringDraft = {
    kind,
    name: name.trim(),
    amount: parseMoney(amount),
    periodCount: Number(periodCount),
    periodUnit,
    startDate,
    endDate: endDate || null,
    category,
    transactionId: transactionId === "__none__" ? null : transactionId,
  };
  const normalized = normalizeRecurringDraft(draft);
  const monthly = normalized ? monthlyEquivalent(normalized) : 0;
  const next = normalized ? nextOccurrence(normalized) : null;

  const handleKindChange = (value: string) => {
    const nextKind = value as RecurringKind;
    setKind(nextKind);
    if (nextKind === "income") {
      setCategory("Income");
    } else if (category === "Income") {
      setCategory("Other");
    }
    setError("");
  };

  const handlePresetChange = (value: string) => {
    const nextPreset = value as RecurringPreset;
    setPreset(nextPreset);
    const presetConfig = RECURRING_PERIOD_PRESETS.find((item) => item.value === nextPreset);
    if (presetConfig && nextPreset !== "custom") {
      setPeriodCount(String(presetConfig.count));
      setPeriodUnit(presetConfig.unit);
    }
    setError("");
  };

  const handleTransactionChange = (value: string) => {
    setTransactionId(value);
    if (value === "__none__") {
      setError("");
      return;
    }
    const transaction = transactions.find((item) => item.id === value);
    if (!transaction) return;
    setName(transaction.merchant);
    setAmount(String(Math.abs(transaction.amount)));
    setStartDate(transaction.date);
    setKind(transaction.amount >= 0 ? "income" : "expense");
    setCategory(transaction.category);
    if (!entry) {
      setPreset("monthly");
      setPeriodCount("1");
      setPeriodUnit("months");
    }
    setError("");
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setError("Give this entry a short name, like “SUSI” or “Rent”.");
      return;
    }
    if (parseMoney(amount) <= 0) {
      setError("Set an amount above €0.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      setError("Choose a valid start date.");
      return;
    }
    if (endDate && endDate < startDate) {
      setError("The end date must be on or after the start date.");
      return;
    }
    if (Number(periodCount) < 1 || !Number.isInteger(Number(periodCount))) {
      setError("The interval must be at least one whole day, week or month.");
      return;
    }
    if (!normalized) {
      setError("Check the amount, period and dates.");
      return;
    }
    setError("");
    onSave(normalized);
  };

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <div className="mb-2 flex items-center gap-2.5">
          <CoinMark className="size-8" />
          <DialogTitle>{entry ? "Edit recurring entry" : "Add recurring entry"}</DialogTitle>
        </div>
        <DialogDescription>
          Put salary, SUSI, rent or another repeating amount into the plan. It stays on this PC
          and never changes a bank transaction.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-3.5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium" htmlFor="recurring-kind">
              What is it?
            </label>
            <Select value={kind} onValueChange={handleKindChange}>
              <SelectTrigger id="recurring-kind" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="income">{RECURRING_KIND_LABELS.income}</SelectItem>
                <SelectItem value="expense">{RECURRING_KIND_LABELS.expense}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium" htmlFor="recurring-category">
              Category
            </label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="recurring-category" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categories.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium" htmlFor="recurring-name">
              Name
            </label>
            <Input
              id="recurring-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
              placeholder={kind === "income" ? "SUSI" : "Rent"}
              maxLength={80}
              autoComplete="off"
              autoFocus={!entry}
              className="h-10"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium" htmlFor="recurring-amount">
              Amount
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-muted-foreground">
                €
              </span>
              <Input
                id="recurring-amount"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setError("");
                }}
                placeholder="865"
                className="h-10 pl-7"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-medium" htmlFor="recurring-transaction">
            Link an existing transaction <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Select value={transactionId} onValueChange={handleTransactionChange}>
            <SelectTrigger id="recurring-transaction" className="h-10 w-full">
              <SelectValue placeholder="Choose a transaction" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">No linked transaction</SelectItem>
              {transactions.map((transaction) => (
                <SelectItem key={transaction.id} value={transaction.id}>
                  {transactionLabel(transaction)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
            Choosing a transaction fills in its merchant, amount, date and category. It stays a
            plan, not a duplicate charge.
          </p>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
          <div className="flex items-center gap-2">
            <Repeat2 className="size-3.5 text-gold-deep dark:text-gold" />
            <p className="text-[11px] font-medium">How often?</p>
          </div>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <Select value={preset} onValueChange={handlePresetChange}>
              <SelectTrigger className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RECURRING_PERIOD_PRESETS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {preset === "custom" ? (
              <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-2">
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={periodCount}
                  onChange={(event) => {
                    setPeriodCount(event.target.value);
                    setError("");
                  }}
                  aria-label="Custom interval count"
                  className="h-10"
                />
                <Select
                  value={periodUnit}
                  onValueChange={(value) => {
                    setPeriodUnit(value as RecurringPeriodUnit);
                    setError("");
                  }}
                >
                  <SelectTrigger className="h-10 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(RECURRING_UNIT_LABELS) as RecurringPeriodUnit[]).map((unit) => (
                      <SelectItem key={unit} value={unit}>
                        {RECURRING_UNIT_LABELS[unit]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="flex items-center rounded-xl border border-border/70 bg-card/60 px-3 text-[11px] text-muted-foreground">
                {periodLabel(draft)}
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium" htmlFor="recurring-start">
              Starts
            </label>
            <Input
              id="recurring-start"
              type="date"
              value={startDate}
              onChange={(event) => {
                setStartDate(event.target.value);
                setError("");
              }}
              className="h-10"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium" htmlFor="recurring-end">
              Ends <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              id="recurring-end"
              type="date"
              min={startDate}
              value={endDate}
              onChange={(event) => {
                setEndDate(event.target.value);
                setError("");
              }}
              className="h-10"
            />
            <p className="mt-1 text-[9.5px] text-muted-foreground">
              Leave blank for an ongoing arrangement.
            </p>
          </div>
        </div>

        {normalized ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-gold/20 bg-gold/[0.045] px-3 py-2.5 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <CalendarClock className="size-3 text-gold-deep dark:text-gold" />
              {formatCurrency(monthly, { decimals: monthly % 1 === 0 ? 0 : 2 })} / month
            </span>
            <span>{durationLabel(draft)}</span>
            {next ? <span>Next: {formatDate(next, "long")}</span> : null}
            <Badge variant={kind === "income" ? "brand" : "warning"} className="ml-auto px-1.5 py-0 text-[8.5px]">
              {RECURRING_KIND_LABELS[kind]}
            </Badge>
          </div>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-[10.5px] text-coral"
          >
            {error}
          </p>
        ) : null}

        <p className="text-[9.5px] leading-relaxed text-muted-foreground">
          Stored locally. The monthly figure is an average for planning; the actual amount and
          cadence stay exactly as you set them.
        </p>
      </div>

      <DialogFooter className="sm:justify-between">
        <div>
          {entry ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-coral"
              onClick={() => {
                if (
                  window.confirm(
                    `Delete “${entry.name}” from the recurring plan? This does not change any bank transaction.`,
                  )
                ) {
                  onDelete();
                }
              }}
            >
              <Trash2 className="size-3.5" />
              Delete
            </Button>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm">
            {entry ? "Save changes" : "Add to plan"}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

export function RecurringDialog({
  open,
  onOpenChange,
  entry,
  transactions,
  onSave,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entry: RecurringEntry | null;
  transactions: Transaction[];
  onSave: (draft: RecurringDraft) => void;
  onDelete: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-[590px]">
        {open ? (
          <RecurringForm
            key={entry?.id ?? "new"}
            entry={entry}
            transactions={transactions}
            onSave={onSave}
            onDelete={onDelete}
            onCancel={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
