import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { pushConfigured, sendPush, type PushPayload, type PushSubscriptionRow } from "@/lib/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Called by a scheduler (Vercel Cron, GitHub Actions, cron-job.org, ...).
 *  Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically. */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const provided = Buffer.from(token);
  const expected = Buffer.from(secret);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

type PendingNotification = {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  conversation_id: string | null;
};

/** Vercel Cron issues GET; the GitHub workflow issues POST. Both are accepted. */
export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}

async function run(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !pushConfigured()) {
    return NextResponse.json({ skipped: "Web Push is not configured." });
  }

  const admin = createAdminClient();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: pending, error } = await admin
    .from("notifications")
    .select("id, user_id, title, body, conversation_id")
    .is("push_sent_at", null)
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) {
    console.error("[msu-store] push sender query failed", error.message);
    return NextResponse.json({ error: "Could not load notifications." }, { status: 500 });
  }
  const rows = (pending ?? []) as PendingNotification[];
  if (!rows.length) return NextResponse.json({ processed: 0, sent: 0, removed: 0 });

  const userIds = [...new Set(rows.map((row) => row.user_id))];
  const [{ data: profiles }, { data: subscriptions }] = await Promise.all([
    admin.from("profiles").select("id, notifications_enabled").in("id", userIds),
    admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", userIds),
  ]);
  const enabled = new Set((profiles ?? []).filter((p) => p.notifications_enabled).map((p) => p.id));
  const byUser = new Map<string, PushSubscriptionRow[]>();
  for (const sub of (subscriptions ?? []) as PushSubscriptionRow[]) {
    const list = byUser.get(sub.user_id) ?? [];
    list.push(sub);
    byUser.set(sub.user_id, list);
  }

  const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  const goneIds: string[] = [];
  let sent = 0;

  for (const row of rows) {
    if (enabled.has(row.user_id)) {
      const url = new URL(row.conversation_id ? `/inbox/${row.conversation_id}` : "/inbox", base);
      const payload: PushPayload = {
        title: row.title || "Msu Store",
        body: row.body || "You have a new notification.",
        url: url.pathname + url.search,
        tag: `notification-${row.id}`,
      };
      for (const subscription of byUser.get(row.user_id) ?? []) {
        const result = await sendPush(subscription, payload);
        if (result.sent) sent += 1;
        if (result.gone) goneIds.push(subscription.id);
      }
    }
  }

  // Mark processed even with no subscribers so the queue does not grow forever.
  const { error: markError } = await admin
    .from("notifications")
    .update({ push_sent_at: new Date().toISOString() })
    .in("id", rows.map((row) => row.id))
    .is("push_sent_at", null);
  if (markError) console.error("[msu-store] push delivery marking failed", markError.message);

  if (goneIds.length) {
    const { error: cleanupError } = await admin.from("push_subscriptions").delete().in("id", goneIds);
    if (cleanupError) console.error("[msu-store] stale push cleanup failed", cleanupError.message);
  }

  return NextResponse.json({ processed: rows.length, sent, removed: goneIds.length }, { headers: { "Cache-Control": "no-store" } });
}
