import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncBillNotifications } from "@/lib/bills";

export const runtime = "nodejs";

/** Weekly maintenance called by GitHub Actions: expires 31-day listings and
 *  notifies the super admin about upcoming/overdue system bills. */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    await admin.rpc("expire_old_listings");
    const { data: supers } = await admin.from("profiles")
      .select("id").eq("role", "super_admin").eq("status", "active");
    for (const superUser of supers ?? []) {
      await syncBillNotifications(superUser.id, admin);
    }
    return NextResponse.json({ ok: true, checked: supers?.length ?? 0 });
  } catch (error) {
    console.error("[msu-store] maintenance failed", (error as Error).message);
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
