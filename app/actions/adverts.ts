"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { invalidateMemo } from "@/lib/memo";
import { createClient } from "@/lib/supabase/server";
import { cleanText } from "@/lib/validate";

const GRADIENTS = ["blue", "red", "purple", "green", "dark"];

function validate(form: FormData) {
  const title = cleanText(form.get("title"), 120);
  const subtitle = cleanText(form.get("subtitle"), 200);
  const buttonLabel = cleanText(form.get("buttonLabel"), 40) || "View more";
  const href = cleanText(form.get("href"), 300) || "/";
  const imageUrl = cleanText(form.get("imageUrl"), 500);
  const gradient = cleanText(form.get("gradient"), 20);
  const position = Number(cleanText(form.get("position"), 6));
  if (title.length < 3) throw new Error("Enter a title of at least 3 characters.");
  if (!/^\/(?!\/)|^https:\/\//.test(href)) throw new Error("Link must start with / or https://.");
  if (imageUrl && !/^https?:\/\//.test(imageUrl)) throw new Error("Image URL must start with http(s)://.");
  return {
    title,
    subtitle,
    button_label: buttonLabel,
    href,
    image_url: imageUrl || null,
    gradient: GRADIENTS.includes(gradient) ? gradient : "blue",
    active: form.get("active") === "1",
    position: Number.isFinite(position) ? Math.max(Math.min(position, 999), 0) : 0,
  };
}

function refresh() {
  invalidateMemo("adverts");
  revalidatePath("/");
  revalidatePath("/admin/adverts");
}

export async function createAdvertAction(form: FormData): Promise<void> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("adverts").insert(validate(form));
  if (error) throw new Error(error.message);
  refresh();
}

export async function updateAdvertAction(form: FormData): Promise<void> {
  await requireAdmin();
  const id = cleanText(form.get("id"), 60);
  if (!id) throw new Error("Missing advert.");
  const supabase = await createClient();
  const { error } = await supabase.from("adverts").update(validate(form)).eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function deleteAdvertAction(form: FormData): Promise<void> {
  await requireAdmin();
  const id = cleanText(form.get("id"), 60);
  if (!id) throw new Error("Missing advert.");
  const supabase = await createClient();
  const { error } = await supabase.from("adverts").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}
