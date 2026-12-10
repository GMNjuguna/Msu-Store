import { NextResponse } from "next/server";
import { publicVapidKey } from "@/lib/push";

export const runtime = "nodejs";

/** The VAPID public key is public by design — it is needed to subscribe. */
export async function GET() {
  const publicKey = publicVapidKey();
  if (!publicKey) return NextResponse.json({ error: "Push notifications are not configured." }, { status: 404 });
  return NextResponse.json({ publicKey }, { headers: { "Cache-Control": "public, max-age=300" } });
}
