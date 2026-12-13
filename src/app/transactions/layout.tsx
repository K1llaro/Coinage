import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Spending",
  description: "Search, filter and correct every Revolut and AIB transaction in one place.",
};

export default function TransactionsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
