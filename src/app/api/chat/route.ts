import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/server/access";
import { GeminiError, geminiText, parseJsonObject } from "@/lib/server/gemini";
import { readVault } from "@/lib/server/vault";
import { normalizeRecurringDraft } from "@/lib/recurring";
import type { RecurringDraft } from "@/lib/types";
import { toISODate } from "@/lib/utils";

export const runtime = "nodejs";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

interface ChatRequest {
  messages?: ChatTurn[];
  context?: unknown;
}

interface ChatPayload {
  content?: unknown;
  recurringActions?: unknown;
}

export async function POST(request: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
  }

  let body: ChatRequest;
  try {
    body = (await request.json()) as ChatRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const messages = (body.messages ?? [])
    .filter(
      (message): message is ChatTurn =>
        Boolean(message) &&
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim().length > 0,
    )
    .slice(-12)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, 4000),
    }));

  if (messages.length === 0) {
    return NextResponse.json({ error: "Ask Coin a question first." }, { status: 400 });
  }

  let apiKey = "";
  let model = "";
  try {
    const vault = await readVault();
    apiKey = vault.ai?.apiKey ?? "";
    model = vault.ai?.model ?? "";
  } catch {
    return NextResponse.json(
      { error: "Could not read the local Gemini key." },
      { status: 500 },
    );
  }

  if (!apiKey || !model) {
    return NextResponse.json(
      {
        error:
          "Gemini is not connected. Finish the private AI step in Setup before asking Coin.",
      },
      { status: 409 },
    );
  }

  const contextJson = JSON.stringify(body.context ?? {}).slice(0, 40_000);
  const today = toISODate(new Date());

  const systemPrompt = `You are Coin, the warm, sharp personal finance coach inside Centuro, a self-hosted app for people in Ireland. The currency is euro (EUR).

Rules:
- Ground every figure in the FINANCIAL CONTEXT below. Never invent a transaction, merchant, subscription, goal or amount.
- The context includes the user's savings goals and recurring plan. When asked whether a goal is worth it or affordable, reason from the monthly surplus, its category and the current spending. Be honest when it is a stretch or should be paused.
- Suggest what to cut, what to protect and where to put more money. Do not tell the user to cut essentials like rent, groceries or healthcare without a strong reason.
- If the context does not contain what the user asked for, say so plainly and suggest what they can import or check.
- Name the month when reporting figures.
- Keep answers under 170 words. Prefer short paragraphs or a few bullet points. Use plain text, no markdown tables.
- Be practical and specific. Offer 1–3 concrete levers with euro amounts.
- Never request bank credentials, card numbers or personal identifiers.
- This is general money guidance, not regulated financial advice. For debt, tax or investment decisions, suggest a qualified Irish advisor.
- Reply in English.

RECURRING PLAN ACTIONS:
You may maintain the user's local recurring plan. When the user clearly states a real, concrete recurring income or required expense in this message, include it in recurringActions so the app can save it. Examples:
- "Every month SUSI pays me €865" => kind "income", name "SUSI", amount 865, periodCount 1, periodUnit "months", startDate today, endDate null, category "Income".
- "I pay €1,200 rent every month until December" => kind "expense", name "Rent", amount 1200, periodCount 1, periodUnit "months", endDate the end of that period, category "Housing".
- "I get paid every two weeks" with a clear amount => periodCount 2, periodUnit "weeks".
Use periodUnit only "days", "weeks" or "months". Use the user's stated start date; otherwise use ${today}. Use endDate only when they state a duration; otherwise null. Use a transactionId only when the user explicitly refers to one of the transaction IDs in the context; never invent a link.
Do not create an action for a question, a hypothetical ("what if"), a goal, or a statement without both a clear amount and cadence. Do not create duplicate entries for something already in recurringPlan. If the user asks to change or remove an entry, explain that the Recurring page handles edits and deletions; do not create a replacement.
When you create an action, mention in the reply exactly what was saved (name, amount and cadence). If no action is needed, return an empty recurringActions array.

FINANCIAL CONTEXT (JSON):
${contextJson}`;

  const schema = {
    type: "OBJECT",
    properties: {
      content: { type: "STRING" },
      recurringActions: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            kind: { type: "STRING" },
            name: { type: "STRING" },
            amount: { type: "NUMBER" },
            periodCount: { type: "NUMBER" },
            periodUnit: { type: "STRING" },
            startDate: { type: "STRING" },
            endDate: { type: "STRING" },
            category: { type: "STRING" },
            transactionId: { type: "STRING" },
          },
          required: ["kind", "name", "amount", "periodCount", "periodUnit"],
        },
      },
    },
    required: ["content", "recurringActions"],
  };

  try {
    const raw = await geminiText({
      apiKey,
      model,
      system: systemPrompt,
      messages,
      maxOutputTokens: 1200,
      temperature: 0.35,
      responseMimeType: "application/json",
      responseSchema: schema,
    });

    let payload: ChatPayload = {};
    try {
      payload = parseJsonObject<ChatPayload>(raw);
    } catch {
      // If a model ignores the JSON mode, keep its answer rather than turning
      // a perfectly useful reply into an error.
      return NextResponse.json({ content: raw, recurringActions: [] });
    }

    const content =
      typeof payload.content === "string" ? payload.content.trim() : "";
    const recurringActions = (
      Array.isArray(payload.recurringActions) ? payload.recurringActions : []
    )
      .map((action) => normalizeRecurringDraft(action))
      .filter((action): action is RecurringDraft => Boolean(action))
      .slice(0, 3);

    return NextResponse.json({
      content:
        content ||
        (recurringActions.length > 0
          ? "Done — I've added that to your recurring plan."
          : "I couldn't form an answer. Try asking again."),
      recurringActions,
    });
  } catch (error) {
    if (error instanceof GeminiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Could not reach Gemini. Check this PC's connection and try again." },
      { status: 502 },
    );
  }
}
