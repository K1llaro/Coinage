import { getFreebuff } from "@/lib/freebuff";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return getFreebuff().handlers.GET(request);
}

export async function POST(request: Request) {
  return getFreebuff().handlers.POST(request);
}
