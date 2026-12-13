import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/server/access";
import { loadBankData } from "@/lib/server/bank-data";
import { EnableBankingError } from "@/lib/server/enable-banking";
import { jsonError } from "@/lib/server/http";
import { readVault, updateVault } from "@/lib/server/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  const force = new URL(request.url).searchParams.get("refresh") === "1";

  try {
    const vault = await readVault();
    const sessions = vault.sessions ?? [];
    if (sessions.length === 0) {
      return jsonError("No bank is connected yet.", 401, { needsReauth: true });
    }
    if (
      !sessions.some(
        (session) => new Date(session.accessValidUntil).getTime() >= Date.now(),
      )
    ) {
      return jsonError("Bank consent has expired. Reconnect the bank to continue.", 401, {
        needsReauth: true,
      });
    }

    const { data, cache } = await loadBankData(vault, { force });
    await updateVault((current) => {
      current.cache = cache;
    });

    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof EnableBankingError && error.status === 401) {
      return jsonError(
        "Enable Banking rejected the session. Reconnect the bank to continue.",
        401,
        { needsReauth: true },
      );
    }
    return jsonError(
      error instanceof Error ? error.message : "Could not load bank data.",
      502,
    );
  }
}
