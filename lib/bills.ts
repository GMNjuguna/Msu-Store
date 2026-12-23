import "server-only";
import { getAppConfig } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SystemBill } from "@/lib/types";

const DEFAULT_BILLS: SystemBill[] = [
  { id: "supabase", name: "Supabase Pro (database & auth)", amount: "$25", cycle: "monthly", dueDate: "", status: "unpaid", notes: "Avoids free-project inactivity pause" },
  { id: "vercel", name: "Vercel Pro (hosting)", amount: "$20", cycle: "monthly", dueDate: "", status: "unpaid", notes: "Required for commercial use" },
  { id: "resend", name: "Resend (email)", amount: "Free / $20", cycle: "monthly", dueDate: "", status: "unpaid", notes: "Free tier covers ~3,000 emails/mo" },
  { id: "domain", name: "Domain name", amount: "$15", cycle: "yearly", dueDate: "", status: "unpaid", notes: "Optional until custom domain is added" },
];

export async function getSystemBills(): Promise<SystemBill[]> {
  const config = await getAppConfig();
  const raw = config.system_bills;
  if (!Array.isArray(raw)) return DEFAULT_BILLS;
  return raw as SystemBill[];
}

/** Notifies the super admin when an unpaid system bill is due soon or overdue. */
export async function syncBillNotifications(
  userId: string,
  client?: SupabaseClient,
): Promise<void> {
  const bills = await getSystemBills();
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  const due = bills.filter((bill) => bill.status === "unpaid" && bill.dueDate && bill.dueDate <= soon);
  if (!due.length) return;

  const supabase = client ?? (await createClient());
  const { data: existing } = await supabase.from("notifications")
    .select("id,title,read_at")
    .eq("user_id", userId)
    .eq("type", "bills");
  const titles = new Set((existing ?? []).map((n) => n.title));
  for (const bill of due) {
    const overdue = bill.dueDate < today;
    const title = `${overdue ? "Overdue" : "Upcoming"} system payment: ${bill.name}`;
    if (titles.has(title)) continue;
    await supabase.from("notifications").insert({
      user_id: userId, type: "bills", title,
      body: `${bill.amount} ${bill.cycle} — due ${bill.dueDate}. ${bill.notes || ""}`,
    });
  }
}
