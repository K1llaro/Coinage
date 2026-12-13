import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Recurring",
  description: "Salary, SUSI, rent and other repeating income or commitments in one local plan.",
};

export default function RecurringLayout({ children }: { children: React.ReactNode }) {
  return children;
}
