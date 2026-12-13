"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowDownUp,
  ArrowUpRight,
  FilterX,
  ReceiptText,
  Search,
  UploadCloud,
  WalletCards,
} from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/components/finance-provider";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { MonthSwitcher } from "@/components/month-switcher";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TransactionRow,
  TransactionTableHeader,
} from "@/components/transactions/transaction-row";
import { getMonthStats } from "@/lib/analytics";
import { EDITABLE_CATEGORIES } from "@/lib/categories";
import { BANKS, CATEGORY_NAMES, type Category } from "@/lib/types";
import { cn, formatCurrency, monthLabel } from "@/lib/utils";

type Direction = "all" | "spending" | "income";
type Sort = "newest" | "oldest" | "largest";

const PAGE_SIZE = 18;

export default function TransactionsPage() {
  const {
    ready,
    transactions,
    selectedMonth,
    updateTransactionCategory,
  } = useFinance();

  const [query, setQuery] = useState("");
  const [bank, setBank] = useState("all");
  const [category, setCategory] = useState("all");
  const [direction, setDirection] = useState<Direction>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const monthTransactions = useMemo(
    () => transactions.filter((transaction) => transaction.date.startsWith(selectedMonth)),
    [transactions, selectedMonth],
  );

  const stats = useMemo(
    () => getMonthStats(transactions, selectedMonth),
    [transactions, selectedMonth],
  );
  const categoryOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...EDITABLE_CATEGORIES,
          ...monthTransactions.map((transaction) => transaction.category),
        ]),
      ).filter(Boolean),
    [monthTransactions],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const result = monthTransactions.filter((transaction) => {
      if (bank !== "all" && transaction.bank !== bank) return false;
      if (category !== "all" && transaction.category !== category) return false;
      if (direction === "spending" && transaction.amount >= 0) return false;
      if (direction === "income" && transaction.amount <= 0) return false;
      if (!normalized) return true;
      return (
        transaction.merchant.toLowerCase().includes(normalized) ||
        transaction.description.toLowerCase().includes(normalized) ||
        transaction.category.toLowerCase().includes(normalized) ||
        (transaction.tags ?? []).some((tag) => tag.toLowerCase().includes(normalized)) ||
        transaction.amount.toFixed(2).includes(normalized)
      );
    });

    return result.sort((a, b) => {
      if (sort === "oldest") return a.date.localeCompare(b.date);
      if (sort === "largest") return Math.abs(b.amount) - Math.abs(a.amount);
      return b.date.localeCompare(a.date);
    });
  }, [monthTransactions, query, bank, category, direction, sort]);

  const hasFilters =
    query.trim() !== "" ||
    bank !== "all" ||
    category !== "all" ||
    direction !== "all" ||
    sort !== "newest";

  const clearFilters = () => {
    setQuery("");
    setBank("all");
    setCategory("all");
    setDirection("all");
    setSort("newest");
  };

  const handleCategoryChange = (id: string, nextCategory: Category, merchant: string) => {
    updateTransactionCategory(id, nextCategory);
    toast.success("Category updated", {
      description: `${merchant} is now filed under ${nextCategory}. Coin's goal plan updates instantly.`,
    });
  };

  if (!ready) return <PageSkeleton />;

  const visible = filtered.slice(0, limit);
  const incomeTotal = monthTransactions
    .filter((transaction) => transaction.amount > 0)
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={
          <>
            <span className="size-1.5 rounded-full bg-brand" />
            {monthLabel(selectedMonth)}
          </>
        }
        title="Transactions"
        description="Every euro, across your connected accounts. Search, filter and correct a category in one tap — Coin's goal plan follows your changes."
        actions={
          <>
            <MonthSwitcher />
            <Button asChild size="sm" className="h-9 gap-1.5 px-3.5">
              <Link href="/import">
                <UploadCloud className="size-3.5" />
                Import
              </Link>
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-3 divide-x divide-border/60 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
        <div className="p-3.5 sm:p-4">
          <p className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
            Transactions
          </p>
          <p className="number-tabular mt-1.5 text-[18px] font-semibold tracking-[-0.03em] sm:text-[20px]">
            {stats.transactionCount}
          </p>
        </div>
        <div className="p-3.5 sm:p-4">
          <p className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
            Money out
          </p>
          <p className="number-tabular mt-1.5 text-[18px] font-semibold tracking-[-0.03em] text-coral sm:text-[20px]">
            {formatCurrency(stats.expenses, { decimals: 0 })}
          </p>
        </div>
        <div className="p-3.5 sm:p-4">
          <p className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
            Money in
          </p>
          <p className="number-tabular mt-1.5 text-[18px] font-semibold tracking-[-0.03em] text-emerald-700 dark:text-emerald-300 sm:text-[20px]">
            {formatCurrency(incomeTotal, { decimals: 0 })}
          </p>
        </div>
      </div>

      <Card className="mb-4 p-3">
        <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_138px_154px_126px_148px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search merchant, note or amount…"
              aria-label="Search transactions"
              className="h-9 pl-9 pr-9 text-[12.5px]"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                ×
              </button>
            ) : null}
          </div>

          <Select value={bank} onValueChange={setBank}>
            <SelectTrigger aria-label="Filter by bank">
              <span className="flex items-center gap-1.5">
                <WalletCards className="size-3.5 text-muted-foreground" />
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All accounts</SelectItem>
              {BANKS.map((bank) => (
                <SelectItem key={bank} value={bank}>
                  {bank}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger aria-label="Filter by category">
              <span className="flex items-center gap-1.5">
                <ReceiptText className="size-3.5 text-muted-foreground" />
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categoryOptions.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={direction} onValueChange={(value) => setDirection(value as Direction)}>
            <SelectTrigger aria-label="Filter by money direction">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="spending">Spending</SelectItem>
              <SelectItem value="income">Income</SelectItem>
            </SelectContent>
          </Select>

          <Select value={sort} onValueChange={(value) => setSort(value as Sort)}>
            <SelectTrigger aria-label="Sort transactions">
              <span className="flex items-center gap-1.5">
                <ArrowDownUp className="size-3.5 text-muted-foreground" />
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
              <SelectItem value="largest">Largest amount</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-2.5">
          <p className="text-[10.5px] text-muted-foreground">
            Showing <span className="font-medium text-foreground">{visible.length}</span> of{" "}
            {filtered.length} matching · tap any category to correct it
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <FilterX className="size-3" />
              Clear filters
            </button>
          ) : null}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <TransactionTableHeader />
        {visible.length > 0 ? (
          visible.map((transaction) => (
            <TransactionRow
              key={transaction.id}
              transaction={transaction}
              categories={categoryOptions}
              onCategoryChange={(nextCategory) =>
                handleCategoryChange(transaction.id, nextCategory, transaction.merchant)
              }
            />
          ))
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-20 text-center">
            <span className="grid size-11 place-items-center rounded-2xl border border-border bg-muted/60 text-muted-foreground">
              <Search className="size-5" />
            </span>
            <div>
              <p className="text-[14px] font-medium">No transactions match</p>
              <p className="mt-1 max-w-[280px] text-[11.5px] leading-relaxed text-muted-foreground">
                Try another search, clear the filters, or sync your bank for the latest
                transactions.
              </p>
            </div>
            <div className="flex gap-2">
              {hasFilters ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : null}
              <Button asChild variant="outline" size="sm">
                <Link href="/import">
                  Import statement
                  <ArrowUpRight className="size-3" />
                </Link>
              </Button>
            </div>
          </div>
        )}

        {filtered.length > limit ? (
          <div className="flex items-center justify-between gap-3 border-t border-border/60 bg-muted/20 px-4 py-3">
            <p className="text-[10.5px] text-muted-foreground">
              {filtered.length - visible.length} more transactions
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setLimit((current) => current + PAGE_SIZE)}
              className="h-8 text-[11px]"
            >
              Load more
            </Button>
          </div>
        ) : null}
      </Card>

      <p className={cn("mt-4 flex items-center gap-1.5 text-[10px] text-muted-foreground")}>
        <span className="size-1 rounded-full bg-brand" />
        Category changes are saved locally and instantly reflected in your dashboard.
      </p>
    </div>
  );
}
