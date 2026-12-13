import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/server/access";
import { GeminiError, verifyGeminiKey } from "@/lib/server/gemini";
import { isSameOriginRequest, jsonError } from "@/lib/server/http";
import { updateVault } from "@/lib/server/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface AiSetupBody {
  apiKey?: string;
  model?: string;
  paidConfirmed?: boolean;
  freeTierAcknowledged?: boolean;
}

export async function POST(request: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  if (!isSameOriginRequest(request)) {
    return jsonError("Cross-origin request blocked.", 403);
  }

  let body: AiSetupBody;
  try {
    body = (await request.json()) as AiSetupBody;
  } catch {
    return jsonError("Invalid JSON body.");
  }

  const apiKey = (body.apiKey ?? "").trim();
  const model = (body.model ?? "").trim();
  if (!apiKey) {
    return jsonError("Paste your Gemini API key to continue.");
  }
  if (apiKey.length > 512) {
    return jsonError("That does not look like a Gemini API key.");
  }
  if (!model) {
    return jsonError("Choose a Gemini model.");
  }
  if (body.paidConfirmed !== true && body.freeTierAcknowledged !== true) {
    return jsonError(
      "Confirm that you understand Free Tier data handling. Google may use Free Tier prompts to improve Google products.",
    );
  }

  try {
    const available = await verifyGeminiKey(apiKey, model);

    await updateVault((vault) => {
      vault.ai = {
        apiKey,
        model,
        createdAt: new Date().toISOString(),
        paidConfirmed: body.paidConfirmed === true,
        freeTierAcknowledged: body.freeTierAcknowledged === true,
      };
    });

    return NextResponse.json({
      ok: true,
      model,
      available: available.filter((id) => /gemini-(3\.8|3\.5|3\.1)/.test(id)).slice(0, 12),
    });
  } catch (error) {
    if (error instanceof GeminiError) {
      return jsonError(error.message, error.status === 429 ? 429 : 400);
    }
    return jsonError(
      error instanceof Error ? error.message : "Could not verify the Gemini key.",
      502,
    );
  }
}
