"use client";

import { useState, type FormEvent } from "react";

export function LegalExportForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = event.currentTarget;
    try {
      const res = await fetch("/api/admin/legal/export", {
        method: "POST",
        body: new FormData(form),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Export refused.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `msu-legal-export-${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      form.reset();
    } catch {
      setError("Could not complete the export.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card mt-4 space-y-3 p-5">
      <label className="block">
        <span className="label">Conversation ID (exact UUID)</span>
        <input name="conversationId" required className="field" placeholder="e.g. 00000000-0000-0000-0000-000000000000" />
      </label>
      <label className="block">
        <span className="label">Case / reference number</span>
        <input name="caseRef" required className="field" placeholder="Police case or formal request reference" />
      </label>
      <label className="block">
        <span className="label">Reason for disclosure</span>
        <textarea name="reason" required className="field min-h-[80px]" placeholder="Describe the lawful basis for this request" />
      </label>
      <label className="block">
        <span className="label">Re-enter your account password</span>
        <input name="password" type="password" required autoComplete="current-password" className="field" />
      </label>
      <p className="text-[11px] leading-relaxed text-muted">
        Private chats are not normally accessible to admins. Every lawful export is permanently recorded
        in the audit log with your account, the case reference and the reason.
      </p>
      <button type="submit" disabled={busy} className="btn btn-primary">
        {busy ? "Verifying…" : "Export conversation CSV"}
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
