import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/security";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type SubscriptionInput = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };

function parseSubscription(data: SubscriptionInput) {
  const endpoint = typeof data.endpoint === "string" ? data.endpoint.trim() : "";
  const p256dh = typeof data.keys?.p256dh === "string" ? data.keys.p256dh.trim() : "";
  const auth = typeof data.keys?.auth === "string" ? data.keys.auth.trim() : "";
  if (!endpoint.startsWith("https://") || endpoint.length > 2048) return null;
  if (!p256dh || !auth || p256dh.length > 256 || auth.length > 256) return null;
  return { endpoint, p256dh, auth };
}

/** Saves the current user's browser push subscription. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  if (!rateLimit(`push-sub:${user.id}`, 20, 60_000).allowed) {
    return NextResponse.json({ error: "Too many attempts. Try again shortly." }, { status: 429 });
  }

  let data: SubscriptionInput;
  try {
    data = (await request.json()) as SubscriptionInput;
  } catch {
    return NextResponse.json({ error: "Invalid subscription." }, { status: 400 });
  }
  const subscription = parseSubscription(data);
  if (!subscription) return NextResponse.json({ error: "Invalid subscription." }, { status: 400 });

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", subscription);
  if (error) {
    console.error("[msu-store] push subscribe failed", error.message);
    return NextResponse.json({ error: "Could not save the subscription." }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}

/** Removes a subscription when the user turns push off. */
export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  let data: SubscriptionInput;
  try {
    data = (await request.json()) as SubscriptionInput;
  } catch {
    return NextResponse.json({ error: "Invalid subscription." }, { status: 400 });
  }
  const endpoint = typeof data.endpoint === "string" ? data.endpoint.trim() : "";
  if (!endpoint.startsWith("https://") || endpoint.length > 2048) {
    return NextResponse.json({ error: "Invalid subscription." }, { status: 400 });
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_push_subscription", { p_endpoint: endpoint });
  if (error) {
    console.error("[msu-store] push unsubscribe failed", error.message);
    return NextResponse.json({ error: "Could not remove the subscription." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
