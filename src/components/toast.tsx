"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      offset={16}
      gap={10}
      toastOptions={{
        style: {
          background: "var(--card)",
          color: "var(--foreground)",
          border: "1px solid var(--border)",
          borderRadius: "14px",
          boxShadow: "0 24px 70px -28px rgba(0,0,0,0.55)",
          fontSize: "13px",
        },
      }}
    />
  );
}
