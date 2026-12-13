import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ask Coin",
  description:
    "Ask Coin about this month's spending, a savings goal or where to find money before payday.",
};

export default function CoachLayout({ children }: { children: React.ReactNode }) {
  return children;
}
