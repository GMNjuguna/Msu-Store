import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/security";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const BUCKETS = new Set(["product-images", "avatars", "advert-posters", "support-attachments"]);

export async function POST(request: Request) {
  const user = await getCurrentUser();

  const ip = clientIp(request.headers);
  if (!rateLimit(`upload:${ip}`, 30, 3_600_000).allowed) {
    return NextResponse.json({ error: "Too many uploads. Try again later." }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected a photo upload." }, { status: 400 });
  }
  const file = form.get("file");
  const bucket = String(form.get("bucket") || "product-images");
  if (!(file instanceof File)) return NextResponse.json({ error: "No photo received." }, { status: 400 });
  if (!BUCKETS.has(bucket)) return NextResponse.json({ error: "Invalid upload destination." }, { status: 400 });
  if (bucket !== "support-attachments" && !user) {
    return NextResponse.json({ error: "Log in to upload photos." }, { status: 401 });
  }
  if (bucket === "advert-posters" && user?.role !== "admin" && user?.role !== "super_admin") {
    return NextResponse.json({ error: "Only admins can upload posters." }, { status: 403 });
  }
  const ext = TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "Use a JPG, PNG or WebP photo." }, { status: 415 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Photos must be under 5MB." }, { status: 413 });

  const folder = bucket === "advert-posters" ? "adverts" : bucket === "support-attachments" ? "support" : user!.id;
  const path = `${folder}/${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  const supabase = await createClient();
  const { error } = await supabase.storage.from(bucket).upload(path, Buffer.from(await file.arrayBuffer()), {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });
  if (error) {
    console.error("[msu-store] storage upload failed", error.message);
    return NextResponse.json({ error: "Photo upload failed. Please try again." }, { status: 500 });
  }
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl });
}
