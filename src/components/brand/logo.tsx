import { cn } from "@/lib/utils";
import { CoinMark } from "./coin";

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <CoinMark className="size-9 drop-shadow-[0_8px_16px_rgba(190,135,10,0.18)]" />
      {compact ? null : (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="truncate text-[17px] font-semibold tracking-[-0.045em]">Centuro</span>
          <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.16em] text-muted-foreground/80">
            Your money, with a plan
          </span>
        </span>
      )}
    </span>
  );
}
