import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getFreebuff, isFreebuffConfigured } from "@/lib/freebuff";

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons/|manifest.webmanifest|sw.js).*)",
  ],
};

export async function proxy(request: NextRequest) {
  if (!isFreebuffConfigured()) return NextResponse.next();
  return getFreebuff().proxy(request);
}
