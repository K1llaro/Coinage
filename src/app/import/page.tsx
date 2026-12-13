"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/components/finance-provider";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { BankMark } from "@/components/brand/bank-mark";
import { CategoryPill } from "@/components/category-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatForDisplay, importStatementFile } from "@/lib/import";
import type { Bank, ImportResult } from "@/lib/types";
import {
  cn,
  formatCurrency,
  formatDate,
  monthKeyOf,
  sleep,
} from "@/lib/utils";

type FormatChoice = "auto" | "Revolut" | "AIB";

type ImportStage =
  | { status: "idle" }
  | { status: "parsing"; fileName: string; size: number }
  | {
      status: "preview";
      result: ImportResult;
      fileName: string;
      size: number;
    }
  | {
      status: "imported";
      added: number;
      duplicates: number;
      bank: Bank;
      fileName: string;
    }
  | { status: "error"; message: string; fileName?: string; size?: number };

function fileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateRange(rows: ImportResult["rows"]) {
  if (rows.length === 0) return "—";
  const dates = rows.map((row) => row.date).sort();
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (first === last) return formatDate(first);
  return `${formatDate(first)} – ${formatDate(last)}`;
}

export default function ImportPage() {
  const { ready, addTransactions, setSelectedMonth } = useFinance();
  const [stage, setStage] = useState<ImportStage>({ status: "idle" });
  const [format, setFormat] = useState<FormatChoice>("auto");
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef(0);

  const parseFile = useCallback(
    async (file: File, override: FormatChoice = "auto") => {
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      setSelectedFile(file);
      setStage({ status: "parsing", fileName: file.name, size: file.size });

      try {
        const [result] = await Promise.all([
          importStatementFile(file, {
            format: override === "auto" ? "auto" : override,
            fallbackBank: "Revolut",
          }),
          sleep(520),
        ]);
        if (requestId !== requestRef.current) return;
        setStage({
          status: "preview",
          result,
          fileName: file.name,
          size: file.size,
        });
      } catch (error) {
        if (requestId !== requestRef.current) return;
        setStage({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "We couldn't read that statement. Try another file.",
          fileName: file.name,
          size: file.size,
        });
      }
    },
    [],
  );

  const handleFile = (file: File | undefined | null) => {
    if (!file) return;
    void parseFile(file, format);
  };

  const handleFormatChange = (next: FormatChoice) => {
    setFormat(next);
    if (selectedFile && (stage.status === "preview" || stage.status === "error")) {
      void parseFile(selectedFile, next);
    }
  };

  const handleImport = () => {
    if (stage.status !== "preview") return;
    const { added, duplicates } = addTransactions(stage.result.rows);
    const latest = [...stage.result.rows].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (latest) setSelectedMonth(monthKeyOf(latest.date));
    setStage({
      status: "imported",
      added,
      duplicates,
      bank: stage.result.bank,
      fileName: stage.fileName,
    });
    if (added > 0) {
      toast.success(`${added} transaction${added === 1 ? "" : "s"} imported`, {
        description:
          duplicates > 0
            ? `${duplicates} duplicate${duplicates === 1 ? " was" : "s were"} skipped automatically.`
            : "Coin has already refreshed your categories and insights.",
      });
    } else {
      toast.info("Everything was already imported", {
        description: "Those transactions are already part of your workspace.",
      });
    }
  };

  const reset = () => {
    requestRef.current += 1;
    setStage({ status: "idle" });
    setSelectedFile(null);
    setFormat("auto");
    if (inputRef.current) inputRef.current.value = "";
  };

  const previewTotals = useMemo(() => {
    if (stage.status !== "preview") return null;
    const spent = stage.result.rows
      .filter((row) => row.amount < 0)
      .reduce((sum, row) => sum + Math.abs(row.amount), 0);
    const income = stage.result.rows
      .filter((row) => row.amount > 0)
      .reduce((sum, row) => sum + row.amount, 0);
    return { spent, income };
  }, [stage]);

  if (!ready) return <PageSkeleton />;

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={
          <>
            <span className="size-1.5 rounded-full bg-brand" />
            Smart import · parsed in your browser
          </>
        }
        title="Drop a statement. Get a clear month."
        description="Bring a CSV or Excel export from Revolut or AIB. Coin reads the columns, guesses categories, catches duplicate rows and updates every goal plan instantly."
        actions={
          <Badge variant="brand" className="h-8 gap-1.5 px-3 text-[10px]">
            <Lock className="size-3" />
            Private by default
          </Badge>
        }
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_336px]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <p className="text-[11px] font-medium">Statement format</p>
              <p className="text-[10px] text-muted-foreground">
                Auto-detect handles Revolut, AIB and generic CSV exports.
              </p>
            </div>
            <Select value={format} onValueChange={(value) => handleFormatChange(value as FormatChoice)}>
              <SelectTrigger aria-label="Statement format" className="h-8 w-[170px] text-[11px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto-detect</SelectItem>
                <SelectItem value="Revolut">Revolut export</SelectItem>
                <SelectItem value="AIB">AIB export</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {stage.status === "idle" || stage.status === "error" ? (
            <>
              {stage.status === "error" ? (
                <div className="flex items-start gap-3 rounded-2xl border border-coral/25 bg-coral/[0.06] p-4">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-coral/10 text-coral">
                    <AlertTriangle className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-medium">That file needs another look</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      {stage.message}
                    </p>
                    <p className="mt-1.5 text-[10px] text-muted-foreground/70">
                      You can switch the statement format above or choose another file.
                    </p>
                  </div>
                </div>
              ) : null}

              <div
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  handleFile(event.dataTransfer.files?.[0]);
                }}
                className={cn(
                  "group relative flex min-h-[300px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed p-6 text-center transition-all sm:min-h-[340px] sm:p-10",
                  dragging
                    ? "border-brand bg-brand/[0.06] shadow-[0_0_0_4px_var(--glow)]"
                    : "border-border/90 bg-card/50 hover:border-brand/35 hover:bg-card/70",
                )}
              >
                <div className="pointer-events-none absolute inset-0 bg-dot-grid opacity-40 [mask-image:radial-gradient(circle_at_center,black,transparent_72%)]" />
                <div className="relative flex flex-col items-center">
                  <div className="relative mb-5 grid size-[68px] place-items-center">
                    <span className="absolute inset-0 rounded-full bg-brand/10 blur-xl" />
                    <span className="absolute inset-0 animate-orbit rounded-full border border-dashed border-brand/25" />
                    <span className="relative grid size-12 place-items-center rounded-2xl border border-brand/20 bg-card shadow-lg">
                      <UploadCloud className="size-5 text-brand" strokeWidth={1.8} />
                    </span>
                    <span className="absolute -right-1 top-1 size-2.5 rounded-full border-2 border-background bg-violet" />
                  </div>
                  <h2 className="text-[19px] font-semibold tracking-[-0.03em]">
                    {dragging ? "Perfect — drop it here" : "Drop your bank statement"}
                  </h2>
                  <p className="mt-2 max-w-[360px] text-[11.5px] leading-relaxed text-muted-foreground">
                    CSV or Excel from Revolut or AIB. Files are parsed locally — your statement
                    never leaves this browser.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="h-9"
                      onClick={(event) => {
                        event.stopPropagation();
                        inputRef.current?.click();
                      }}
                    >
                      <FileSpreadsheet className="size-3.5" />
                      Choose file
                    </Button>
                  </div>
                  <p className="mt-4 flex items-center gap-1.5 text-[9.5px] text-muted-foreground/70">
                    <Lock className="size-2.5" />
                    .csv, .xlsx, .xls · parsed locally, never uploaded
                  </p>
                </div>
                <input
                  ref={inputRef}
                  type="file"
                  tabIndex={-1}
                  aria-hidden="true"
                  accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                  className="sr-only"
                  onChange={(event) => {
                    handleFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </div>
            </>
          ) : null}

          {stage.status === "parsing" ? (
            <Card className="flex min-h-[340px] flex-col items-center justify-center gap-4 p-8 text-center">
              <div className="relative grid size-14 place-items-center">
                <span className="absolute inset-0 animate-pulse rounded-full bg-brand/10" />
                <Loader2 className="size-6 animate-spin text-brand" />
              </div>
              <div>
                <p className="text-[15px] font-medium">Reading your statement…</p>
                <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                  <FileText className="size-3" />
                  {stage.fileName}
                  <span className="text-border">·</span>
                  {fileSize(stage.size)}
                </p>
              </div>
              <p className="max-w-[280px] text-[10.5px] leading-relaxed text-muted-foreground/80">
                Detecting columns, normalising dates and filing each transaction into a category.
              </p>
            </Card>
          ) : null}

          {stage.status === "preview" ? (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 p-5">
                <div className="flex min-w-0 items-start gap-3">
                  <BankMark bank={stage.result.bank} size="lg" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-semibold">Statement ready</p>
                      <Badge variant="brand" className="gap-1">
                        <Sparkles className="size-2.5" />
                        Auto-categorised
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-muted-foreground">
                      {stage.fileName} · {fileSize(stage.size)} ·{" "}
                      {formatForDisplay(stage.result.format)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={reset}
                  className="rounded-lg px-2 py-1 text-[10.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  Replace file
                </button>
              </div>

              <div className="grid grid-cols-3 gap-0 divide-x divide-border/60 border-b border-border/60 bg-muted/20">
                <div className="p-3.5 sm:p-4">
                  <p className="text-[9px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                    Transactions
                  </p>
                  <p className="number-tabular mt-1 text-[17px] font-semibold">
                    {stage.result.rows.length}
                  </p>
                </div>
                <div className="p-3.5 sm:p-4">
                  <p className="text-[9px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                    Money out
                  </p>
                  <p className="number-tabular mt-1 text-[17px] font-semibold text-coral">
                    {formatCurrency(previewTotals?.spent ?? 0, { decimals: 0 })}
                  </p>
                </div>
                <div className="p-3.5 sm:p-4">
                  <p className="text-[9px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                    Date range
                  </p>
                  <p className="mt-1.5 text-[11px] font-medium">
                    {formatDateRange(stage.result.rows)}
                  </p>
                </div>
              </div>

              <div className="px-1 py-2">
                {stage.result.rows.slice(0, 6).map((row, index) => (
                  <div
                    key={`${row.date}-${row.merchant}-${index}`}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border/40 px-4 py-2.5 last:border-0 sm:grid-cols-[74px_minmax(0,1fr)_140px_92px]"
                  >
                    <span className="hidden text-[10px] tabular-nums text-muted-foreground sm:block">
                      {formatDate(row.date)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-medium">{row.merchant}</p>
                      <p className="mt-0.5 truncate text-[9.5px] text-muted-foreground sm:hidden">
                        {formatDate(row.date)}
                      </p>
                    </div>
                    <div className="hidden sm:block">
                      <CategoryPill category={row.category} />
                    </div>
                    <span className="number-tabular text-right text-[12px] font-medium">
                      {formatCurrency(row.amount)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-4 py-3 text-[10px] text-muted-foreground">
                <span>
                  Showing {Math.min(6, stage.result.rows.length)} of {stage.result.rows.length} parsed
                  rows
                </span>
                {stage.result.warnings.length > 0 ? (
                  <span className="flex items-center gap-1 text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="size-3" />
                    {stage.result.warnings[0]}
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="size-3" />
                    All rows look importable
                  </span>
                )}
              </div>

              {stage.result.warnings.length > 1 ? (
                <div className="border-t border-amber-500/15 bg-amber-500/[0.04] px-4 py-2 text-[10px] text-amber-700 dark:text-amber-300">
                  {stage.result.warnings.slice(1).join(" ")}
                </div>
              ) : null}

              <div className="flex flex-col-reverse gap-2 border-t border-border/60 bg-card/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[10px] text-muted-foreground">
                  Duplicate rows are skipped automatically.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button variant="ghost" size="sm" className="h-9" onClick={reset}>
                    Cancel
                  </Button>
                  <Button size="sm" className="h-9" onClick={handleImport}>
                    <Check className="size-3.5" />
                    Import {stage.result.rows.length} transactions
                  </Button>
                </div>
              </div>
            </Card>
          ) : null}

          {stage.status === "imported" ? (
            <Card className="relative overflow-hidden">
              <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-brand/10 blur-3xl" />
              <div className="relative p-6 sm:p-8">
                <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand ring-1 ring-brand/20">
                    <CheckCircle2 className="size-6" />
                  </span>
                  <div>
                    <p className="text-[17px] font-semibold tracking-[-0.02em]">
                      {stage.added > 0
                        ? `${stage.added} transactions imported`
                        : "Already up to date"}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                      {stage.added > 0
                        ? "Coin has refreshed your categories, goals and plan. Your home screen is ready."
                        : "Every row in this statement was already in your workspace — nothing was duplicated."}
                    </p>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-border/70 bg-muted/20 p-3 text-center">
                  <div>
                    <p className="number-tabular text-[17px] font-semibold text-brand">
                      {stage.added}
                    </p>
                    <p className="mt-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">
                      Added
                    </p>
                  </div>
                  <div className="border-x border-border/60">
                    <p className="number-tabular text-[17px] font-semibold">
                      {stage.duplicates}
                    </p>
                    <p className="mt-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">
                      Duplicates skipped
                    </p>
                  </div>
                  <div>
                    <p className="number-tabular flex items-center justify-center gap-1 text-[17px] font-semibold">
                      <BankMark
                        bank={stage.bank}
                        size="sm"
                        className="size-4 rounded-[5px] text-[6.5px]"
                      />
                      {stage.bank}
                    </p>
                    <p className="mt-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">
                      Source
                    </p>
                  </div>
                </div>
                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <Button asChild size="sm" className="h-9">
                    <Link href="/transactions">
                      View transactions
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                  <Button variant="secondary" size="sm" className="h-9" onClick={reset}>
                    Import another statement
                  </Button>
                </div>
                <p className="mt-4 flex items-center gap-1.5 text-[9.5px] text-muted-foreground">
                  <FileText className="size-2.5" />
                  {stage.fileName}
                </p>
              </div>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Template-ready</CardTitle>
              <CardDescription className="text-[11.5px]">
                Coin knows both bank layouts out of the box.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <div className="flex items-start gap-3">
                <BankMark bank="Revolut" size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[12px] font-medium">Revolut</p>
                    <Badge variant="brand">Template</Badge>
                  </div>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                    Personal current account CSV exports.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {["Completed Date", "Description", "Amount", "State"].map((column) => (
                      <span
                        key={column}
                        className="rounded border border-border/60 bg-muted/40 px-1.5 py-0.5 font-mono text-[8.5px] text-muted-foreground"
                      >
                        {column}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="h-px bg-border/60" />

              <div className="flex items-start gap-3">
                <BankMark bank="AIB" size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[12px] font-medium">AIB</p>
                    <Badge variant="brand">Template</Badge>
                  </div>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                    Personal online banking with separate debit & credit columns.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {["Posted Date", "Description1", "Debit", "Credit"].map((column) => (
                      <span
                        key={column}
                        className="rounded border border-border/60 bg-muted/40 px-1.5 py-0.5 font-mono text-[8.5px] text-muted-foreground"
                      >
                        {column}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border/60 bg-muted/25 p-2.5 text-[9.5px] leading-relaxed text-muted-foreground">
                Another bank? Use any CSV with date, description and amount columns — Auto-detect
                will map it.
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-[13px]">
                <Sparkles className="size-3.5 text-violet" />
                What Coin does next
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-1">
              {[
                "Cleans merchant names and assigns a category",
                "Flags likely duplicates within 72 hours",
                "Rebuilds subscriptions, budget and trends",
              ].map((item, index) => (
                <div key={item} className="flex items-start gap-2">
                  <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-brand/10 text-[8.5px] font-semibold text-brand">
                    {index + 1}
                  </span>
                  <p className="text-[10.5px] leading-relaxed text-muted-foreground">{item}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="rounded-2xl border border-emerald-500/15 bg-emerald-500/[0.045] p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-emerald-700 dark:text-emerald-300" />
              <p className="text-[11.5px] font-medium">Your statement stays yours</p>
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
              Excel and CSV parsing happens entirely in this browser. Imported data is stored
              locally in this browser. Clear your site data to remove everything.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
