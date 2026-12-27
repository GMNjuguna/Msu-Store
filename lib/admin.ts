import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ttlMemo } from "@/lib/memo";
import type {
  AdminCounts, AuditItem, ReportItem, User, VerificationRequestItem,
} from "@/lib/types";
import type { Product } from "@/lib/types";

type Row = Record<string, any>;

async function mfaReady(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.listFactors();
  return Boolean(data?.totp?.some((factor) => factor.status === "verified"));
}

const ADMIN_ROLES = ["admin", "super_admin", "finance_admin", "support_admin", "developer_admin"];

export const ROLE_LABELS: Record<string, string> = {
  user: "Member",
  admin: "Admin",
  super_admin: "Super Admin",
  finance_admin: "Finance Admin",
  support_admin: "Customer Service Admin",
  developer_admin: "Developer Admin",
};

export async function requireAdmin(): Promise<User> {
  const user = await getCurrentUser();
  if (!user || !ADMIN_ROLES.includes(user.role || "") || user.status !== "active") notFound();
  if (!(await mfaReady())) redirect("/profile?mfa=1");
  return user;
}

export async function requireSuperAdmin(): Promise<User> {
  const user = await requireAdmin();
  if (user.role !== "super_admin") notFound();
  return user;
}

export async function requireFinanceAdmin(): Promise<User> {
  const user = await requireAdmin();
  if (user.role !== "finance_admin" && user.role !== "super_admin") notFound();
  return user;
}

export async function requireSupportAdmin(): Promise<User> {
  const user = await requireAdmin();
  if (!["support_admin", "admin", "super_admin"].includes(user.role || "")) notFound();
  return user;
}

export async function requireDeveloperAdmin(): Promise<User> {
  const user = await requireAdmin();
  if (user.role !== "developer_admin" && user.role !== "super_admin") notFound();
  return user;
}

function mapReport(row: Row): ReportItem {
  return {
    id: row.id, reporterId: row.reporter_id, type: row.type,
    targetId: (row.product_id || row.user_id || row.message_id || row.id) as string,
    productId: row.product_id, userId: row.user_id, conversationId: row.conversation_id,
    reason: row.reason, details: row.details ?? "", status: row.status,
    assignedTo: row.assigned_to, resolutionNote: row.resolution_note,
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

export async function listReports(status = "all"): Promise<ReportItem[]> {
  const supabase = await createClient();
  let query = supabase.from("reports").select("*").order("created_at", { ascending: false });
  if (status !== "all") query = query.eq("status", status);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(mapReport);
}

function mapAdminJson(row: Row): User {
  return {
    id: row.id, name: row.name, username: row.username,
    photoUrl: row.avatar_url, location: row.campus_area,
    createdAt: row.created_at, role: row.role, status: row.status,
    verifiedAt: row.verified_at,
  } as User;
}

export async function listUsers(search = ""): Promise<User[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_users");
  if (error) throw error;
  let users = ((data ?? []) as Row[]).map(mapAdminJson);
  if (search) {
    const needle = search.toLowerCase();
    users = users.filter((user) =>
      user.name.toLowerCase().includes(needle) || user.username.toLowerCase().includes(needle));
  }
  return users;
}

export async function listAdminProfiles(): Promise<User[]> {
  const users = await listUsers();
  return users.filter((user) => user.role === "admin" || user.role === "super_admin");
}

export async function listProductsForAdmin(filters: { q?: string; status?: string; category?: string } = {}): Promise<Product[]> {
  const supabase = await createClient();
  let query = supabase.from("products")
    .select("*, product_images(image_url, position)")
    .order("created_at", { ascending: false }).limit(200);
  if (filters.status && ["available", "sold", "reserved"].includes(filters.status)) query = query.eq("status", filters.status);
  if (filters.category) query = query.eq("category", filters.category);
  const { data, error } = await query;
  if (error) throw error;
  const needle = (filters.q || "").toLowerCase().trim();
  const rows = needle
    ? (data ?? []).filter((row) =>
        String(row.title || "").toLowerCase().includes(needle) ||
        String(row.id || "").toLowerCase().includes(needle) ||
        String(row.location || "").toLowerCase().includes(needle))
    : (data ?? []);
  return rows.map((row) => ({
    id: row.id, sellerId: row.seller_id, title: row.title, description: row.description,
    price: Number(row.price), category: row.category,
    condition: row.condition === "new" ? "New" : "Used", location: row.location,
    photos: (row.product_images ?? []).sort((a: Row, b: Row) => a.position - b.position).map((i: Row) => i.image_url),
    status: row.status, createdAt: row.created_at, updatedAt: row.updated_at,
    hidden: row.is_hidden, removedAt: row.removed_at, removedReason: row.removed_reason,
  } as Product & { hidden: boolean; removedAt: string | null; removedReason: string | null }));
}

export async function listVerificationRequests(): Promise<VerificationRequestItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("verification_requests").select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id, userId: row.user_id, type: row.type, note: row.note,
    status: row.status, reviewedBy: row.reviewed_by, reviewNote: row.review_note,
    createdAt: row.created_at,
  }));
}

export async function listAuditLogs(filters: { actor?: string; action?: string; from?: string } = {}): Promise<AuditItem[]> {
  const supabase = await createClient();
  let query = supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(300);
  if (filters.actor) query = query.eq("actor", filters.actor);
  if (filters.action) query = query.ilike("action", `%${filters.action}%`);
  if (filters.from) query = query.gte("created_at", filters.from);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id, actor: row.actor, target: row.target, action: row.action,
    reason: row.reason, metadata: row.metadata ?? {}, createdAt: row.created_at,
  }));
}

export async function getAdminCounts(): Promise<AdminCounts> {
  const supabase = await createClient();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [
    { count: newUsersWeek }, { count: activeListings }, { count: openReports },
    { count: itemsSold }, { count: messagesSent },
  ] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "available"),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "sold"),
    supabase.from("messages").select("id", { count: "exact", head: true }),
  ]);
  return {
    newUsersWeek: newUsersWeek ?? 0,
    activeListings: activeListings ?? 0,
    openReports: openReports ?? 0,
    itemsSold: itemsSold ?? 0,
    messagesSent: messagesSent ?? 0,
  };
}

export async function listSupportTickets(status = "all"): Promise<Array<Record<string, unknown>>> {
  const supabase = await createClient();
  let query = supabase.from("support_tickets").select("*").order("created_at", { ascending: false }).limit(200);
  if (status !== "all") query = query.eq("status", status);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function listAdvertsForAdmin(): Promise<Array<Record<string, any>>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("adverts")
    .select("*")
    .order("position", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    // Migration 0007 may not have been applied yet.
    console.error("[msu-store] adverts unavailable", error.message);
    return [];
  }
  return data ?? [];
}

export const getAppConfig = cache(async (): Promise<Record<string, unknown>> =>
  ttlMemo("app_config", 20_000, async () => {
    const supabase = await createClient();
    const { data } = await supabase.from("app_config").select("key, value");
    return Object.fromEntries((data ?? []).map((row) => [row.key, row.value]));
  }),
);

export async function getMeetupSpots(): Promise<Array<{ id: string; name: string; description: string }>> {
  const supabase = await createClient();
  const { data } = await supabase.from("meetup_spots").select("id,name,description").order("name");
  return data ?? [];
}

export async function getUserDetail(id: string) {
  const supabase = await createClient();
  const [{ data: profile }, { data: listings }, { data: reports }, { data: warnings }] = await Promise.all([
    supabase.rpc("admin_get_user_detail", { p_target: id }),
    supabase.from("products").select("id,title,status,price,created_at").eq("seller_id", id).order("created_at", { ascending: false }).limit(20),
    supabase.from("reports").select("id,type,reason,status,created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(20),
    supabase.from("user_warnings").select("id,reason,created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(20),
  ]);
  return { profile, listings: listings ?? [], reports: reports ?? [], warnings: warnings ?? [] };
}
