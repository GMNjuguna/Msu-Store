"use client";

import { useRef, useState } from "react";
import { Camera, Trash } from "@/components/icons";
import { uploadPhoto } from "@/lib/client/image";

export function PhotoUploader({
  name = "photos", initial = [], max = 5, single = false, label = "Photos", hint, bucket,
}: {
  name?: string;
  initial?: string[];
  max?: number;
  single?: boolean;
  label?: string;
  hint?: string;
  bucket?: string;
}) {
  const [photos, setPhotos] = useState<string[]>(initial);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    const room = max - photos.length;
    if (room <= 0) return;
    setBusy(true);
    setError("");
    try {
      const urls: string[] = [];
      for (const file of Array.from(files).slice(0, room)) {
        urls.push(await uploadPhoto(file, bucket ?? (single ? "avatars" : "product-images")));
      }
      setPhotos((current) => [...current, ...urls].slice(0, max));
      setRemoved(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload that photo.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const hiddenValue = single ? (removed ? "__REMOVE__" : photos[0] ?? "") : JSON.stringify(photos);

  return (
    <div>
      <input type="hidden" name={name} value={hiddenValue} />
      <span className="label">{label}</span>
      {hint && <p className="mb-3 text-[11px] text-muted">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {photos.map((url, index) => (
          <div key={`${url}-${index}`} className="relative h-20 w-20 overflow-hidden rounded-xl border border-[var(--app-border)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() => { setPhotos((current) => current.filter((_, i) => i !== index)); if (single) setRemoved(true); }}
              className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white"
            >
              <Trash className="h-3 w-3" />
            </button>
          </div>
        ))}
        {photos.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--app-border)] text-muted hover:border-accent hover:text-accent disabled:opacity-60"
          >
            <Camera className="h-5 w-5" />
            <span className="text-[10px]">{busy ? "Uploading…" : "Add photo"}</span>
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple={!single} className="hidden" onChange={(e) => void handleFiles(e.target.files)} />
      {error && <p className="mt-2 text-[11px] text-red-400">{error}</p>}
    </div>
  );
}
