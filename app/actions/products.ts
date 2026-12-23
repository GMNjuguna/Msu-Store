"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import {
  blockUser,
  createConversation,
  createProduct,
  createReport,
  deleteProduct,
  getProduct,
  isBlocked,
  notify,
  updateProduct,
} from "@/lib/data";
import { invalidateMemo } from "@/lib/memo";
import { clientIp, rateLimit } from "@/lib/security";
import type { ActionState, ProductStatus } from "@/lib/types";
import { cleanText, parseProduct } from "@/lib/validate";

const HOUR = 3_600_000;
const MINUTE = 60_000;

async function allow(key: string, limit: number, windowMs: number): Promise<string | null> {
  const result = rateLimit(key, limit, windowMs);
  return result.allowed ? null : "You're doing that a bit too fast. Try again shortly.";
}

export async function createProductAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("/?post=1");
  const ip = clientIp(await headers());
  const blocked = await allow(`post:${ip}`, 10, HOUR);
  if (blocked) return { error: blocked };
  // Phone verification is requested but not enforced yet — users can post now.
  const parsed = parseProduct(form);
  if ("error" in parsed) return { error: parsed.error };

  try {
    const product = await createProduct(user.id, parsed.value);
    const expiry = product.expiresAt
      ? new Date(product.expiresAt).toLocaleDateString("en-GB")
      : "31 days from posting";
    await notify({
      userId: user.id,
      type: "listing",
      title: "Your item is live",
      body: `“${product.title}” will stay visible until ${expiry}. You can track the days left in My listings.`,
    });
    invalidateMemo("feed:");
    revalidatePath("/");
    revalidatePath("/my-listings");
    return { ok: true, productId: product.id };
  } catch (error) {
    console.error("[msu-store] create product failed", (error as Error).message);
    return { error: "Could not post your item. Please try again." };
  }
}

export async function updateProductAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("/my-listings");
  const productId = cleanText(form.get("productId"), 60);
  const parsed = parseProduct(form);
  if ("error" in parsed) return { error: parsed.error };
  try {
    const updated = await updateProduct(productId, user.id, parsed.value);
    if (!updated) return { error: "We could not find that item in your listings." };
  } catch (error) {
    console.error("[msu-store] update product failed", (error as Error).message);
    return { error: "Could not save the changes." };
  }
  revalidatePath(`/products/${productId}`);
  revalidatePath("/my-listings");
  invalidateMemo("feed:");
  revalidatePath("/");
  return { ok: true, productId };
}

export async function changeStatusAction(form: FormData): Promise<void> {
  const user = await requireUser("/my-listings");
  const productId = cleanText(form.get("productId"), 60);
  const status: ProductStatus = cleanText(form.get("status"), 20) === "sold" ? "sold" : "available";
  await updateProduct(productId, user.id, { status });
  revalidatePath("/my-listings");
  revalidatePath(`/products/${productId}`);
  invalidateMemo("feed:");
  revalidatePath("/");
}

export async function deleteProductAction(form: FormData): Promise<void> {
  const user = await requireUser("/my-listings");
  await deleteProduct(cleanText(form.get("productId"), 60), user.id);
  revalidatePath("/my-listings");
  invalidateMemo("feed:");
  revalidatePath("/");
}

export async function reportAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const targetType = cleanText(form.get("targetType"), 20);
  const targetId = cleanText(form.get("targetId"), 60);
  const reason = cleanText(form.get("reason"), 120);
  const conversationId = cleanText(form.get("conversationId"), 60);
  const details = `${cleanText(form.get("details"), 1000)}${conversationId ? ` (conversation ${conversationId})` : ""}`.slice(0, 1200);
  if (targetType !== "product" && targetType !== "user") return { error: "Invalid report." };
  if (!targetId || !reason) return { error: "Choose a reason for the report." };
  const ip = clientIp(await headers());
  if (await allow(`report:${ip}`, 10, HOUR)) return { error: "You've sent several reports already. Try again later." };
  try {
    await createReport({ reporterId: user.id, targetType, targetId, reason, details });
  } catch (error) {
    console.error("[msu-store] report failed", (error as Error).message);
    return { error: "Could not send your report." };
  }
  return { ok: true };
}

export async function reportFormAction(form: FormData): Promise<void> {
  await reportAction({}, form);
}

export async function blockUserAction(form: FormData): Promise<void> {
  const user = await requireUser();
  const blockedId = cleanText(form.get("blockedId"), 60);
  if (!blockedId || blockedId === user.id) return;
  await blockUser(user.id, blockedId);
  invalidateMemo("feed:");
  revalidatePath("/");
  revalidatePath("/my-listings");
}

export async function startChatAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const next = cleanText(form.get("next"), 200);
  const user = await requireUser(next.startsWith("/") && !next.startsWith("//") ? next : undefined);
  const productId = cleanText(form.get("productId"), 60);
  if (!productId) return { error: "This item is no longer available." };
  const ip = clientIp(await headers());
  if (await allow(`chat:${ip}`, 30, MINUTE)) return { error: "You're messaging too fast. Slow down a little." };

  try {
    const product = await getProduct(productId);
    if (!product) return { error: "This item is no longer available." };
    if (product.sellerId === user.id) return { error: "You cannot chat with yourself." };
    if (await isBlocked(user.id, product.sellerId)) return { error: "You have blocked this seller." };
    if (await isBlocked(product.sellerId, user.id)) return { error: "You cannot message this seller." };
    const conversation = await createConversation(productId, user.id, product.sellerId);
    return { ok: true, conversationId: conversation.id };
  } catch (error) {
    console.error("[msu-store] start chat failed", (error as Error).message);
    return { error: "Could not open the chat. Please try again." };
  }
}
