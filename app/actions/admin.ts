"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireAdmin, requireSuperAdmin } from "@/lib/admin";
import { clientIp, rateLimit } from "@/lib/security";
import { createClient } from "@/lib/supabase/server";
import { invalidateMemo } from "@/lib/memo";
import { cleanText } from "@/lib/validate";

const HOUR = 3_600_000;
const MINUTE = 60_000;

async function guard(key: string, limit = 60, window = MINUTE) {
  if (!rateLimit(key, limit, window).allowed) throw new Error("Too many admin actions. Slow down.");
}

async function reverify(password: string) {
  const user = await requireSuperAdmin();
  if (!user.email || !password) throw new Error("Enter your password to confirm.");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: user.email, password });
  if (error) throw new Error("That password is not correct.");
}

export async function updateReportAction(form: FormData): Promise<void> {
  const admin = await requireAdmin();
  await guard(`admin-report:${admin.id}`, 80);
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_report", {
    p_report: cleanText(form.get("reportId"), 60),
    p_status: cleanText(form.get("status"), 20),
    p_note: cleanText(form.get("note"), 1000),
    p_assign: cleanText(form.get("assign"), 60) || admin.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/reports");
}

export async function moderateProductAction(form: FormData): Promise<void> {
  const admin = await requireAdmin();
  await guard(`admin-moderate:${admin.id}`, 60);
  const supabase = await createClient();
  const { error } = await supabase.rpc("moderate_product", {
    p_product: cleanText(form.get("productId"), 60),
    p_action: cleanText(form.get("action"), 20),
    p_reason: cleanText(form.get("reason"), 1000),
  });
  if (error) throw new Error(error.message);
  invalidateMemo("feed:");
  revalidatePath("/admin/listings");
  revalidatePath("/");
}

export async function setUserStatusAction(form: FormData): Promise<void> {
  const admin = await requireAdmin();
  await guard(`admin-status:${admin.id}`, 40);
  const status = cleanText(form.get("status"), 20);
  if (status === "banned") await reverify(cleanText(form.get("password"), 200));
  const days = Number(cleanText(form.get("days"), 3));
  const until = status === "suspended" && Number.isFinite(days) && days > 0
    ? new Date(Date.now() + days * 86_400_000).toISOString()
    : null;
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_status", {
    p_target: cleanText(form.get("userId"), 60),
    p_status: status,
    p_until: until,
    p_reason: cleanText(form.get("reason"), 1000),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/users");
}

export async function warnUserAction(form: FormData): Promise<void> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("warn_user", {
    p_target: cleanText(form.get("userId"), 60),
    p_reason: cleanText(form.get("reason"), 1000),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/users");
}

export async function reviewVerificationAction(form: FormData): Promise<void> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_verification", {
    p_request: cleanText(form.get("requestId"), 60),
    p_approve: form.get("approve") === "1",
    p_note: cleanText(form.get("note"), 1000),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/verification");
}

export async function setUserRoleAction(form: FormData): Promise<void> {
  await reverify(cleanText(form.get("password"), 200));
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_role", {
    p_target: cleanText(form.get("userId"), 60),
    p_role: cleanText(form.get("role"), 20),
    p_reason: cleanText(form.get("reason"), 1000),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/admins");
}

export async function saveSystemBillsAction(bills: Array<{
  id: string; name: string; amount: string; cycle: string; dueDate: string; status: string; notes?: string;
}>): Promise<void> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_app_config", {
    p_key: "system_bills", p_value: bills as never,
  });
  if (error) throw new Error(error.message);
  invalidateMemo("app_config");
  revalidatePath("/admin/bills");
  revalidatePath("/admin");
}

export async function setAppConfigAction(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const key = cleanText(form.get("key"), 60);
  const raw = cleanText(form.get("value"), 4000);
  let value: unknown;
  if (key === "announcement") value = raw;
  else {
    try { value = JSON.parse(raw); } catch { throw new Error("Value must be valid JSON."); }
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_app_config", { p_key: key, p_value: value as never });
  if (error) throw new Error(error.message);
  invalidateMemo("app_config");
  revalidatePath("/admin/settings");
  revalidatePath("/");
}

export async function deleteUserDataAction(form: FormData): Promise<void> {
  await reverify(cleanText(form.get("password"), 200));
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_user_data", {
    p_target: cleanText(form.get("userId"), 60),
    p_reason: cleanText(form.get("reason"), 1000),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/users");
}

export async function replySupportAction(form: FormData): Promise<void> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("reply_support_ticket", {
    p_id: cleanText(form.get("ticketId"), 60),
    p_status: cleanText(form.get("status"), 20),
    p_reply: cleanText(form.get("reply"), 3000),
    p_note: cleanText(form.get("note"), 1000),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/support");
}

export async function logReportViewAction(reportId: string, conversationId: string): Promise<void> {
  const admin = await requireAdmin();
  await guard(`admin-view:${admin.id}`, 100);
  const supabase = await createClient();
  const { error } = await supabase.rpc("log_report_view", {
    p_report: reportId, p_conversation: conversationId,
  });
  if (error) throw new Error(error.message);
}

export async function checkAdminIp(): Promise<void> {
  const admin = await requireAdmin();
  await guard(`admin-ip:${clientIp(await headers())}:${admin.id}`, 200);
}
