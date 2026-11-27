"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function setNotificationPreferenceAction(enabled: boolean): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Please log in first.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_notifications_enabled", { p_enabled: enabled });
  if (error) throw new Error(error.message);
  revalidatePath("/profile");
}
