"use client";

import { useRef, useState, type FormEvent } from "react";
import { uploadImage } from "@/lib/upload-client";

const GRADIENTS = ["blue", "red", "purple", "green", "dark"];

export function AdvertForm({
  action, label, confirmMessage, advert,
}: {
  action: (form: FormData) => Promise<void>;
  label: string;
  confirmMessage: string;
  advert?: Record<string, any>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  async function save(formElement: HTMLFormElement) {
    setBusy(true);
    setError("");
    setOk("");
    const form = new FormData(formElement);
    const file = form.get("poster");
    if (file instanceof File && file.size > 0) {
      if (file.size > 5 * 1024 * 1024) {
        setError("Posters must be under 5MB.");
        setBusy(false);
        return;
      }
      try {
        form.set("imageUrl", await uploadImage(file, "advert-posters"));
      } catch (err) {
        setError((err as Error).message);
        setBusy(false);
        return;
      }
    }
    form.delete("poster");
    try {
      await action(form);
      setOk("Saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that advert.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    void save(event.currentTarget);
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="label">Title</span>
          <input name="title" className="field" defaultValue={advert?.title ?? ""} placeholder="Tech Upgrade Specials!" required />
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Subtitle (optional)</span>
          <input name="subtitle" className="field" defaultValue={advert?.subtitle ?? ""} placeholder="Verified student deals on laptops and accessories!" />
        </label>
        <label className="block">
          <span className="label">Button label</span>
          <input name="buttonLabel" className="field" defaultValue={advert?.button_label ?? "View Electronics"} />
        </label>
        <label className="block">
          <span className="label">Button link</span>
          <input name="href" className="field" defaultValue={advert?.href ?? "/?category=Electronics"} placeholder="/?category=Electronics" />
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Poster image — upload or paste a URL</span>
          <input
            name="poster"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="field !py-1.5"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (preview) URL.revokeObjectURL(preview);
              setPreview(file ? URL.createObjectURL(file) : null);
            }}
          />
          <input name="imageUrl" className="field mt-2" defaultValue={advert?.image_url ?? ""} placeholder="https://… (optional)" />
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Poster preview" className="mt-2 max-h-40 rounded-lg border border-[var(--app-border)] object-contain" />
          )}
          {advert?.image_url && !preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={String(advert.image_url)} alt="Current poster" className="mt-2 max-h-40 rounded-lg border border-[var(--app-border)] object-contain" />
          )}
        </label>
        <label className="block">
          <span className="label">Background style (used when no image)</span>
          <select name="gradient" className="field" defaultValue={advert?.gradient ?? "blue"}>
            {GRADIENTS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="label">Order (lower first)</span>
          <input name="position" type="number" min="0" max="999" className="field" defaultValue={advert?.position ?? 0} />
        </label>
        <label className="flex items-center gap-2 sm:col-span-2">
          <input name="active" type="checkbox" value="1" defaultChecked={advert ? Boolean(advert.active) : true} className="h-4 w-4 accent-[#c81e1e]" />
          <span className="text-xs font-semibold">Show this advert on the marketplace</span>
        </label>
      </div>
      {confirming ? (
        <div className="rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-2">
          <p className="text-[10px] font-semibold">{confirmMessage}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => setConfirming(false)} className="btn btn-ghost !py-1 !text-[10px]">Cancel</button>
            <button type="button" onClick={() => formRef.current?.requestSubmit()} disabled={busy} className="btn btn-primary !py-1 !text-[10px]">Confirm</button>
          </div>
        </div>
      ) : (
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Working…" : label}</button>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {ok && <p className="form-ok">{ok}</p>}
    </form>
  );
}
