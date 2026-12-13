import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/server/enable-banking";
import { requireOwner } from "@/lib/server/access";
import { isSameOriginRequest, jsonError } from "@/lib/server/http";
import { readVault, updateVault } from "@/lib/server/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  if (!isSameOriginRequest(request)) {
    return jsonError("Cross-origin request blocked.", 403);
  }

  const vault = await readVault();
  if (vault.credentials) {
    for (const session of vault.sessions ?? []) {
      try {
        await deleteSession(
          { appId: vault.credentials.appId, privateKey: vault.credentials.privateKey },
          session.sessionId,
        );
      } catch {
        // The local copy is still removed even if the bank is unreachable.
      }
    }
  }

  await updateVault((current) => {
    delete current.credentials;
    delete current.session;
    delete current.sessions;
    delete current.pending;
    delete current.cache;
  });

  return NextResponse.json({ ok: true });
}
