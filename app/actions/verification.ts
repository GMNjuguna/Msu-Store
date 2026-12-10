"use server";

import { randomInt, randomUUID, createHash } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cleanText } from "@/lib/validate";
import { deliverOtp } from "@/lib/otp-delivery";
import type { VerifyResult } from "@/lib/types";

const OTP_MINUTES = 10;
const ID_TYPES = ["national_id", "passport", "student_id", "driving_licence"];

function hash(value: string): string {
  const salt = process.env.OTP_HASH_SALT;
  if (!salt) {
    if (process.env.NODE_ENV === "production") throw new Error("Server configuration error: OTP_HASH_SALT is missing.");
    return createHash("sha256").update(`dev:${value.trim().toLowerCase()}`).digest("hex");
  }
  return createHash("sha256").update(`${salt}:${value.trim().toLowerCase()}`).digest("hex");
}

function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  // Already international, e.g. 254712345678
  if (digits.startsWith("254") && digits.length === 12) return `+${digits}`;
  // Kenyan local format: 0712345678 or 712345678
  let local = digits.startsWith("0") ? digits.slice(1) : digits;
  if (local.length === 9 && /^[17]/.test(local)) return `+254${local}`;
  if (local.length >= 10 && local.length <= 15) return `+${local}`;
  return null;
}

export async function requestPhoneOtpAction(phoneRaw: string): Promise<VerifyResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in first." };
  const phone = normalizePhone(phoneRaw);
  if (!phone) return { ok: false, error: "Enter a valid phone number with country code, e.g. +254712345678." };

  const ip = clientIp(await headers());
  if (!rateLimit(`phone-otp:${ip}`, 5, 3_600_000).allowed) {
    return { ok: false, error: "Too many codes requested. Try again in an hour." };
  }

  const code = String(randomInt(100000, 1000000));
  const expires = new Date(Date.now() + OTP_MINUTES * 60_000).toISOString();
  // The hash is generated here and never sent to the browser. Only the
  // service role may call the OTP RPCs (migration 0018).
  const admin = createAdminClient();
  const { error } = await admin.rpc("save_phone_otp", {
    p_user_id: user.id, p_phone: phone, p_hash: hash(code), p_expires: expires,
  });
  if (error) return { ok: false, error: error.message };

  const delivery = await deliverOtp(phone, code);
  if (!delivery.sent) {
    // Development fallback is only used when NO provider is configured.
    if (delivery.channel === "dev" && process.env.NODE_ENV === "development") {
      return {
        ok: true,
        channel: "dev",
        message: `Development only — no SMS provider is configured. Use code ${code}. It expires in ${OTP_MINUTES} minutes.`,
        devCode: code,
      };
    }
    return { ok: false, error: delivery.error || "We couldn't send your code." };
  }
  return {
    ok: true,
    channel: "sms",
    message: `We sent a 6-digit code to ${phone} via SMS. It expires in ${OTP_MINUTES} minutes.`,
  };
}

export async function verifyPhoneOtpAction(phoneRaw: string, codeRaw: string): Promise<VerifyResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in first." };
  const phone = normalizePhone(phoneRaw);
  const code = codeRaw.replace(/\D/g, "");
  if (!phone || !/^\d{6}$/.test(code)) return { ok: false, error: "Enter the 6-digit code." };

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("check_phone_otp", {
    p_user_id: user.id, p_phone: phone, p_hash: hash(code),
  });
  if (error) return { ok: false, error: error.message };
  const result = String(data);
  if (result === "verified") {
    revalidatePath("/profile");
    return { ok: true, message: "Phone number verified. Thank you." };
  }
  const messages: Record<string, string> = {
    invalid: "That code is not correct. Check the WhatsApp message and try again.",
    expired: "That code expired. Request a new one.",
    too_many: "Too many attempts. Request a new code.",
    not_found: "No code found for that number. Request a new one.",
  };
  return { ok: false, error: messages[result] || "Could not verify that code." };
}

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
  return { ok: true, message: "Document submitted. A moderator will review it shortly." };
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
  revalidatePath("/admin/kyc");
  revalidatePath("/profile");
}
