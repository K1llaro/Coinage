import {
  ArrowDownLeft,
  ArrowLeftRight,
  Clapperboard,
  HeartPulse,
  House,
  Repeat,
  Shapes,
  ShoppingBag,
  ShoppingBasket,
  TrainFront,
  UtensilsCrossed,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Category } from "./types";

export interface CategoryConfig {
  label: string;
  icon: LucideIcon;
  color: string;
  soft: string;
  text: string;
  description: string;
}

export const CATEGORY_CONFIG: Record<string, CategoryConfig> = {
  Groceries: {
    label: "Groceries",
    icon: ShoppingBasket,
    color: "#2dd4a7",
    soft: "bg-emerald-500/10 ring-emerald-500/20",
    text: "text-emerald-700 dark:text-emerald-300",
    description: "Supermarkets and everyday essentials",
  },
  Dining: {
    label: "Dining",
    icon: UtensilsCrossed,
    color: "#ff8b7d",
    soft: "bg-orange-500/10 ring-orange-500/20",
    text: "text-orange-700 dark:text-orange-300",
    description: "Cafés, restaurants and takeaway",
  },
  Subscriptions: {
    label: "Subscriptions",
    icon: Repeat,
    color: "#a78bfa",
    soft: "bg-violet-500/10 ring-violet-500/20",
    text: "text-violet-700 dark:text-violet-300",
    description: "Recurring digital services",
  },
  Transport: {
    label: "Transport",
    icon: TrainFront,
    color: "#60a5fa",
    soft: "bg-blue-500/10 ring-blue-500/20",
    text: "text-blue-700 dark:text-blue-300",
    description: "Commutes, taxis and travel",
  },
  Utilities: {
    label: "Utilities",
    icon: Zap,
    color: "#fbbf24",
    soft: "bg-amber-500/10 ring-amber-500/20",
    text: "text-amber-700 dark:text-amber-300",
    description: "Energy, broadband and phone",
  },
  Shopping: {
    label: "Shopping",
    icon: ShoppingBag,
    color: "#f472b6",
    soft: "bg-pink-500/10 ring-pink-500/20",
    text: "text-pink-700 dark:text-pink-300",
    description: "Clothing, home and online orders",
  },
  Health: {
    label: "Health",
    icon: HeartPulse,
    color: "#4ade80",
    soft: "bg-green-500/10 ring-green-500/20",
    text: "text-green-700 dark:text-green-300",
    description: "Pharmacy, gym and wellbeing",
  },
  Entertainment: {
    label: "Entertainment",
    icon: Clapperboard,
    color: "#818cf8",
    soft: "bg-indigo-500/10 ring-indigo-500/20",
    text: "text-indigo-700 dark:text-indigo-300",
    description: "Cinema, events and culture",
  },
  Housing: {
    label: "Housing",
    icon: House,
    color: "#94a3b8",
    soft: "bg-slate-500/10 ring-slate-500/20",
    text: "text-slate-600 dark:text-slate-300",
    description: "Rent and household costs",
  },
  Other: {
    label: "Other",
    icon: Shapes,
    color: "#a1a1aa",
    soft: "bg-zinc-500/10 ring-zinc-500/20",
    text: "text-zinc-600 dark:text-zinc-300",
    description: "Fees and uncategorised spending",
  },
  Income: {
    label: "Income",
    icon: ArrowDownLeft,
    color: "#34d399",
    soft: "bg-emerald-500/10 ring-emerald-500/20",
    text: "text-emerald-700 dark:text-emerald-300",
    description: "Salary and incoming funds",
  },
  Transfers: {
    label: "Transfers",
    icon: ArrowLeftRight,
    color: "#64748b",
    soft: "bg-slate-500/10 ring-slate-500/20",
    text: "text-slate-500 dark:text-slate-400",
    description: "Moves between your own accounts",
  },
};

export const SPENDING_CATEGORIES: Category[] = [
  "Groceries",
  "Dining",
  "Subscriptions",
  "Transport",
  "Utilities",
  "Shopping",
  "Health",
  "Entertainment",
  "Housing",
  "Other",
];

export const EDITABLE_CATEGORIES: Category[] = [
  ...SPENDING_CATEGORIES,
  "Income",
  "Transfers",
];

export function categoryConfig(category: Category): CategoryConfig {
  const known = CATEGORY_CONFIG[category];
  if (known) return known;

  // AI may create a short category that is not in the built-in list. Keep it
  // visible and editable instead of silently filing it under "Other".
  return {
    ...CATEGORY_CONFIG.Other,
    label: category || "Other",
  };
}
