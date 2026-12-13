import { NextResponse } from "next/server";
import { getFreebuff, isFreebuffConfigured } from "@/lib/freebuff";
import { claimOwner, readOwnerSub } from "@/lib/server/vault";

export async function requireOwner(): Promise<NextResponse | null> {
  if (!isFreebuffConfigured()) return null;

  let user;
  try {
    user = await getFreebuff().getUser();
  } catch {
    return NextResponse.json(
      { error: "Sign in is not configured for this Centuro instance." },
      { status: 503 },
    );
  }

  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const existing = await readOwnerSub();
    const owner = existing ?? (await claimOwner(user.sub));
    if (owner !== user.sub) {
      return NextResponse.json(
        { error: "This Centuro instance belongs to another account." },
        { status: 403 },
      );
    }
  } catch {
    return NextResponse.json(
      { error: "Could not verify the owner of this Centuro instance." },
      { status: 503 },
    );
  }

  return null;
}
