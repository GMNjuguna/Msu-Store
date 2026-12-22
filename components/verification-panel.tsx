"use client";

import { useState, type FormEvent } from "react";
import { ShieldCheck } from "@/components/icons";
import { submitIdentityAction } from "@/app/actions/verification";
import { compressDocument } from "@/lib/client/image";
import type { VerificationState } from "@/lib/verification";

const ID_TYPES = [
  { value: "national_id", label: "Kenyan National ID" },
  { value: "student_id", label: "Student ID" },
  { value: "passport", label: "Passport" },
  { value: "driving_licence", label: "Driving licence" },
];

export function VerificationPanel({ state }: { state: VerificationState }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);

  async function submitDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true); setNotice(""); setError("");
    try {
      const data = new FormData(form);
      const file = data.get("document");
      if (file instanceof File && file.size > 0) {
        if (file.size > 5 * 1024 * 1024) {
          setError("Document photos must be under 5MB.");
          return;
        }
        data.set("document", await compressDocument(file));
      }
      const result = await submitIdentityAction(data);
      if (result.ok) { setNotice(result.message || "Details submitted."); form.reset(); }
      else setError(result.error || "Could not submit your details.");
    } finally {
      setBusy(false);
    }
  }

  const status = state.kycStatus;

  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="h-4 w-4 text-accent" /> Verify your identity</h2>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">
        Add your details so other students know you are real. Your documents stay private and are
        never shown to other users. You'll receive a notification here and by email once your
        verification is complete.
      </p>

      <div className="mt-3 rounded-lg border border-[var(--warn-border)] bg-[var(--warn-bg)] p-2.5 text-[11px] text-[var(--warn-text)]">
        <strong>Stay safe:</strong> never send money before meeting someone in a public campus spot
        and checking the item. Msu Store will never ask for your PIN or passwords.
      </div>

      <div className="mt-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold">Your verification status</p>
          <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
            status === "verified" ? "bg-green-400/15 text-green-400"
              : status === "rejected" ? "bg-red-400/15 text-red-400"
                : "bg-[var(--app-surface)] text-muted"
          }`}>{status === "verified" ? "Accepted" : status === "rejected" ? "Not accepted" : status === "pending" ? "Pending" : "Not submitted"}</span>
        </div>
        <div className="mt-2 flex items-center gap-1 text-[9px] font-semibold">
          <span className={status !== "unverified" ? "text-accent" : "text-muted"}>1. Submitted</span>
          <span className="text-muted">→</span>
          <span className={status === "pending" ? "text-accent" : status === "verified" || status === "rejected" ? "text-muted" : "text-muted"}>2. Checking</span>
          <span className="text-muted">→</span>
          <span className={status === "verified" ? "text-green-400" : status === "rejected" ? "text-red-400" : "text-muted"}>3. Decision</span>
        </div>
        {state.document && (
          <p className="mt-1 text-[10px] text-muted">
            {state.document.idType.replace("_", " ")} ending in {state.document.idLast4}
            {state.document.note ? ` · ${state.document.note}` : ""}
          </p>
        )}
      </div>

      {status !== "verified" && (
        <form onSubmit={submitDocument} className="mt-3 space-y-2">
          <input name="legalName" className="field" placeholder="Full name as on your ID" required />
          <input name="phone" className="field" placeholder="Phone number (e.g. 0712345678)" inputMode="tel" />
          <div className="grid gap-2 sm:grid-cols-2">
            <input name="studentId" className="field" placeholder="Student ID (optional)" />
            <input name="kenyaId" className="field" placeholder="Kenyan ID number (optional)" />
          </div>
          <select name="idType" className="field" defaultValue="national_id" required>
            {ID_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
          <label className="block">
            <span className="label">Photo of your document (camera or gallery, max 5MB)</span>
            <input
              name="document"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="field !py-1.5"
              required
            />
          </label>
          <label className="flex items-start gap-2 text-[10px] leading-snug text-muted">
            <input
              type="checkbox"
              name="consent"
              value="1"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
              required
            />
            <span>
              I agree that Msu Store may process these details only to verify my identity, keep them
              private, and delete them if I delete my account, as described in the Privacy Policy
              and the Kenyan Data Protection Act, 2019.
            </span>
          </label>
          <button type="submit" disabled={busy || !consent} className="btn btn-primary !py-1.5">
            {busy ? "Uploading…" : "Submit for review"}
          </button>
        </form>
      )}

      {notice && <p className="form-ok mt-3">{notice}</p>}
      {error && <p className="form-error mt-3" role="alert">{error}</p>}
    </section>
  );
}
