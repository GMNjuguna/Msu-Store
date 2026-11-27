import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type VerificationState = {
  phone: string | null;
  phoneVerifiedAt: string | null;
  kycStatus: "unverified" | "pending" | "verified" | "rejected";
  document: {
    status: string;
    idType: string;
    idLast4: string;
    note?: string;
    createdAt?: string;
  } | null;
};

/** Ensures the notification bell shows what the user still needs to do. */
export async function syncVerificationNotifications(): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc("sync_verification_notifications");
}

export const getMyVerification = cache(async (): Promise<VerificationState> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_my_verification");
  const row = (data ?? {}) as Record<string, any>;
  return {
    phone: row.phone ?? null,
    phoneVerifiedAt: row.phoneVerifiedAt ?? null,
    kycStatus: row.kycStatus ?? "unverified",
    document: row.document ?? null,
  };
});
