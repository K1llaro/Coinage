"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { CoinOrb } from "@/components/brand/coin";
import { useFinance } from "@/components/finance-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { buildFinancialContext, greetingMessage } from "@/lib/ai";
import { normalizeRecurringDraft, periodLabel } from "@/lib/recurring";
import type { ChatMessage, RecurringDraft } from "@/lib/types";
import { cn, formatCurrency, formatNumber, initials, monthLabel } from "@/lib/utils";

type UiMessage = ChatMessage & { error?: boolean };

const PROMPTS = [
  "How much did I spend on coffee this month?",
  "How can I save €200 before payday?",
  "Which subscriptions should I review?",
  "My salary is €2,500 every month",
];

export function ChatPanel({ aiModel }: { aiModel: string }) {
  const { transactions, goals, recurring, selectedMonth, budget, profile, addRecurring } =
    useFinance();
  const [messages, setMessages] = useState<UiMessage[]>(() => [
    {
      id: "greeting",
      role: "assistant",
      content: greetingMessage(selectedMonth, transactions.length, profile.firstName),
    },
  ]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  const submit = async (raw?: string) => {
    const question = (raw ?? input).trim();
    if (!question || thinking) return;

    const nextId = messages.length + 1;
    const userMessage: UiMessage = {
      id: `user-${nextId}`,
      role: "user",
      content: question,
    };
    const history = [...messages, userMessage];
    setMessages(history);
    setInput("");
    setThinking(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history
            .filter((message) => !message.error)
            .slice(-12)
            .map((message) => ({ role: message.role, content: message.content })),
          context: buildFinancialContext(
            transactions,
            selectedMonth,
            budget,
            goals,
            recurring,
          ),
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { content?: string; error?: string; recurringActions?: unknown[] }
        | null;
      if (!response.ok || !payload?.content) {
        throw new Error(payload?.error || "Gemini did not return an answer.");
      }

      const created = (payload.recurringActions ?? [])
        .map((action) => normalizeRecurringDraft(action))
        .filter((action): action is RecurringDraft => Boolean(action));
      for (const action of created) addRecurring(action);
      if (created.length > 0) {
        toast.success(
          created.length === 1 ? "Recurring entry saved" : "Recurring entries saved",
          {
            description: created
              .map(
                (action) =>
                  `${action.name} · ${formatCurrency(action.amount, { decimals: 0 })} · ${periodLabel(action)}`,
              )
              .join("\n"),
          },
        );
      }

      setMessages((current) => [
        ...current,
        {
          id: `assistant-${nextId + 1}`,
          role: "assistant",
          content: payload.content as string,
        },
      ]);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Something went wrong reaching Gemini.";
      toast.error("Gemini unavailable", { description: message });
      setMessages((current) => [
        ...current,
        {
          id: `error-${nextId + 1}`,
          role: "assistant",
          content: `Gemini unavailable: ${message}\n\nYour bank data stayed on this PC. Check the Gemini key and free-tier quota in Setup, then try again.`,
          error: true,
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  return (
    <div
      id="coin-chat"
      className="flex h-[min(720px,calc(100dvh-110px))] min-h-[540px] scroll-mt-20 flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_0_rgba(255,255,255,0.03)_inset,0_30px_80px_-48px_rgba(0,0,0,0.55)]"
    >
      <div className="relative border-b border-border/60 p-4">
        <div className="absolute inset-x-0 top-0 h-px brand-gradient opacity-60" />
        <div className="flex items-center gap-2.5">
          <CoinOrb size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-[13px] font-semibold tracking-[-0.01em]">Coin</p>
              <Badge variant="violet" className="gap-1 px-1.5 py-0 text-[8.5px]">
                <span className="size-1 rounded-full bg-violet" />
                Gemini
              </Badge>
            </div>
            <p className="mt-0.5 truncate text-[9.5px] text-muted-foreground">
              {monthLabel(selectedMonth)} · {formatNumber(transactions.length)} transactions in
              context
            </p>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 space-y-4 overflow-y-auto px-4 py-4 scrollbar-none sm:px-5"
      >
        {messages.map((message) =>
          message.role === "assistant" ? (
            <div key={message.id} className="flex items-start gap-2.5">
              <CoinOrb size="sm" className="mt-0.5 size-7" />
              <div className="min-w-0 max-w-[92%]">
                <p className="mb-1 text-[9px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                  Coin
                </p>
                <div
                  className={cn(
                    "rounded-2xl rounded-tl-md border px-3.5 py-3 text-[12px] leading-relaxed whitespace-pre-line",
                    message.error
                      ? "border-coral/25 bg-coral/[0.055] text-foreground"
                      : "border-border/65 bg-muted/30 text-foreground",
                  )}
                >
                  {message.content}
                </div>
              </div>
            </div>
          ) : (
            <div key={message.id} className="flex items-start justify-end gap-2.5">
              <div className="max-w-[88%]">
                <div className="rounded-2xl rounded-tr-md bg-foreground px-3.5 py-2.5 text-[12px] leading-relaxed text-background whitespace-pre-line">
                  {message.content}
                </div>
              </div>
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#8de8c8,#a78bfa)] text-[8.5px] font-bold text-[#07130e]">
                {initials(profile.name)}
              </span>
            </div>
          ),
        )}

        {messages.length === 1 ? (
          <div className="pl-9">
            <p className="mb-2 text-[9px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
              Try asking
            </p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void submit(prompt)}
                  className="group flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-2.5 py-2 text-left text-[10px] leading-relaxed text-muted-foreground transition-colors hover:border-violet/25 hover:bg-violet/[0.045] hover:text-foreground"
                >
                  {prompt}
                  <Sparkles className="mt-0.5 size-2.5 shrink-0 text-violet/50 transition-colors group-hover:text-violet" />
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {thinking ? (
          <div className="flex items-start gap-2.5">
            <CoinOrb size="sm" className="mt-0.5 size-7" />
            <div className="rounded-2xl rounded-tl-md border border-border/65 bg-muted/30 px-4 py-3">
              <div className="flex items-center gap-1.5">
                <span className="typing-dot size-1.5 rounded-full bg-violet [animation-delay:0ms]" />
                <span className="typing-dot size-1.5 rounded-full bg-violet [animation-delay:160ms]" />
                <span className="typing-dot size-1.5 rounded-full bg-violet [animation-delay:320ms]" />
                <span className="ml-1.5 flex items-center gap-1 text-[9px] text-muted-foreground">
                  <Loader2 className="size-2.5 animate-spin" />
                  Asking Gemini
                </span>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="border-t border-border/60 bg-card/60 p-3"
      >
        <div className="flex items-end gap-2 rounded-xl border border-input bg-background/60 p-1 pl-1 transition-colors focus-within:border-ring/50 focus-within:ring-2 focus-within:ring-ring/15">
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void submit();
              }
            }}
            rows={1}
            placeholder="Ask Gemini about this month…"
            aria-label="Message Coin"
            className="max-h-[120px] min-h-[40px] flex-1 resize-none border-0 bg-transparent px-2.5 py-2.5 text-[12px] shadow-none focus-visible:ring-0"
          />
          <Button
            type="submit"
            size="icon-sm"
            disabled={!input.trim() || thinking}
            aria-label="Send message"
            className="mb-0.5 mr-0.5 size-8 rounded-lg"
          >
            <ArrowUp className="size-3.5" />
          </Button>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
          <p className="text-[8.5px] text-muted-foreground/70">
            Gemini · {aiModel} · free-tier limits
          </p>
          <p className="text-[8.5px] text-muted-foreground/70">
            Enter to send · Not financial advice
          </p>
        </div>
      </form>
    </div>
  );
}
