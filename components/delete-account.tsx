"use client";

import { useState } from "react";
import { Trash } from "@/components/icons";
import { deleteAccountAction } from "@/app/actions/auth";

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (value !== "DELETE") { setError("Type DELETE exactly to confirm."); return; }
    setBusy(true); setError("");
    try { await deleteAccountAction(); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <section className="card p-5">
      <h2 className="text-sm font-bold">Delete my account</h2>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">
        Permanently removes your profile, listings, messages, verification documents and personal
        details from Msu Store. This cannot be undone.
      </p>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-ghost mt-3 !py-1.5 !text-[11px] !text-red-400">
        <Trash className="h-3.5 w-3.5" /> Delete my account
      </button>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4" onClick={() => setOpen(false)}>
          <div className="card w-full max-w-sm p-5" onClick={(event) => event.stopPropagation()}>
            <h3 className="text-sm font-bold">Are you absolutely sure?</h3>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              All your data will be deleted. Type <strong className="text-[var(--app-text)]">DELETE</strong> to confirm.
            </p>
            <input className="field mt-3" value={value} onChange={(event) => setValue(event.target.value)} placeholder="Type DELETE" />
            {error && <p className="form-error mt-2">{error}</p>}
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost flex-1">Cancel</button>
              <button type="button" onClick={() => void remove()} disabled={busy} className="btn btn-primary flex-1">{busy ? "Deleting…" : "Delete forever"}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
