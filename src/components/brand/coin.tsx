import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The Centuro mark: a stamped gold coin. Kept as inline SVG so it stays crisp
 * in the loader, navigation, cards and empty states without another request.
 */
export function CoinMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={cn("shrink-0", className)}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="centuro-gold" x1="10" y1="4" x2="31" y2="37" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF2B0" />
          <stop offset="0.32" stopColor="#FFD95E" />
          <stop offset="0.72" stopColor="#F3BE2F" />
          <stop offset="1" stopColor="#B9790C" />
        </linearGradient>
        <radialGradient id="centuro-shine" cx="0" cy="0" r="1" gradientTransform="translate(14 11) rotate(48) scale(23)">
          <stop stopColor="#FFFFFF" stopOpacity="0.62" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="18.4" fill="#7B5200" />
      <circle cx="20" cy="19.4" r="17.6" fill="url(#centuro-gold)" stroke="#A66B00" strokeWidth="0.7" />
      <circle cx="20" cy="19.4" r="14.3" fill="none" stroke="#8D5C00" strokeOpacity="0.35" strokeWidth="0.8" />
      <ellipse cx="14.4" cy="10.9" rx="7.4" ry="5.1" fill="url(#centuro-shine)" />
      <path
        d="M25.7 13.6c-5.2-3-11.8-.2-11.8 5.8s6.6 8.8 11.8 5.8"
        fill="none"
        stroke="#765000"
        strokeWidth="2.9"
        strokeLinecap="round"
      />
      <path
        d="M11.5 9.4c2.1-2.1 4.8-3.3 7.7-3.6"
        fill="none"
        stroke="#FFF8D6"
        strokeOpacity="0.75"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CoinOrb({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = {
    sm: "size-8",
    md: "size-10",
    lg: "size-14",
  };
  const sparkleSizes = {
    sm: "size-3",
    md: "size-3.5",
    lg: "size-4",
  };

  return (
    <span
      className={cn("relative inline-grid shrink-0 place-items-center", sizes[size], className)}
      aria-hidden="true"
    >
      <CoinMark className="size-full drop-shadow-[0_8px_18px_rgba(245,196,66,0.28)]" />
      <span className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full bg-violet text-white ring-2 ring-background">
        <Sparkles className={sparkleSizes[size]} strokeWidth={2.1} />
      </span>
    </span>
  );
}
