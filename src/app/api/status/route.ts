import { NextResponse } from "next/server";
import type { BankConnection } from "@/lib/bank-types";
import { readVault } from "@/lib/server/vault";
import { requireOwner } from "@/lib/server/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireOwner();
  if (denied) return denied;

  try {
    const vault = await readVault();
    const connections: BankConnection[] = (vault.sessions ?? []).map(
      (session) => {
        const expiry = new Date(session.accessValidUntil).getTime();
        return {
          institution: session.aspspName,
          country: session.aspspCountry,
          accounts: session.accounts,
          accessValidUntil: session.accessValidUntil,
          expired: !Number.isFinite(expiry) || expiry <= Date.now(),
        };
      },
    );
    const active = connections.filter((connection) => !connection.expired);
    const institutions = active.map((connection) => connection.institution);

    return NextResponse.json(
      {
        configured: Boolean(vault.credentials),
        connected: active.length > 0,
        needsReauth: connections.some((connection) => connection.expired),
        institution: institutions.length > 0 ? institutions.join(" · ") : null,
        institutions,
        connections,
        accounts: active.flatMap((connection) => connection.accounts),
        lastSync: vault.cache?.fetchedAt ?? null,
        country: vault.credentials?.country ?? null,
        redirectUrl: vault.credentials?.redirectUrl ?? null,
        aiConfigured: Boolean(vault.ai?.apiKey),
        aiModel: vault.ai?.model ?? null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not read the local Centuro data file.",
      },
      { status: 500 },
    );
  }
}
