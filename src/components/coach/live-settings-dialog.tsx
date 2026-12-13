"use client";

import { useState } from "react";
import { Eye, EyeOff, KeyRound, Lock, Sparkles } from "lucide-react";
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

export interface LiveSettings {
  provider: string;
  apiKey: string;
  model: string;
  baseUrl: string;
}

const PROVIDERS = [
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
  },
  {
    id: "custom",
    label: "Custom OpenAI-compatible",
    baseUrl: "",
    model: "",
  },
] as const;

function LiveSettingsForm({
  settings,
  onSave,
  onDisconnect,
  onCancel,
}: {
  settings: LiveSettings | null;
  onSave: (settings: LiveSettings) => void;
  onDisconnect: () => void;
  onCancel: () => void;
}) {
  const initialProvider = settings?.provider ?? "openai";
  const initialPreset =
    PROVIDERS.find((item) => item.id === initialProvider) ?? PROVIDERS[0];

  const [provider, setProvider] = useState(initialProvider);
  const [apiKey, setApiKey] = useState(settings?.apiKey ?? "");
  const [model, setModel] = useState(settings?.model ?? initialPreset.model);
  const [baseUrl, setBaseUrl] = useState(settings?.baseUrl ?? initialPreset.baseUrl);
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState("");

  const chooseProvider = (id: string) => {
    setProvider(id);
    const preset = PROVIDERS.find((item) => item.id === id);
    if (preset && preset.id !== "custom") {
      setBaseUrl(preset.baseUrl);
      setModel(preset.model);
    }
    setError("");
  };

  const handleSave = () => {
    if (!apiKey.trim()) {
      setError("Add an API key to enable live answers. Local mode does not need one.");
      return;
    }
    if (!model.trim()) {
      setError("Add the model name your provider expects.");
      return;
    }
    try {
      const parsed = new URL(baseUrl.trim());
      if (parsed.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(parsed.hostname)) {
        setError("Use an HTTPS base URL, or localhost during development.");
        return;
      }
    } catch {
      setError("That base URL is not valid. Check for a missing https:// prefix.");
      return;
    }

    onSave({
      provider,
      apiKey: apiKey.trim(),
      model: model.trim(),
      baseUrl: baseUrl.trim().replace(/\/$/, ""),
    });
  };

  return (
    <>
      <DialogHeader>
        <div className="mb-2 flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-violet/10 text-violet ring-1 ring-violet/20">
            <KeyRound className="size-4" />
          </span>
          <DialogTitle>Connect a live model</DialogTitle>
        </div>
        <DialogDescription>
          Local mode answers all questions locally with rules built on your transactions. Add
          any OpenAI-compatible key to ask a real language model instead.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-3.5">
        <div>
          <label className="mb-1.5 block text-[11px] font-medium" htmlFor="provider">
            Provider
          </label>
          <Select value={provider} onValueChange={chooseProvider}>
            <SelectTrigger id="provider" className="h-10 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PROVIDERS.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-medium" htmlFor="api-key">
            API key
          </label>
          <div className="relative">
            <Input
              id="api-key"
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(event) => {
                setApiKey(event.target.value);
                setError("");
              }}
              placeholder="sk-…"
              autoComplete="off"
              spellCheck={false}
              className="h-10 pr-10 font-mono text-[12px]"
            />
            <button
              type="button"
              aria-label={showKey ? "Hide API key" : "Show API key"}
              onClick={() => setShowKey((current) => !current)}
              className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {showKey ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium" htmlFor="model">
              Model
            </label>
            <Input
              id="model"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="gpt-4o-mini"
              spellCheck={false}
              className="h-10 font-mono text-[12px]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-medium" htmlFor="base-url">
              Base URL
            </label>
            <Input
              id="base-url"
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="https://api.openai.com/v1"
              spellCheck={false}
              className="h-10 font-mono text-[11px]"
            />
          </div>
        </div>

        {error ? (
          <p className="rounded-lg border border-coral/20 bg-coral/[0.06] px-3 py-2 text-[10.5px] text-coral">
            {error}
          </p>
        ) : null}

        <div className="flex items-start gap-2 rounded-xl border border-border/70 bg-muted/30 p-3">
          <Lock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
          <p className="text-[9.5px] leading-relaxed text-muted-foreground">
            Your key is kept in this tab&apos;s session storage and sent through Coin&apos;s local
            API route only when you ask a question. It is never saved to the store, logged or
            committed. Live answers send the current month&apos;s totals, category breakdown,
            subscriptions and up to 35 recent transactions to your provider. Local mode never
            leaves this device.
          </p>
        </div>
      </div>

      <DialogFooter className="sm:justify-between">
        <div>
          {settings ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onDisconnect}
              className="text-muted-foreground"
            >
              Disconnect &amp; use local
            </Button>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" size="sm" onClick={handleSave}>
            <Sparkles className="size-3.5" />
            Use live model
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}

export function LiveSettingsDialog({
  open,
  onOpenChange,
  settings,
  onSave,
  onDisconnect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: LiveSettings | null;
  onSave: (settings: LiveSettings) => void;
  onDisconnect: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px]">
        {open ? (
          <LiveSettingsForm
            settings={settings}
            onSave={onSave}
            onDisconnect={onDisconnect}
            onCancel={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
