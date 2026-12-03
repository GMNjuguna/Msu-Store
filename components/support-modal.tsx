"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createSupportTicketAction } from "@/app/actions/support";
import { HelpCircle, X } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { SUPPORT_EMAIL } from "@/lib/constants";
import { compressDocument } from "@/lib/client/image";
import { uploadImage } from "@/lib/upload-client";
import type { ActionState } from "@/lib/types";

export function SupportModal({ viewer }: { viewer?: { name: string; email?: string } }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<ActionState>({});
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    function onOpen() { setOpen(true); }
    function onKey(event: KeyboardEvent) { if (event.key === "Escape") setOpen(false); }
    window.addEventListener("open-support-modal", onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("open-support-modal", onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const file = form.get("image");
    if (file instanceof File && file.size > 0) {
      if (file.size > 5 * 1024 * 1024) {
        setResult({ error: "Images must be under 5MB." });
        setBusy(false);
        return;
      }
      try {
        const url = await uploadImage(await compressDocument(file), "support-attachments");
        form.set("attachment", url);
      } catch (error) {
        setResult({ error: (error as Error).message });
        setBusy(false);
        return;
      }
    }
    form.delete("image");
    try {
      setResult(await createSupportTicketAction(result, form));
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setOpen(false)}>
      <div className="card max-h-[90vh] w-full max-w-md overflow-y-auto p-5" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Contact support</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="icon-btn"><X /></button>
        </div>
        {result.ok ? (
          <div>
            <p className="form-ok">{result.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => { setResult({}); setPreview(null); }} className="btn btn-primary flex-1">Send another message</button>
              <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost flex-1">Close</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-2.5">
            {result.error && <p className="form-error" role="alert">{result.error}<br /><a href={`mailto:${SUPPORT_EMAIL}`} className="underline">Contact support</a></p>}
            <input name="name" className="field" placeholder="Your name" defaultValue={viewer?.name} required />
            <input name="email" type="email" className="field" placeholder="you@example.com" defaultValue={viewer?.email} required />
            <select name="topic" className="field" required defaultValue="">
              <option value="" disabled>What is this about?</option>
              <option value="account">Account or sign-up problem</option>
              <option value="listing">Listing problem</option>
              <option value="safety">Safety concern</option>
              <option value="bug">Bug or feedback</option>
              <option value="other">Other</option>
            </select>
            <textarea name="message" className="field" placeholder="Tell us what happened" required minLength={5} />
            <label className="block">
              <span className="label">Attach a screenshot (optional, JPG/PNG/WebP, max 5MB)</span>
              <input
                name="image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="field !py-1.5"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (preview) URL.revokeObjectURL(preview);
                  setPreview(file ? URL.createObjectURL(file) : null);
                }}
              />
            </label>
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Attachment preview" className="h-24 w-full rounded-lg border border-[var(--app-border)] object-contain" />
            )}
            <SubmitButton pendingText="Sending…" disabled={busy}>Send message</SubmitButton>
            <p className="text-center text-[10px] text-muted">General email: <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
          </form>
        )}
      </div>
    </div>
  );
}

export function SupportButton() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event("open-support-modal"))} className="icon-btn" aria-label="Support" title="Support">
      <HelpCircle />
    </button>
  );
}
