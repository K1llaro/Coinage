"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useFinance } from "@/components/finance-provider";

const MIN_VISIBLE_MS = 600;
const EXIT_MS = 360;

/**
 * First-load brand moment. It waits for the local finance store and a short
 * minimum beat, then fades out. Navigation inside the app is unaffected because
 * the root layout keeps this component mounted.
 */
export function CoinSplash() {
  const { ready } = useFinance();
  const [minElapsed, setMinElapsed] = useState(false);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready || !minElapsed) return;
    const timer = window.setTimeout(() => setRemoved(true), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [ready, minElapsed]);

  if (removed) return null;
  const leaving = ready && minElapsed;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Centuro"
      className={cn("coin-splash fixed inset-0 z-[200] flex flex-col items-center justify-center", leaving && "coin-splash-out")}
    >
      <div className="coin-splash-glow" aria-hidden="true" />
      <div className="coin-stage" aria-hidden="true">
        <div className="coin-3d">
          <span className="coin-face">C</span>
          <span className="coin-face coin-face-back">€</span>
        </div>
      </div>
      <p className="coin-wordmark">Centuro</p>
      <p className="coin-tagline">Getting your money in order</p>
    </div>
  );
}
