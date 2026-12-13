import { NextResponse } from "next/server";
import { accountFromSession } from "@/lib/server/bank-data";
import { authorizeSession } from "@/lib/server/enable-banking";
import { requestOrigin } from "@/lib/server/http";
import { readVault, updateVault } from "@/lib/server/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function redirectTo(request: Request, params: Record<string, string>) {
  const url = new URL("/setup", requestOrigin(request));
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");

  const vault = await readVault();
  const pending = vault.pending;

  if (error) {
    await updateVault((current) => {
      delete current.pending;
    });
    return redirectTo(request, {
      error:
        errorDescription ||
        (error === "access_denied"
          ? "The bank authorisation was cancelled."
          : "The bank returned an error."),
    });
  }

  if (!code || !state) {
    return redirectTo(request, {
      error: "The bank callback did not include an authorisation code.",
    });
  }

  if (!pending || pending.state !== state) {
    return redirectTo(request, {
      error: "This authorisation link is no longer valid. Start the connection again.",
    });
  }

  if (!vault.credentials) {
    return redirectTo(request, { error: "Enable Banking credentials are missing." });
  }

  try {
    const session = await authorizeSession(
      { appId: vault.credentials.appId, privateKey: vault.credentials.privateKey },
      code,
    );
    const sessionId =
      typeof session.session_id === "string" ? session.session_id : "";
    if (!sessionId) {
      throw new Error("Enable Banking did not return a session ID.");
    }

    const institution = session.aspsp?.name || pending.aspspName;
    const aspspCountry = (
      session.aspsp?.country || pending.aspspCountry
    ).toUpperCase();
    const accounts = (session.accounts ?? [])
      .map((account) => accountFromSession(account, institution))
      .filter((account): account is NonNullable<typeof account> => Boolean(account));

    if (accounts.length === 0) {
      await updateVault((current) => {
        delete current.pending;
      });
      return redirectTo(request, {
        error:
          "The bank returned no accounts. In the free personal mode, open Enable Banking → your application → Link accounts, approve at least one account, then try again.",
      });
    }

    await updateVault((current) => {
      const sessions = current.sessions ?? [];
      const nextSession = {
        sessionId,
        aspspName: institution,
        aspspCountry,
        accounts,
        accessValidUntil:
          session.access?.valid_until || pending.accessValidUntil,
        createdAt: new Date().toISOString(),
      };
      const existing = sessions.findIndex(
        (item) =>
          item.aspspName.toLowerCase() === institution.toLowerCase() &&
          item.aspspCountry === aspspCountry,
      );
      if (existing >= 0) sessions[existing] = nextSession;
      else sessions.push(nextSession);

      current.sessions = sessions;
      delete current.session;
      delete current.pending;
      delete current.cache;
    });

    return redirectTo(request, { connected: "1" });
  } catch (callbackError) {
    await updateVault((current) => {
      delete current.pending;
    });
    return redirectTo(request, {
      error:
        callbackError instanceof Error
          ? callbackError.message
          : "Could not complete the bank connection.",
    });
  }
}
