import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { User, Viewer } from "@/lib/types";

function profileToUser(profile: Record<string, unknown>, email?: string): User {
  return {
    id: profile.id as string,
    email,
    username: profile.username as string,
    name: profile.name as string,
    photoUrl: (profile.avatar_url as string | null) ?? null,
    phone: (profile.phone as string | null) ?? null,
    location: (profile.campus_area as string | null) ?? null,
    createdAt: profile.created_at as string,
    role: (profile.role as User["role"]) ?? "user",
    status: (profile.status as User["status"]) ?? "active",
    suspendedUntil: (profile.suspended_until as string | null) ?? null,
    statusReason: (profile.status_reason as string | null) ?? null,
    notificationsEnabled: Boolean(profile.notifications_enabled),
  };
}

// React cache() deduplicates the two auth round trips when several server
// components (layout, page, actions) ask for the same user in one request.
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const { data: profile, error: profileError } = await supabase.rpc("get_my_profile");
  if (profileError || !profile) {
    console.error("[msu-store] profile lookup failed", profileError?.message);
    return null;
  }
  return profileToUser(profile as Record<string, unknown>, data.user.email);
});

export async function requireUser(next?: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

export function toViewer(user: User): Viewer {
  return {
    id: user.id,
    role: user.role,
    status: user.status,
    statusReason: user.statusReason,
    suspendedUntil: user.suspendedUntil,
    username: user.username,
    name: user.name,
    photoUrl: user.photoUrl,
    location: user.location,
    createdAt: user.createdAt,
    notificationsEnabled: user.notificationsEnabled,
  };
}
