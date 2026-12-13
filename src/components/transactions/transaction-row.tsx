"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { BankMark } from "@/components/brand/bank-mark";
import { CategorySelect } from "@/components/category-pill";
import { categoryConfig } from "@/lib/categories";
import type { Category, Transaction } from "@/lib/types";
import { cn, formatCurrency, formatDate } from "@/lib/utils";

export function TransactionTableHeader() {
  return (
    <div className="hidden grid-cols-[88px_minmax(0,1.5fr)_100px_150px_110px] items-center gap-3 border-b border-border/70 bg-muted/25 px-5 py-2.5 text-[9.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground md:grid">
      <span>Date</span>
      <span>Merchant</span>
      <span>Account</span>
      <span>Category</span>
      <span className="text-right">Amount</span>
    </div>
  );
}

export function TransactionRow({
  transaction,
  onCategoryChange,
  categories,
}: {
  transaction: Transaction;
  onCategoryChange: (category: Category) => void;
  categories?: Category[];
}) {
  const config = categoryConfig(transaction.category);
  const Icon = config.icon;
  const income = transaction.amount > 0;

  return (
    <>
      <div className="hidden grid-cols-[88px_minmax(0,1.5fr)_100px_150px_110px] items-center gap-3 border-b border-border/50 px-5 py-3 transition-colors last:border-0 hover:bg-muted/35 md:grid">
        <span className="text-[11px] tabular-nums text-muted-foreground">
          {formatDate(transaction.date)}
        </span>
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="grid size-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset ring-black/[0.03] dark:ring-white/[0.04]"
            style={{ backgroundColor: `${config.color}18`, color: config.color }}
          >
            <Icon className="size-3.5" strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-medium leading-tight">
              {transaction.merchant}
            </p>
            <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
              {transaction.description}
            </p>
            {transaction.tags?.length ? (
              <div className="mt-1 flex flex-wrap gap-1">
                {transaction.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-violet/10 px-1.5 py-0.5 text-[8.5px] font-medium text-violet"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <BankMark
            bank={transaction.bank}
            label={transaction.bankName}
            size="sm"
            className="size-5 rounded-[6px] text-[7px]"
          />
          {transaction.bankName ?? transaction.bank}
        </span>
        <div>
          <CategorySelect
            category={transaction.category}
            onChange={onCategoryChange}
            label={`Change category for ${transaction.merchant}`}
            options={categories}
          />
        </div>
        <span
          className={cn(
            "number-tabular flex items-center justify-end gap-1 text-right text-[12.5px] font-medium",
            income ? "text-brand" : "text-foreground",
          )}
        >
          {income ? (
            <ArrowDownLeft className="size-3 text-brand/70" />
          ) : (
            <ArrowUpRight className="size-3 text-muted-foreground/50" />
          )}
          {income
            ? formatCurrency(transaction.amount, { signed: true })
            : formatCurrency(transaction.amount)}
        </span>
      </div>

      <div className="flex flex-col gap-2.5 border-b border-border/50 px-4 py-3.5 transition-colors last:border-0 hover:bg-muted/30 md:hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="grid size-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset ring-black/[0.03] dark:ring-white/[0.04]"
              style={{ backgroundColor: `${config.color}18`, color: config.color }}
            >
              <Icon className="size-3.5" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-medium leading-tight">
                {transaction.merchant}
              </p>
              <p className="mt-1 flex items-center gap-1.5 truncate text-[10px] text-muted-foreground">
                <BankMark
                  bank={transaction.bank}
                  label={transaction.bankName}
                  size="sm"
                  className="size-4 rounded-[5px] text-[6.5px]"
                />
                {transaction.bankName ?? transaction.bank}
                <span className="text-border">·</span>
                {formatDate(transaction.date)}
              </p>
            </div>
          </div>
          <span
            className={cn(
              "number-tabular shrink-0 text-right text-[12.5px] font-medium",
              income ? "text-brand" : "text-foreground",
            )}
          >
            {income
              ? formatCurrency(transaction.amount, { signed: true })
              : formatCurrency(transaction.amount)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 pl-[42px]">
          <p className="truncate text-[10px] text-muted-foreground/80">
            {transaction.description}
          </p>
          <CategorySelect
            category={transaction.category}
            onChange={onCategoryChange}
            label={`Change category for ${transaction.merchant}`}
            options={categories}
            className="-mr-1 shrink-0"
          />
        </div>
      </div>
    </>
  );
}
