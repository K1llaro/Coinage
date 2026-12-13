import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/server/access";
import {
  EnableBankingError,
  listAspsps,
  normalizePrivateKey,
  validateAppId,
  validatePrivateKey,
} from "@/lib/server/enable-banking";
import { isSameOriginRequest, jsonError, requestOrigin } from "@/lib/server/http";
import { updateVault } from "@/lib/server/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CredentialsBody {
  appId?: string;
  privateKey?: string;
  country?: string;
  redirectUrl?: string;
}

function validRedirect(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  if (!isSameOriginRequest(request)) {
    return jsonError("Cross-origin request blocked.", 403);
  }

  let body: CredentialsBody;
  try {
    body = (await request.json()) as CredentialsBody;
  } catch {
    return jsonError("Invalid JSON body.");
  }

  const appId = (body.appId ?? "").trim();
  const privateKey = normalizePrivateKey(body.privateKey ?? "");
  const country = (body.country ?? "IE").trim().toUpperCase();
  const redirectUrl = (
    body.redirectUrl?.trim() || `${requestOrigin(request)}/api/bank/callback`
  ).trim();

  if (!validateAppId(appId)) {
    return jsonError(
      "Enter the application ID exactly as it appears in Enable Banking. It is usually the .pem file name without the extension.",
    );
  }
  const keyError = await validatePrivateKey(privateKey);
  if (keyError) return jsonError(keyError);
  if (!/^[A-Z]{2}$/.test(country)) {
    return jsonError("The country must be a two-letter code such as IE.");
  }
  if (!validRedirect(redirectUrl)) {
    return jsonError("Enter a valid callback URL.");
  }

  try {
    const banks = await listAspsps({ appId, privateKey }, country);
    if (banks.length === 0) {
      return jsonError(
        `Enable Banking returned no banks for ${country}. Check the country code and that the application is active.`,
      );
    }

    await updateVault((vault) => {
      const previous = vault.credentials;
      const changed =
        !previous ||
        previous.appId !== appId ||
        previous.privateKey !== privateKey ||
        previous.country !== country;
      vault.credentials = {
        appId,
        privateKey,
        country,
        redirectUrl,
        createdAt: new Date().toISOString(),
      };
      if (changed) {
        delete vault.session;
        delete vault.sessions;
        delete vault.cache;
        delete vault.pending;
      }
    });

    return NextResponse.json({
      ok: true,
      country,
      banks: banks.length,
      redirectUrl,
    });
  } catch (error) {
    if (error instanceof EnableBankingError) {
      if (error.status === 401) {
        return jsonError(
          "Enable Banking rejected the App ID or private key. Use the .pem file exactly as downloaded, and check that the App ID matches the file name.",
          400,
        );
      }
      if (error.status === 403) {
        return jsonError(
          "This application is not active yet. For free personal use, open it in Enable Banking → Link accounts and approve at least one account. A Production app for other people needs activation and KYB.",
          400,
        );
      }
      if (error.status === 404) {
        return jsonError(
          "Enable Banking could not find this application. Check that the App ID comes from the same environment (Sandbox or Production).",
          400,
        );
      }
      return jsonError(error.message, 400);
    }
    return jsonError(
      error instanceof Error ? error.message : "Could not verify the credentials.",
      502,
    );
  }
}
