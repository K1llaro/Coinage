import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Import",
  description:
    "Import a Revolut or AIB CSV or Excel statement locally. Coin cleans, categorises and updates your goals.",
};

export default function ImportLayout({ children }: { children: React.ReactNode }) {
  return children;
}
