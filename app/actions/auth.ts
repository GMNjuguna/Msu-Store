"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { checkPassword, firstPasswordError } from "@/lib/password-rules";
import { clientIp, rateLimit } from "@/lib/security";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/types";
import { cleanText, validEmail, validPhotoUrl, validUsername } from "@/lib/validate";

const HOUR = 3_600_000;
const FIFTEEN_MIN = 15 * 60_000;
const GENERIC_SIGNIN = "That email and password do not match.";
const GENERIC_SENT = "If an account exists, we've sent a code.";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

async function limited(key: string, limit: number, windowMs: number): Promise<ActionState | null> {
  const result = rateLimit(key, limit, windowMs);
  if (result.allowed) return null;
  const seconds = Math.max(1, result.retryAfter);
  return { error: `Too many attempts. Please try again in ${Math.ceil(seconds / 60)} minute(s).`, retryAfter: seconds };
}

function signupError(message: string): ActionState {
  const text = message.toLowerCase();
  if (/rate|too many|limit/.test(text)) return { error: "Too many sign-up attempts. Please try again shortly." };
  if (/already registered|user already|exists/.test(text)) {
    return { error: "If this email isn't registered yet, we've sent a code. If you already have an account, log in or reset your password." };
  }
  if (/invalid email|bad email|format/.test(text)) return { error: "That email address is not valid. Check it and try again." };
  if (/domain|blocked|not authorized/.test(text)) return { error: "That email domain is not allowed. Use your campus email address." };
  if (/email|smtp|send|deliver/.test(text)) return { error: "We couldn't send your code. Please try again shortly or contact support." };
  return { error: "Something went wrong on our side. Please try again." };
}

function otpError(message: string): string {
  const text = message.toLowerCase();
  if (/rate|limit|too many|attempt|security/.test(text)) {
    return "Too many attempts. Please wait a few minutes and request a new code.";
  }
  if (/expired/.test(text)) return "That code has expired. Request a new one.";
  if (/invalid|not found|already used|token|otp|code/.test(text)) {
    return "That code isn't right. Check your email and try again.";
  }
  return "We couldn't verify that code. Please request a new one and try again.";
}

export async function checkUsernameAction(username: string): Promise<boolean> {
  const value = cleanText(username, 30).toLowerCase();
  if (!validUsername(value)) return false;
  const supabase = await createClient();
  const { data } = await supabase.from("public_profiles").select("id").eq("username", value).maybeSingle();
  return !data;
}

export async function signUpAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const name = cleanText(form.get("name"), 80);
  const username = cleanText(form.get("username"), 30).toLowerCase();
  const email = cleanText(form.get("email"), 200).toLowerCase();
  const password = cleanText(form.get("password"), 200);
  const confirm = cleanText(form.get("confirmPassword"), 200);
  const campusArea = cleanText(form.get("location"), 120);

  if (name.length < 2) return { error: "Enter your name." };
  if (!validUsername(username)) return { error: "Username: 3–20 lowercase letters, numbers or underscores, starting with a letter." };
  if (!validEmail(email)) return { error: "That email address is not valid. Check it and try again." };
  if (password !== confirm) return { error: "Passwords do not match." };
  if (form.get("terms") !== "1") return { error: "Please accept the Terms of Service and Privacy Policy." };
  const rules = checkPassword(password, { username, name, email });
  if (!rules.valid) {
    const missing = rules.rules.filter((rule) => !rule.ok).map((rule) => rule.label).join(", ");
    return { error: `Password is missing: ${missing}.` };
  }

  const ip = clientIp(await headers());
  const blocked = (await limited(`signup:ip:${ip}`, 8, HOUR)) ?? (await limited(`signup:email:${email}`, 3, HOUR));
  if (blocked) return blocked;

  const supabase = await createClient();
  const { data: taken } = await supabase.from("public_profiles").select("id").eq("username", username).maybeSingle();
  if (taken) return { error: "That username is taken. Pick another." };

  const { error: signUpError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name, username, campus_area: campusArea, terms_accepted: "true" },
    },
  });
  if (signUpError) {
    console.error("[msu-store] signup failed", JSON.stringify(signUpError));
    return signupError(signUpError.message);
  }
  return { ok: true, kind: "verify", purpose: "signup", email };
}

export async function verifySignUpAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const email = cleanText(form.get("email"), 200).toLowerCase();
  const token = cleanText(form.get("code"), 6).replace(/\D/g, "");
  if (!validEmail(email) || !/^\d{6}$/.test(token)) return { error: "Enter the 6-digit code we sent you." };
  const ip = clientIp(await headers());
  if (await limited(`otp:${ip}:${email}`, 3, FIFTEEN_MIN)) return { error: "Too many code attempts. Try again in a few minutes." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "signup" });
  if (error || !data.user) {
    console.error("[msu-store] signup verify failed", JSON.stringify(error));
    return { error: otpError(error?.message ?? "Invalid code") };
  }
  return { ok: true, kind: "verified" };
}

export async function resendOtpAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const email = cleanText(form.get("email"), 200).toLowerCase();
  const purpose = cleanText(form.get("purpose"), 20);
  if (!validEmail(email) || (purpose !== "signup" && purpose !== "reset")) return { error: "Invalid request." };
  if (await limited(`resend:${purpose}:${email}`, 1, 60_000)) return { error: "Please wait a moment before requesting another code." };
  if (await limited(`otp-hour:${purpose}:${email}`, 5, HOUR)) return { error: "Too many codes requested. Try again later." };

  const supabase = await createClient();
  if (purpose === "signup") {
    const { error } = await supabase.auth.resend({ type: "signup", email });
    if (error) return { error: otpError(error.message) };
  } else {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) return { error: otpError(error.message) };
  }
  return { ok: true, message: "A new code is on its way." };
}

export async function signInAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const email = cleanText(form.get("email"), 200).toLowerCase();
    const password = cleanText(form.get("password"), 200);
    if (!email || !password) return { error: "Enter your email and password." };
    const ip = clientIp(await headers());
    if (await limited(`login:${ip}:${email}`, 15, FIFTEEN_MIN)) return { error: GENERIC_SIGNIN };

    const supabase = await createClient();
    // Never reveal whether the email is registered — use the same error for
    // unknown accounts and wrong passwords.
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) return { error: GENERIC_SIGNIN };
    const { data: profile } = await supabase.rpc("get_my_profile");
    const row = profile as { status?: string; status_reason?: string } | null;
    if (row?.status === "banned") {
      await supabase.auth.signOut();
      return { error: `This account is banned. ${row.status_reason || ""} Contact support: masenostore@gmail.com` };
    }
    return { ok: true, kind: "login" };
  } catch (error) {
    console.error("[msu-store] sign in crashed", (error as Error).message);
    return { error: "We couldn't reach the server. Check your connection and try again." };
  }
}

export async function changePasswordAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || !user.email) return { error: "Please log in first." };
  const current = cleanText(form.get("currentPassword"), 200);
  const password = cleanText(form.get("password"), 200);
  const confirm = cleanText(form.get("confirmPassword"), 200);
  if (!current) return { error: "Enter your current password." };
  if (password !== confirm) return { error: "New passwords do not match." };

  const supabase = await createClient();
  const { error: checkError } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (checkError) return { error: "Your current password is incorrect." };

  const context = { username: user.username, name: user.name, email: user.email };
  const ruleError = firstPasswordError(password, context);
  if (ruleError || !checkPassword(password, context).valid) {
    return { error: ruleError ?? "New password does not meet the requirements." };
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Could not change your password. Try again." };
  await supabase.auth.signOut({ scope: "others" });
  revalidatePath("/profile");
  return { ok: true, message: "Password changed successfully." };
}

export async function deleteAccountAction(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Please log in first.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw new Error(error.message);
  await supabase.auth.signOut();
  revalidatePath("/");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/");
}

export async function requestPasswordResetAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const email = cleanText(form.get("email"), 200).toLowerCase();
  if (!validEmail(email)) return { ok: true, kind: "verify", purpose: "reset", email, message: GENERIC_SENT };
  const ip = clientIp(await headers());
  if (await limited(`reset:${ip}`, 5, HOUR)) return { ok: true, kind: "verify", purpose: "reset", email, message: GENERIC_SENT };

  const supabase = await createClient();
  const { data: exists, error: existsError } = await supabase.rpc("account_exists", { p_email: email });
  if (existsError) {
    console.error("[msu-store] account_exists unavailable", existsError.message);
    await supabase.auth.resetPasswordForEmail(email);
  } else if (exists) {
    await supabase.auth.resetPasswordForEmail(email);
  }
  // Same response whether or not the account exists.
  return { ok: true, kind: "verify", purpose: "reset", email, message: GENERIC_SENT };
}

export async function verifyResetAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const email = cleanText(form.get("email"), 200).toLowerCase();
  const token = cleanText(form.get("code"), 6).replace(/\D/g, "");
  if (!validEmail(email) || !/^\d{6}$/.test(token)) return { error: "Enter the 6-digit code we sent you." };
  const ip = clientIp(await headers());
  if (await limited(`reset-otp:${ip}:${email}`, 5, FIFTEEN_MIN)) {
    return { error: "Too many code attempts. Try again in a few minutes." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "recovery" });
  if (error || !data.user) {
    console.error("[msu-store] reset verify failed", JSON.stringify(error));
    return { error: otpError(error?.message ?? "Invalid code") };
  }

  const { data: profile } = await supabase
    .from("public_profiles")
    .select("username, name")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile || !data.user.email) return { error: "Could not find that account." };
  return {
    ok: true,
    kind: "resetPassword",
    context: { username: profile.username, name: profile.name, email: data.user.email },
  };
}

export async function resetPasswordAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const password = cleanText(form.get("password"), 200);
  const confirm = cleanText(form.get("confirmPassword"), 200);
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return { error: "Your reset session expired. Request a new code." };
  if (password !== confirm) return { error: "Passwords do not match." };

  const { data: profile } = await supabase
    .from("public_profiles")
    .select("username, name")
    .eq("id", user.id)
    .maybeSingle();
  const context = profile && user.email
    ? { username: profile.username as string, name: profile.name as string, email: user.email }
    : {};
  const error = firstPasswordError(password, context);
  if (error || !checkPassword(password, context).valid) {
    return { error: error ?? "Password does not meet all the requirements below." };
  }

  const { error: updateError } = await supabase.auth.updateUser({ password });
  if (updateError) return { error: "Could not change your password. Request a new code." };
  // End the recovery session completely so the user must log in with the new
  // password. Staying logged in made it look like the reset was skipped.
  await supabase.auth.signOut();
  return { ok: true, kind: "resetDone", message: "Password updated. Log in with your new password." };
}

export async function updateProfileAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in first." };
  const name = cleanText(form.get("name"), 80);
  const username = cleanText(form.get("username"), 30).toLowerCase();
  const phone = cleanText(form.get("phone"), 40);
  const campusArea = cleanText(form.get("location"), 120);
  const submittedPhoto = cleanText(form.get("photoUrl"), 500);

  if (name.length < 2) return { error: "Enter your name." };
  if (!validUsername(username)) return { error: "Username: 3–20 letters, numbers or underscores." };
  let avatarUrl: string | null = user.photoUrl;
  if (submittedPhoto === "__REMOVE__") avatarUrl = null;
  else if (submittedPhoto) {
    if (!validPhotoUrl(submittedPhoto)) return { error: "That photo could not be saved. Upload it again." };
    avatarUrl = submittedPhoto;
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_my_profile", {
    p_name: name,
    p_username: username,
    p_phone: phone || null,
    p_campus_area: campusArea || null,
    p_avatar_url: avatarUrl,
  });
  if (error) {
    console.error("[msu-store] profile update failed", error.message);
    if (/username taken/i.test(error.message)) return { error: "That username is taken. Pick another." };
    return { error: process.env.NODE_ENV === "development" ? `Could not save your profile: ${error.message}` : "Could not save your profile. Please try again." };
  }
  await supabase.auth.updateUser({ data: { name, username, campus_area: campusArea } });
  revalidatePath("/profile");
  revalidatePath("/");
  return { ok: true };
}
