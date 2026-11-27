import { CATEGORIES, CONDITIONS, MAX_PHOTOS } from "@/lib/constants";
import type { Condition } from "@/lib/types";

export function cleanText(value: FormDataEntryValue | null | undefined, max = 2000): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

export function validUsername(value: string): boolean {
  return /^[a-z][a-z0-9_]{2,19}$/.test(value);
}

export function validPhotoUrl(url: string): boolean {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  if (!base) return false;
  return (
    url.startsWith(`${base}/storage/v1/object/public/product-images/`) ||
    url.startsWith(`${base}/storage/v1/object/public/avatars/`)
  );
}

export interface ProductInput {
  title: string;
  description: string;
  price: number;
  category: string;
  condition: Condition;
  location: string;
  photos: string[];
}

export function parseProduct(form: FormData): { value: ProductInput } | { error: string } {
  const title = cleanText(form.get("title"), 120);
  const description = cleanText(form.get("description"), 3000);
  const location = cleanText(form.get("location"), 120);
  const category = cleanText(form.get("category"), 60);
  const condition = cleanText(form.get("condition"), 10) as Condition;
  const price = Number(cleanText(form.get("price"), 20));

  if (title.length < 4) return { error: "Give your item a title of at least 4 characters." };
  if (description.length < 10) return { error: "Add a short description (at least 10 characters)." };
  if (!Number.isFinite(price) || price <= 0 || price > 100_000_000) return { error: "Enter a price in shillings." };
  if (!(CATEGORIES as readonly string[]).includes(category)) return { error: "Choose a category." };
  if (!(CONDITIONS as readonly string[]).includes(condition)) return { error: "Choose New or Used." };
  if (location.length < 2) return { error: "Add a location or hostel." };

  let photos: string[] = [];
  try {
    const parsed: unknown = JSON.parse(cleanText(form.get("photos"), 4000) || "[]");
    if (Array.isArray(parsed)) photos = parsed.filter((p): p is string => typeof p === "string");
  } catch {
    return { error: "The photos did not upload correctly. Please try again." };
  }
  photos = [...new Set(photos)].filter(validPhotoUrl);
  if (photos.length === 0) return { error: "Add at least one photo of your item." };
  if (photos.length > MAX_PHOTOS) return { error: `You can add up to ${MAX_PHOTOS} photos.` };
  return { value: { title, description, price, category, condition, location, photos } };
}
