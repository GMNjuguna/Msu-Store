"use client";

/** Uploads one image through the server route and returns its public URL. */
export async function uploadImage(file: File, bucket: "advert-posters" | "support-attachments"): Promise<string> {
  const form = new FormData();
  form.set("file", file);
  form.set("bucket", bucket);
  const response = await fetch("/api/upload", { method: "POST", body: form });
  const data = (await response.json()) as { url?: string; error?: string };
  if (!response.ok || !data.url) throw new Error(data.error || "Upload failed.");
  return data.url;
}
