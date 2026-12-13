const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

export class GeminiError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "GeminiError";
    this.status = status;
  }
}

interface GeminiPart {
  text?: string;
  thought?: boolean;
}

interface GeminiResponse {
  candidates?: {
    content?: { parts?: GeminiPart[] };
    finishReason?: string;
  }[];
  error?: { message?: string };
  models?: {
    name?: string;
    supportedGenerationMethods?: string[];
  }[];
}

function providerMessage(data: GeminiResponse | null): string {
  return data?.error?.message?.slice(0, 300) || "Google did not return an answer.";
}

function mapStatus(status: number): number {
  if (status === 401 || status === 403) return 401;
  if (status === 429) return 429;
  return 502;
}

async function geminiFetch(
  apiKey: string,
  path: string,
  init: RequestInit,
): Promise<{ response: Response; data: GeminiResponse | null }> {
  let response: Response;
  try {
    response = await fetch(`${GEMINI_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
        ...(init.headers ?? {}),
      },
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    throw new GeminiError(
      timedOut
        ? "Gemini took too long to respond. Try again."
        : "Could not reach Gemini. Check this PC's internet connection.",
      502,
    );
  }

  const data = (await response.json().catch(() => null)) as GeminiResponse | null;
  if (!response.ok) {
    const message =
      response.status === 401 || response.status === 403
        ? "Google rejected the Gemini API key. Check that the key is active and has access to this model."
        : response.status === 429
          ? "Google rate-limited the Gemini request (HTTP 429). Centuro allows 5 concurrent requests and 15 starts per minute; if Google's free quota is still exceeded, wait about a minute and retry. Use Gemini 3.5 Flash-Lite for the largest free quota."
          : providerMessage(data);
    throw new GeminiError(message, mapStatus(response.status));
  }

  return { response, data };
}

/**
 * Verifies a Gemini key and confirms that the selected model is exposed to it.
 * This call does not send any financial data.
 */
export async function verifyGeminiKey(
  apiKey: string,
  model: string,
): Promise<string[]> {
  const { data } = await geminiFetch(apiKey, "/models?pageSize=1000", {
    method: "GET",
  });

  const models = (data?.models ?? [])
    .filter((item) =>
      item.supportedGenerationMethods?.includes("generateContent"),
    )
    .map((item) => (item.name ?? "").replace(/^models\//, ""))
    .filter(Boolean);

  if (models.length === 0) {
    throw new GeminiError(
      "The key works, but Google returned no text models for it. Use a Gemini API key from Google AI Studio.",
      400,
    );
  }

  if (!models.includes(model)) {
    const available = models
      .filter((id) => /gemini-(3\.8|3\.5|3\.1)/.test(id))
      .slice(0, 8);
    throw new GeminiError(
      `The key does not have access to ${model}. Available Gemini 3 models: ${
        available.length > 0 ? available.join(", ") : models.slice(0, 5).join(", ")
      }.`,
      400,
    );
  }

  return models;
}

interface GenerateOptions {
  apiKey: string;
  model: string;
  system: string;
  messages: { role: "user" | "assistant" | "model"; content: string }[];
  maxOutputTokens?: number;
  temperature?: number;
  responseMimeType?: "text/plain" | "application/json";
  responseSchema?: Record<string, unknown>;
}

export async function geminiText({
  apiKey,
  model,
  system,
  messages,
  maxOutputTokens = 900,
  temperature = 0.35,
  responseMimeType = "text/plain",
  responseSchema,
}: GenerateOptions): Promise<string> {
  const { data } = await geminiFetch(
    apiKey,
    `/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((message) => ({
          role: message.role === "assistant" ? "model" : message.role,
          parts: [{ text: message.content }],
        })),
        generationConfig: {
          temperature,
          maxOutputTokens,
          responseMimeType,
          ...(responseSchema ? { responseSchema } : {}),
        },
      }),
    },
  );

  const text = (data?.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => !part.thought && typeof part.text === "string")
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    const reason = data?.candidates?.[0]?.finishReason;
    throw new GeminiError(
      reason === "SAFETY"
        ? "Gemini blocked this request for safety reasons. Try rephrasing it."
        : reason === "MAX_TOKENS"
          ? "Gemini ran out of output space. Try a smaller batch."
          : "Gemini returned an empty answer. Try again.",
      502,
    );
  }

  return text;
}

export function parseJsonObject<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new GeminiError("Gemini returned an unreadable answer. Try again.", 502);
  }
}
