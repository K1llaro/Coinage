"use client";

import { useState } from "react";
import { Target, Trash2 } from "lucide-react";
import { CoinMark } from "@/components/brand/coin";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { categoryConfig } from "@/lib/categories";
import { GOAL_CATEGORIES } from "@/lib/goals";
import type { Category, Goal, GoalDraft } from "@/lib/types";

function parseMoney(value: string) {
  const normalized = value.replace(/\s/g, "").replace(",", ".");
  if (!normalized) return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function GoalForm({
  goal,
  onSave,
  onDelete,
  onCancel,
}: {
  goal: Goal | null;
  onSave: (draft: GoalDraft) => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? String(goal.targetAmount) : "500");
  const [saved, setSaved] = useState(goal ? String(goal.savedAmount) : "0");
  const [category, setCategory] = useState<Category>(goal?.category ?? "Shopping");
  const [error, setError] = useState("");

  const targetAmount = parseMoney(target);
  const savedAmount = parseMoney(saved);
  const selected = categoryConfig(category);
  const CategoryIcon = selected.icon;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give this goal a short name, like “New phone”.");
      return;
    }
    if (targetAmount < 1) {
      setError("Set a target above €0.");
      return;
    }
    if (savedAmount < 0) {
      setError("The amount saved can't be negative.");
      return;
    }
    if (savedAmount > targetAmount) {
      setError("You've saved more than the target. Raise the target or lower the saved amount.");
      return;
    }
    setError("");
    onSave({
      name: trimmed,
      targetAmount,
      savedAmount,
      category,
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <div className="mb-2 flex items-center gap-2.5">
          <CoinMark className="size-8" />
          <DialogTitle>{goal ? "Edit goal" : "Create a goal"}</DialogTitle>
        </div>
        <DialogDescription>
          Tell Coin what you are saving for and where the money should come from. It will do the
          budget maths.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-3.5">
        <div>
          <label className="mb-1.5 block text-[11px] font-medium" htmlFor="goal-name">
            Goal name
          </label>
          <Input
            id="goal-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError("");
            }}
            placeholder="New phone"
            maxLength={60}
            autoComplete="off"
            autoFocus
            className="h-10"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium" htmlFor="goal-target">
              Target amount
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-muted-foreground">
                €
              </span>
              <Input
                id="goal-target"
                type="number"
                min="1"
                step="1"
                inputMode="decimal"
                value={target}
                onChange={(event) => {
                  setTarget(event.target.value);
                  setError("");
                }}
                className="h-10 pl-7"
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium" htmlFor="goal-saved">
              Saved so far <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-muted-foreground">
                €
              </span>
              <Input
                id="goal-saved"
                type="number"
                min="0"
                step="1"
                inputMode="decimal"
                value={saved}
                onChange={(event) => {
                  setSaved(event.target.value);
                  setError("");
                }}
                className="h-10 pl-7"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-medium" htmlFor="goal-category">
            Where should Coin find the money?
          </label>
          <Select value={category} onValueChange={(value) => setCategory(value as Category)}>
            <SelectTrigger id="goal-category" className="h-10 w-full">
              <span className="flex items-center gap-2">
                <CategoryIcon className="size-3.5 text-muted-foreground" />
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent>
              {GOAL_CATEGORIES.map((item) => (
                <SelectItem key={item} value={item}>
                  {categoryConfig(item).label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="mt-1.5 flex items-center gap-1.5 text-[10px] leading-relaxed text-muted-foreground">
            <CategoryIcon className="size-3 text-muted-foreground" />
            {selected.description}. Coin will suggest a realistic trim, not a blanket cut.
          </p>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-[10.5px] text-coral"
          >
            {error}
          </p>
        ) : null}

        <div className="rounded-xl border border-gold/20 bg-gold/[0.05] p-3">
          <div className="flex items-start gap-2">
            <Target className="mt-0.5 size-3.5 shrink-0 text-gold-deep dark:text-gold" />
            <p className="text-[9.5px] leading-relaxed text-muted-foreground">
              Coin compares the target with this month&apos;s leftover and your spending in that
              category, then explains whether the goal is comfortable, a stretch, or worth pausing.
            </p>
          </div>
        </div>
      </div>

      <DialogFooter className="sm:justify-between">
        <div>
          {goal ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-coral"
              onClick={() => {
                if (window.confirm(`Delete “${goal.name}”? This only removes the goal, not its transactions.`)) {
                  onDelete();
                }
              }}
            >
              <Trash2 className="size-3.5" />
              Delete
            </Button>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm">
            {goal ? "Save changes" : "Create goal"}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

export function GoalDialog({
  open,
  onOpenChange,
  goal,
  onSave,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: Goal | null;
  onSave: (draft: GoalDraft) => void;
  onDelete: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[500px]">
        {open ? (
          <GoalForm
            key={goal?.id ?? "new"}
            goal={goal}
            onSave={onSave}
            onDelete={onDelete}
            onCancel={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
