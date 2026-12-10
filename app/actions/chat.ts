"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import {
  acceptOffer, completeDeal, counterOffer, deleteMessage, editMessage, getConversation,
  makeOffer, makeReview, markConversationRead, markNotificationRead, notify, proposeMeetup, releaseReservation,
  setConversationSetting, touchLastSeen, updateMeetup, withdrawOffer, listDeals,
} from "@/lib/data";
import { clientIp, rateLimit } from "@/lib/security";
import { hashSecret } from "@/lib/security-otp";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/types";
import { cleanText } from "@/lib/validate";

export async function markConversationReadAction(conversationId: string): Promise<void> {
  const user = await requireUser();
  await markConversationRead(conversationId, user.id);
}

const HOUR = 3_600_000;
const MINUTE = 60_000;

async function allow(key: string, limit: number, windowMs: number): Promise<string | null> {
  return rateLimit(key, limit, windowMs).allowed
    ? null
    : "You're doing that a bit too fast. Try again shortly.";
}

async function otherId(conversationId: string, userId: string): Promise<string | null> {
  const conversation = await getConversation(conversationId, userId);
  if (!conversation) return null;
  return conversation.buyerId === userId ? conversation.sellerId : conversation.buyerId;
}

export async function markNotificationReadAction(form: FormData): Promise<void> {
  const user = await requireUser();
  const id = cleanText(form.get("id"), 60);
  if (id) await markNotificationRead(id, user.id);
}

export async function touchPresenceAction(conversationId: string): Promise<void> {
  const user = await requireUser();
  await touchLastSeen(user.id);
  if (conversationId) {
    const other = await otherId(conversationId, user.id);
    if (other) revalidatePath(`/inbox/${conversationId}`);
  }
}

export async function toggleSettingAction(form: FormData): Promise<void> {
  const user = await requireUser();
  const conversationId = cleanText(form.get("conversationId"), 60);
  const key = cleanText(form.get("key"), 20) as "pinned" | "archived" | "muted";
  if (!["pinned", "archived", "muted"].includes(key) || !conversationId) return;
  await setConversationSetting(user.id, conversationId, { [key]: form.get("value") === "1" });
  revalidatePath("/inbox");
  revalidatePath(`/inbox/${conversationId}`);
}

export async function editMessageAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const id = cleanText(form.get("messageId"), 60);
  const body = cleanText(form.get("body"), 2000);
  if (!body) return { error: "Write something first." };
  const updated = await editMessage(id, user.id, body);
  if (!updated) return { error: "You can only edit your own recent messages." };
  return { ok: true };
}

export async function deleteMessageAction(form: FormData): Promise<void> {
  const user = await requireUser();
  await deleteMessage(cleanText(form.get("messageId"), 60), user.id);
}

export async function sharePhoneAction(form: FormData): Promise<void> {
  const user = await requireUser();
  const conversationId = cleanText(form.get("conversationId"), 60);
  const phone = cleanText(form.get("phone"), 40);
  if (!conversationId || !phone) return;
  const { sendMessage } = await import("@/lib/data");
  await sendMessage({
    conversationId, senderId: user.id,
    body: `My number is ${phone}`, imageUrl: null, type: "system",
  });
  revalidatePath(`/inbox/${conversationId}`);
}

// Offers --------------------------------------------------------------------
export async function makeOfferAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const conversationId = cleanText(form.get("conversationId"), 60);
  const productId = cleanText(form.get("productId"), 60);
  const amount = Number(cleanText(form.get("amount"), 20));
  const note = cleanText(form.get("note"), 500);
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter a valid amount in KSh." };
  const ip = clientIp(await headers());
  if (await allow(`offer:${ip}`, 20, HOUR)) return { error: "Too many offers. Try again later." };
  const conversation = await getConversation(conversationId, user.id);
  if (!conversation?.product) return { error: "Conversation not found." };
  // A client must not be able to attach an offer to a different listing:
  // accept_offer reserves and later sells whatever product_id it is given.
  if (productId !== conversation.product.id) return { error: "That product is not part of this conversation." };
  if (amount > Number(conversation.product.price)) return { error: "Offer cannot be higher than the listing price." };
  try {
    const offer = await makeOffer({ conversationId, productId, madeBy: user.id, amount, note });
    const other = await otherId(conversationId, user.id);
    if (other) await notify({ userId: other, conversationId, type: "offer", title: "New offer", body: `KSh ${amount.toLocaleString("en-KE")}` });
    revalidatePath(`/inbox/${conversationId}`);
    return { ok: true, offerId: offer.id };
  } catch (error) {
    return { error: (error as Error).message || "Could not send the offer." };
  }
}

export async function acceptOfferAction(form: FormData): Promise<void> {
  const user = await requireUser();
  const offerId = cleanText(form.get("offerId"), 60);
  const conversationId = cleanText(form.get("conversationId"), 60);
  try {
    const offer = await acceptOffer(offerId);
    const other = await otherId(conversationId, user.id);
    if (other) await notify({ userId: other, conversationId, type: "offer", title: "Offer accepted", body: `KSh ${offer.amount.toLocaleString("en-KE")}` });
  } catch (error) {
    console.error("[msu-store] accept offer failed", (error as Error).message);
  }
  revalidatePath(`/inbox/${conversationId}`);
  revalidatePath("/");
}

export async function counterOfferAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const offerId = cleanText(form.get("offerId"), 60);
  const conversationId = cleanText(form.get("conversationId"), 60);
  const amount = Number(cleanText(form.get("amount"), 20));
  const note = cleanText(form.get("note"), 500);
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter a valid amount." };
  try {
    await counterOffer(offerId, amount, note);
    const other = await otherId(conversationId, user.id);
    if (other) await notify({ userId: other, conversationId, type: "offer", title: "Offer countered", body: `KSh ${amount.toLocaleString("en-KE")}` });
  } catch (error) {
    return { error: (error as Error).message || "Could not counter the offer." };
  }
  revalidatePath(`/inbox/${conversationId}`);
  return { ok: true };
}

export async function withdrawOfferAction(form: FormData): Promise<void> {
  const user = await requireUser();
  const offerId = cleanText(form.get("offerId"), 60);
  const conversationId = cleanText(form.get("conversationId"), 60);
  await withdrawOffer(offerId, user.id);
  revalidatePath(`/inbox/${conversationId}`);
}

// Meetups -------------------------------------------------------------------
export async function proposeMeetupAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const conversationId = cleanText(form.get("conversationId"), 60);
  const spotId = cleanText(form.get("spotId"), 60) || null;
  const customSpot = cleanText(form.get("customSpot"), 120) || null;
  const date = cleanText(form.get("date"), 20);
  const time = cleanText(form.get("time"), 10);
  if (!date || !time || (!spotId && !customSpot)) return { error: "Pick a spot, date and time." };
  const scheduledAt = new Date(`${date}T${time}`);
  if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() < Date.now()) {
    return { error: "Choose a future date and time." };
  }
  try {
    await proposeMeetup({ conversationId, proposedBy: user.id, spotId, customSpot, scheduledAt: scheduledAt.toISOString() });
    const other = await otherId(conversationId, user.id);
    if (other) await notify({ userId: other, conversationId, type: "meetup", title: "Meetup proposed", body: customSpot ?? spotId ?? "Campus" });
  } catch (error) {
    return { error: "Could not propose the meetup." };
  }
  revalidatePath(`/inbox/${conversationId}`);
  return { ok: true };
}

export async function updateMeetupAction(form: FormData): Promise<void> {
  const user = await requireUser();
  const id = cleanText(form.get("meetupId"), 60);
  const conversationId = cleanText(form.get("conversationId"), 60);
  const action = cleanText(form.get("action"), 20);
  if (action === "confirm") await updateMeetup(id, { status: "confirmed" });
  else if (action === "cancel") await updateMeetup(id, { status: "cancelled" });
  const other = await otherId(conversationId, user.id);
  if (other) await notify({ userId: other, conversationId, type: "meetup", title: action === "confirm" ? "Meetup confirmed" : "Meetup cancelled" });
  revalidatePath(`/inbox/${conversationId}`);
}

// Deals and reviews ---------------------------------------------------------
export async function markDealDoneAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dealId = cleanText(form.get("dealId"), 60);
  const conversationId = cleanText(form.get("conversationId"), 60);
  try {
    const deal = await completeDeal(dealId);
    const other = deal.buyerId === user.id ? deal.sellerId : deal.buyerId;
    await notify({ userId: other, conversationId, type: "deal", title: "Deal confirmation", body: deal.completedAt ? "Deal completed" : "Partner confirmed" });
  } catch (error) {
    return { error: (error as Error).message || "Could not confirm the deal." };
  }
  revalidatePath(`/inbox/${conversationId}`);
  revalidatePath("/");
  return { ok: true };
}

export async function markDealDoneFormAction(form: FormData): Promise<void> {
  await markDealDoneAction({}, form);
}

export async function editMessageFormAction(form: FormData): Promise<void> {
  await editMessageAction({}, form);
}

export async function releaseReservationAction(form: FormData): Promise<void> {
  const user = await requireUser();
  const dealId = cleanText(form.get("dealId"), 60);
  const conversationId = cleanText(form.get("conversationId"), 60);
  await releaseReservation(dealId);
  revalidatePath(`/inbox/${conversationId}`);
  revalidatePath("/");
}

export async function makeReviewAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dealId = cleanText(form.get("dealId"), 60);
  const revieweeId = cleanText(form.get("revieweeId"), 60);
  const rating = Number(cleanText(form.get("rating"), 2));
  const comment = cleanText(form.get("comment"), 500);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "Choose a rating from 1 to 5." };
  try {
    await makeReview({ dealId, reviewerId: user.id, revieweeId, rating, comment });
    await notify({ userId: revieweeId, type: "review", title: "You received a review", body: `${rating} stars` });
  } catch (error) {
    return { error: "You have already reviewed this deal." };
  }
  revalidatePath("/profile");
  return { ok: true };
}

// Campus email verification (real OTP, optional Resend delivery) ------------
export async function requestCampusCodeAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const email = cleanText(form.get("email"), 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid campus email." };
  const ip = clientIp(await headers());
  if (await allow(`campus:${ip}`, 5, HOUR)) return { error: "Too many requests. Try again later." };

  const client = await createClient();
  const { data: config } = await client.from("app_config").select("value").eq("key", "campus_email_domains").maybeSingle();
  const domains: string[] = Array.isArray(config?.value) ? config.value : [];
  const domain = email.split("@")[1] ?? "";
  // Match on a full label boundary: "evilac.ke" must not pass as "ac.ke".
  if (domains.length && !domains.some((item) => domain === item || domain.endsWith(`.${item}`))) {
    return { error: "Use a recognised campus email domain." };
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const admin = createAdminClient();
  const { error } = await admin.rpc("create_campus_verification", {
    p_user_id: user.id, p_email: email, p_hash: hashSecret(code),
    p_expires: new Date(Date.now() + 10 * 60_000).toISOString(),
  });
  if (error) return { error: error.message };

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { error: "Campus email delivery is not configured yet." };
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "Msu Store <onboarding@resend.dev>",
      to: [email],
      subject: "Your Msu Store campus verification code",
      text: `Your Msu Store verification code is ${code}. It expires in 10 minutes.`,
    }),
  });
  if (!response.ok) return { error: "Could not send the code. Try again later." };
  return { ok: true, message: "A verification code is on its way." };
}

export async function verifyCampusCodeAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const code = cleanText(form.get("code"), 6).replace(/\D/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "Enter the 6-digit code." };
  const ip = clientIp(await headers());
  if (await allow(`campus-verify:${ip}`, 10, HOUR)) return { error: "Too many attempts. Try again later." };

  // The stored hash never leaves the server; the RPC compares and writes the
  // verified badge atomically (migration 0018).
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("check_campus_verification", {
    p_user_id: user.id, p_hash: hashSecret(code),
  });
  if (error) return { error: error.message };
  const result = String(data);
  if (result === "verified") {
    revalidatePath("/profile");
    return { ok: true };
  }
  const messages: Record<string, string> = {
    invalid: "That code is not right. Try again.",
    expired: "That code expired. Request a new one.",
    too_many: "Too many attempts. Request a new code.",
    not_found: "No code found. Request a new one.",
  };
  return { error: messages[result] || "Could not verify that code." };
}
