"use server";

import { randomUUID, createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendVerificationEmail } from "@/lib/email-notify";
import { cleanText } from "@/lib/validate";
import type { VerifyResult } from "@/lib/types";

const ID_TYPES = ["national_id", "passport", "student_id", "driving_licence"];

function hash(value: string): string {
  const salt = process.env.OTP_HASH_SALT;
  if (!salt) {
    if (process.env.NODE_ENV === "production") throw new Error("Server configuration error: OTP_HASH_SALT is missing.");
    return createHash("sha256").update(`dev:${value.trim().toLowerCase()}`).digest("hex");
  }
  return createHash("sha256").update(`${salt}:${value.trim().toLowerCase()}`).digest("hex");
}

// Verification is free and document-based: users upload their ID details and
// photo, and outcomes are delivered through in-app, push and email notifications.
// No SMS or WhatsApp OTP is sent by this application.
export async function submitIdentityAction(form: FormData): Promise<VerifyResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in first." };
  const legalName = cleanText(form.get("legalName"), 100);
  const idType = cleanText(form.get("idType"), 30);
  const phone = cleanText(form.get("phone"), 30);
  const studentId = cleanText(form.get("studentId"), 60);
  const kenyaId = cleanText(form.get("kenyaId"), 60);
  const idNumber = kenyaId || studentId || cleanText(form.get("idNumber"), 60);
  const consent = form.get("consent") === "1";
  const file = form.get("document");
  if (legalName.length < 3) return { ok: false, error: "Enter the full name as it appears on your document." };
  if (!ID_TYPES.includes(idType)) return { ok: false, error: "Choose a document type." };
  if (idNumber.length < 4) return { ok: false, error: "Enter your Kenyan ID or student ID number." };
  if (!phone && !studentId && !kenyaId) return { ok: false, error: "Add at least one contact or ID detail." };
  if (!consent) return { ok: false, error: "Please agree to the verification data policy." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Attach a clear photo of your document." };
  if (file.size > 5 * 1024 * 1024) return { ok: false, error: "Document photos must be under 5MB." };
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return { ok: false, error: "Use a JPG, PNG or WebP photo." };
  }

  const supabase = await createClient();
  const path = `${user.id}/${randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage.from("kyc-documents").upload(
    path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false },
  );
  if (uploadError) return { ok: false, error: "Could not upload your document. Try again." };

  const { error } = await supabase.rpc("submit_identity_document", {
    p_legal_name: legalName,
    p_id_type: idType,
    p_id_number: idNumber,
    p_phone: phone,
    p_student_id: studentId,
    p_kenya_id: kenyaId,
    p_id_last4: idNumber.slice(-4),
    p_id_hash: hash(idNumber),
    p_path: path,
    p_consent: consent,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/profile");
  return { ok: true, message: "Details submitted. You'll be notified here and by email once verification is complete." };
}

export async function reviewIdentityAction(form: FormData): Promise<void> {
  await requireAdmin();
  const id = cleanText(form.get("id"), 60);
  const status = cleanText(form.get("status"), 20);
  const note = cleanText(form.get("note"), 500);
  const confirmedNumber = cleanText(form.get("confirmedNumber"), 60);
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_identity_document", {
    p_id: id,
    p_status: status,
    p_note: note,
    p_confirmed_hash: confirmedNumber ? hash(confirmedNumber) : "",
  });
  if (error) throw new Error(error.message);

  // Send the result by email as well as in-app/push notifications.
  try {
    const admin = createAdminClient();
    const { data: doc } = await admin.from("identity_documents").select("user_id").eq("id", id).maybeSingle();
    if (doc?.user_id) {
      const { data: authUser } = await admin.auth.admin.getUserById(doc.user_id);
      if (authUser.user?.email && status !== "pending") {
        await sendVerificationEmail({
          to: authUser.user.email,
          status: status === "verified" ? "validated" : "rejected",
          note,
        });
      }
    }
  } catch (err) {
    console.error("[msu-store] verification email skipped", (err as Error).message);
  }

  revalidatePath("/admin/kyc");
  revalidatePath("/profile");
}
