"use client";

import { categoryConfig } from "@/lib/categories";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EDITABLE_CATEGORIES } from "@/lib/categories";

export function CategoryIcon({
  category,
  className,
}: {
  category: Category;
  className?: string;
}) {
  const config = categoryConfig(category);
  const Icon = config.icon;
  return <Icon className={cn("size-4", className)} style={{ color: config.color }} />;
}

export function CategoryPill({
  category,
  className,
}: {
  category: Category;
  className?: string;
}) {
  const config = categoryConfig(category);
  const Icon = config.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-medium ring-1 ring-inset",
        config.soft,
        config.text,
        className,
      )}
    >
      <Icon className="size-3" />
      {config.label}
    </span>
  );
}

export function CategorySelect({
  category,
  onChange,
  className,
  label,
  options,
}: {
  category: Category;
  onChange: (category: Category) => void;
  className?: string;
  label?: string;
  options?: Category[];
}) {
  const config = categoryConfig(category);
  const available = Array.from(new Set([...(options ?? EDITABLE_CATEGORIES), category]));
  return (
    <Select value={category} onValueChange={(value) => onChange(value as Category)}>
      <SelectTrigger
        aria-label={label ?? `Change category, currently ${config.label}`}
        className={cn(
          "h-7 w-auto gap-1 rounded-full border-transparent bg-transparent px-2 text-[11px] font-medium shadow-none hover:bg-muted focus-visible:ring-1 [&>span]:line-clamp-1",
          config.text,
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <config.icon className="size-3 shrink-0" />
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent className="min-w-[168px]">
        {available.map((item) => {
          const itemConfig = categoryConfig(item);
          const Icon = itemConfig.icon;
          return (
            <SelectItem key={item} value={item} className="text-[12px]">
              <span className="flex items-center gap-2">
                <Icon className="size-3.5" style={{ color: itemConfig.color }} />
                {itemConfig.label}
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
