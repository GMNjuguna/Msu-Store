"use client";

import { useRef, useState, type FormEvent } from "react";
import { SubmitButton } from "@/components/submit-button";

export function AdminActionForm({
  action, label, className = "btn btn-ghost !py-1.5 !text-[11px]", confirmMessage, children,
}: {
  action: (form: FormData) => Promise<void>;
  label: string;
  className?: string;
  confirmMessage?: string;
  children: React.ReactNode;
}) {
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  async function run(form: HTMLFormElement) {
    setError("");
    setOk("");
    setBusy(true);
    try {
      await action(new FormData(form));
      setOk("Saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete that action.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (confirmMessage && !confirming) {
      setConfirming(true);
      return;
    }
    void run(form);
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-2">
      {children}
      {confirming && confirmMessage ? (
        <div className="rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-2">
          <p className="text-[10px] font-semibold">{confirmMessage}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => setConfirming(false)} className="btn btn-ghost !py-1 !text-[10px]">Cancel</button>
            <button type="button" onClick={() => { setConfirming(false); if (formRef.current) void run(formRef.current); }} className={className}>Confirm</button>
          </div>
        </div>
      ) : (
        <SubmitButton className={className} pendingText="Working…" disabled={busy} title={confirmMessage || label}>{label}</SubmitButton>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {ok && <p className="form-ok">{ok}</p>}
    </form>
  );
}
