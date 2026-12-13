import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/server/access";
import { deleteSession } from "@/lib/server/enable-banking";
import { isSameOriginRequest, jsonError } from "@/lib/server/http";
import { readVault, updateVault } from "@/lib/server/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface DisconnectBody {
  institution?: string;
}

export async function POST(request: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  if (!isSameOriginRequest(request)) {
    return jsonError("Cross-origin request blocked.", 403);
  }

  const body = (await request.json().catch(() => ({}))) as DisconnectBody;
  const target = (body.institution ?? "").trim().toLowerCase();
  const vault = await readVault();
  const sessions = vault.sessions ?? [];
  const removing = target
    ? sessions.filter((session) => session.aspspName.toLowerCase() === target)
    : sessions;

  if (vault.credentials) {
    for (const session of removing) {
      try {
        await deleteSession(
          {
            appId: vault.credentials.appId,
            privateKey: vault.credentials.privateKey,
          },
          session.sessionId,
        );
      } catch {
        // Removing the local session is the important part; the bank may be offline.
      }
    }
  }

  await updateVault((current) => {
    if (target) {
      const next = (current.sessions ?? []).filter(
        (session) => session.aspspName.toLowerCase() !== target,
      );
      if (next.length > 0) current.sessions = next;
      else delete current.sessions;
    } else {
      delete current.sessions;
      delete current.pending;
    }

    delete current.session;
    delete current.cache;
  });

  return NextResponse.json({ ok: true });
}
