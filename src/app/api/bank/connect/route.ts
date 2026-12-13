import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/server/access";
import {
  createAuthorization,
  EnableBankingError,
  listAspsps,
} from "@/lib/server/enable-banking";
import { isSameOriginRequest, jsonError } from "@/lib/server/http";
import { readVault, updateVault } from "@/lib/server/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ConnectBody {
  name?: string;
  country?: string;
}

export async function POST(request: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  if (!isSameOriginRequest(request)) {
    return jsonError("Cross-origin request blocked.", 403);
  }

  let body: ConnectBody;
  try {
    body = (await request.json()) as ConnectBody;
  } catch {
    return jsonError("Invalid JSON body.");
  }

  const vault = await readVault();
  if (!vault.credentials) {
    return jsonError("Add your Enable Banking application first.", 400);
  }

  const name = (body.name ?? "").trim();
  const country = (body.country || vault.credentials.country).trim().toUpperCase();
  if (!name) return jsonError("Choose a bank first.");
  if (!/^[A-Z]{2}$/.test(country)) {
    return jsonError("The country must be a two-letter code such as IE.");
  }

  const credentials = {
    appId: vault.credentials.appId,
    privateKey: vault.credentials.privateKey,
  };

  try {
    const available = await listAspsps(credentials, country);
    const selected = available.find(
      (bank) => bank.name.toLowerCase() === name.toLowerCase(),
    );
    if (!selected) {
      return jsonError(
        "That bank is not available for this application and country. Refresh the list and try again.",
      );
    }

    const state = randomUUID();
    const validUntil = new Date(Date.now() + 89 * 86_400_000).toISOString();
    const redirectUrl = vault.credentials.redirectUrl;

    const authorization = await createAuthorization(credentials, {
      aspspName: selected.name,
      country,
      state,
      redirectUrl,
      validUntil,
    });

    await updateVault((current) => {
      current.pending = {
        state,
        aspspName: selected.name,
        aspspCountry: country,
        redirectUrl,
        accessValidUntil: validUntil,
        createdAt: new Date().toISOString(),
      };
    });

    return NextResponse.json({ url: authorization.url, state });
  } catch (error) {
    if (error instanceof EnableBankingError) {
      const message = error.message;
      if (/redirect/i.test(message)) {
        return jsonError(
          `The callback URL is not registered for this application. Add ${vault.credentials.redirectUrl} exactly under redirect URLs in Enable Banking, then try again.`,
          400,
        );
      }
      if (error.status === 401) {
        return jsonError(
          "Enable Banking rejected the application. Go back to step 3 and check the App ID and private key.",
          400,
        );
      }
      if (error.status === 403) {
        return jsonError(
          "This application cannot start a bank authorisation yet. For the free personal mode, open it in Enable Banking → Link accounts, approve an account, then try again. A public Production app needs activation.",
          400,
        );
      }
      if (error.status === 429) {
        return jsonError("Enable Banking is rate-limiting requests. Wait a moment and try again.", 429);
      }
      return jsonError(message, error.status >= 400 ? 400 : 502);
    }
    return jsonError(
      error instanceof Error
        ? error.message
        : "Could not start the bank authorisation.",
      502,
    );
  }
}
