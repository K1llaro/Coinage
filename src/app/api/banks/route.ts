import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/server/access";
import { listAspsps, toBankSummary } from "@/lib/server/enable-banking";
import { jsonError } from "@/lib/server/http";
import { readVault } from "@/lib/server/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  const vault = await readVault();
  if (!vault.credentials) {
    return jsonError("Add your Enable Banking application first.", 400);
  }

  const url = new URL(request.url);
  const country = (url.searchParams.get("country") || vault.credentials.country)
    .trim()
    .toUpperCase();

  if (!/^[A-Z]{2}$/.test(country)) {
    return jsonError("The country must be a two-letter code such as IE.");
  }

  try {
    const banks = await listAspsps(
      { appId: vault.credentials.appId, privateKey: vault.credentials.privateKey },
      country,
    );
    return NextResponse.json(
      { country, banks: banks.map(toBankSummary) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Could not load the bank list.",
      502,
    );
  }
}
