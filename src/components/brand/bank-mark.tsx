import type { Bank } from "@/lib/types";
import { cn } from "@/lib/utils";

export function BankMark({
  bank,
  label,
  className,
  size = "sm",
}: {
  bank: Bank;
  label?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = {
    sm: "size-5 rounded-[6px] text-[8px]",
    md: "size-7 rounded-[8px] text-[10px]",
    lg: "size-11 rounded-xl text-sm",
  };

  const shortLabel = bank === "Other" ? (label?.slice(0, 3).toUpperCase() || "BANK") : bank;

  return (
    <span
      aria-label={label ?? bank}
      title={label ?? bank}
      className={cn(
        "relative inline-grid shrink-0 place-items-center overflow-hidden font-bold tracking-tight",
        sizes[size],
        bank === "Revolut"
          ? "bg-foreground text-background"
          : bank === "AIB"
            ? "bg-[#082d4c] text-white ring-1 ring-inset ring-white/10"
            : "bg-muted text-muted-foreground ring-1 ring-inset ring-border",
        className,
      )}
    >
      {bank === "Revolut" ? (
        <span className="font-serif text-[1.15em] italic">R</span>
      ) : bank === "AIB" ? (
        <>
          <span className="relative z-10 text-[0.78em] tracking-[0.02em]">AIB</span>
          <span className="absolute -bottom-1 -right-1 size-2.5 rounded-full bg-[#ef5da8]/80" />
        </>
      ) : (
        <span className="text-[0.52em] tracking-[0.04em]">{shortLabel}</span>
      )}
    </span>
  );
}

export function BankChip({
  bank,
  label,
  className,
}: {
  bank: Bank;
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-card/60 py-0.5 pl-0.5 pr-1.5 text-[10px] font-medium text-muted-foreground",
        className,
      )}
    >
      <BankMark bank={bank} label={label} size="sm" className="size-4 rounded-[5px] text-[7px]" />
      {label ?? bank}
    </span>
  );
}
