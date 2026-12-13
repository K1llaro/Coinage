import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/server/access";
import {
  GeminiError,
  geminiText,
  parseJsonObject,
} from "@/lib/server/gemini";
import { withGeminiSlot } from "@/lib/server/gemini-rate-limit";
import { isSameOriginRequest, jsonError } from "@/lib/server/http";
import { readVault } from "@/lib/server/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_TRANSACTIONS = 30;

interface IncomingTransaction {
  id?: unknown;
  merchant?: unknown;
  description?: unknown;
  amount?: unknown;
  date?: unknown;
}

interface CategoriseBody {
  transactions?: IncomingTransaction[];
  categories?: unknown;
  tags?: unknown;
}

interface AiResult {
  id?: unknown;
  category?: unknown;
  tags?: unknown;
  confidence?: unknown;
}

interface AiPayload {
  results?: AiResult[];
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/gi, "[account]")
    .replace(/[\w.+-]+@[\w.-]+\.\w+/g, "[email]")
    .replace(/\b\d{8,}\b/g, "[number]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanId(value: unknown): string {
  // IDs are opaque local hashes, not account data. Running them through the
  // IBAN/email/number scrubber can collapse distinct hex hashes into one id.
  return String(value ?? "").trim().slice(0, 140);
}

function cleanList(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .filter((item): item is string => typeof item === "string")
        .map((item) => cleanText(item, maxLength))
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function parseTransactions(value: unknown): {
  id: string;
  merchant: string;
  description: string;
  amount: number;
  date: string;
}[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_TRANSACTIONS)
    .map((item) => {
      const row = (item ?? {}) as IncomingTransaction;
      const amount = Number(row.amount);
      return {
        id: cleanId(row.id),
        merchant: cleanText(row.merchant, 120),
        description: cleanText(row.description, 220),
        amount: Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0,
        date: cleanText(row.date, 10),
      };
    })
    .filter(
      (item) =>
        item.id &&
        item.merchant &&
        /^\d{4}-\d{2}-\d{2}$/.test(item.date),
    );
}

export async function POST(request: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  if (!isSameOriginRequest(request)) {
    return jsonError("Cross-origin request blocked.", 403);
  }

  let body: CategoriseBody;
  try {
    body = (await request.json()) as CategoriseBody;
  } catch {
    return jsonError("Invalid JSON body.");
  }

  const transactions = parseTransactions(body.transactions);
  if (transactions.length === 0) {
    return jsonError("No valid transactions to analyse.");
  }

  let apiKey: string;
  let model: string;
  try {
    const vault = await readVault();
    apiKey = vault.ai?.apiKey ?? "";
    model = vault.ai?.model ?? "";
  } catch {
    return jsonError("Could not read the local Gemini key.", 500);
  }

  if (!apiKey || !model) {
    return jsonError(
      "No Gemini key is configured. Finish the private AI step in Setup.",
      409,
    );
  }

  const existingCategories = cleanList(body.categories, 80, 32);
  const existingTags = cleanList(body.tags, 60, 24);

  const system = `You are Centuro's private transaction categoriser. Centuro is a local personal-finance app for Ireland. You receive only the minimum fields needed to label a transaction: an opaque local id, merchant, cleaned description, amount in EUR and date. You never receive an IBAN, account holder name, account id, bank login or banking credentials.

Rules:
- Return JSON only, matching the requested schema.
- Label every input transaction exactly once, using its id.
- Prefer one of the existing categories when it genuinely fits. You may create a new short category (1-32 characters, Title Case) when none of the existing categories describe the merchant.
- Tags are optional, lowercase, 1-24 characters each, up to 3 per transaction. Use useful recurring concepts such as "subscription", "coffee", "travel", "annual".
- Never invent merchants or amounts. If the merchant is ambiguous, use "Other" and a low confidence.
- Do not include account numbers, emails, personal names or any text that looks like an identifier in the category or tags.
- Confidence is a number from 0 to 1.
- Do not add commentary outside the JSON.

Existing categories: ${JSON.stringify(existingCategories)}
Existing tags: ${JSON.stringify(existingTags)}`;

  const schema = {
    type: "OBJECT",
    properties: {
      results: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            id: { type: "STRING" },
            category: { type: "STRING" },
            tags: { type: "ARRAY", items: { type: "STRING" } },
            confidence: { type: "NUMBER" },
          },
          required: ["id", "category", "tags"],
        },
      },
    },
    required: ["results"],
  };

  try {
    const raw = await withGeminiSlot(() => geminiText({
      apiKey,
      model,
      system,
      messages: [
        {
          role: "user",
          content: JSON.stringify({ transactions }),
        },
      ],
      maxOutputTokens: 4096,
      temperature: 0.15,
      responseMimeType: "application/json",
      responseSchema: schema,
    }));
    const payload = parseJsonObject<AiPayload>(raw);
    const knownIds = new Set(transactions.map((transaction) => transaction.id));
    const seen = new Set<string>();
    const results: {
      id: string;
      category: string;
      tags: string[];
      confidence: number;
    }[] = [];

    for (const item of payload.results ?? []) {
      const id = cleanId(item.id);
      if (!knownIds.has(id) || seen.has(id)) continue;
      const category = cleanText(item.category, 32) || "Other";
      const tags = cleanList(item.tags, 3, 24);
      const confidence = Number(item.confidence);
      seen.add(id);
      results.push({
        id,
        category,
        tags,
        confidence: Number.isFinite(confidence)
          ? Math.max(0, Math.min(1, confidence))
          : 0.5,
      });
    }

    if (results.length === 0) {
      return jsonError("Gemini did not return usable categories. Try again.", 502);
    }

    return NextResponse.json(
      { results },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof GeminiError) {
      return jsonError(error.message, error.status);
    }
    return jsonError(
      error instanceof Error ? error.message : "Could not analyse the transactions.",
      502,
    );
  }
}
