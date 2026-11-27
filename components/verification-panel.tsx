"use client";

import { useState, type FormEvent } from "react";
import { ShieldCheck } from "@/components/icons";
import { requestPhoneOtpAction, submitIdentityAction, verifyPhoneOtpAction } from "@/app/actions/verification";
import type { VerificationState } from "@/lib/verification";

const ID_TYPES = [
  { value: "national_id", label: "National ID" },
  { value: "passport", label: "Passport" },
  { value: "student_id", label: "Student ID" },
  { value: "driving_licence", label: "Driving licence" },
];

export function VerificationPanel({ state }: { state: VerificationState }) {
  const [phone, setPhone] = useState(state.phone || "");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [channel, setChannel] = useState<"sms" | "dev">("sms");
  const [devCode, setDevCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [docBusy, setDocBusy] = useState(false);
  const [docNotice, setDocNotice] = useState("");

  const phoneVerified = Boolean(state.phoneVerifiedAt);

  async function sendCode() {
    setBusy(true); setError(""); setNotice(""); setDevCode("");
    try {
      const result = await requestPhoneOtpAction(phone);
      if (result.ok) {
        setSentTo(phone);
        if (result.channel) setChannel(result.channel);
        setNotice(result.message || "Code sent.");
        if (result.devCode) setDevCode(result.devCode);
      } else setError(result.error || "Could not send the code.");
    } finally { setBusy(false); }
  }

  async function verifyCode() {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await verifyPhoneOtpAction(phone, code);
      if (result.ok) { setNotice(result.message || "Phone verified."); setSentTo(""); setCode(""); }
      else setError(result.error || "Could not verify that code.");
    } finally { setBusy(false); }
  }

  async function submitDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setDocBusy(true); setDocNotice(""); setError("");
    try {
      const result = await submitIdentityAction(new FormData(form));
      if (result.ok) { setDocNotice(result.message || "Document submitted."); form.reset(); }
      else setError(result.error || "Could not submit your document.");
    } finally { setDocBusy(false); }
  }

  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="h-4 w-4 text-accent" /> Account verification</h2>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">
        Verify your phone and identity so other students know you are real. Your ID document is
        private — only authorised moderators can review it, and it is never shown to other users.
      </p>

      <div className="mt-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold">Phone number</p>
          <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${phoneVerified ? "bg-green-400/15 text-green-400" : "bg-[var(--app-surface)] text-muted"}`}>
            {phoneVerified ? "Verified" : "Not verified"}
          </span>
        </div>
        {phoneVerified ? (
          <p className="mt-2 text-[11px] text-muted">{state.phone}</p>
        ) : (
          <div className="mt-2 space-y-2">
            <input
              className="field"
              placeholder="+254712345678"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              inputMode="tel"
            />
            <button type="button" onClick={() => void sendCode()} disabled={busy || phone.length < 9} className="btn btn-primary !py-1.5">
              {busy && !sentTo ? "Sending…" : "Send OTP via SMS"}
            </button>
            {notice && (
              <div className="rounded-lg border border-[var(--ok-border)] bg-[var(--ok-bg)] p-2 text-center">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Check {channel === "sms" ? "your SMS" : "the development log"}
                </p>
                <p className="mt-0.5 text-sm font-bold text-[var(--ok-text)]">{notice}</p>
                {devCode && <p className="mt-1 text-[11px] text-muted">Development code: <span className="font-mono text-base font-bold">{devCode}</span></p>}
              </div>
            )}
            {sentTo && (
              <div className="flex gap-2">
                <input className="field text-center text-lg font-bold tracking-widest" placeholder="000000" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6} inputMode="numeric" />
                <button type="button" onClick={() => void verifyCode()} disabled={busy || code.length !== 6} className="btn btn-ghost !py-1.5">Verify</button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold">Identity document</p>
          <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${state.kycStatus === "verified" ? "bg-green-400/15 text-green-400" : state.kycStatus === "rejected" ? "bg-red-400/15 text-red-400" : "bg-[var(--app-surface)] text-muted"}`}>
            {state.kycStatus}
          </span>
        </div>
        {state.document && (
          <p className="mt-1 text-[10px] text-muted">
            {ID_TYPES.find((item) => item.value === state.document?.idType)?.label || state.document.idType}
            {" "}ending in {state.document.idLast4} · {state.document.status}
            {state.document.note ? ` · ${state.document.note}` : ""}
          </p>
        )}
        {state.kycStatus !== "verified" && (
          <form onSubmit={submitDocument} className="mt-2 space-y-2">
            <input name="legalName" className="field" placeholder="Full name as on document" required />
            <div className="grid grid-cols-2 gap-2">
              <select name="idType" className="field" required defaultValue="">
                <option value="" disabled>ID type</option>
                {ID_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
              <input name="idNumber" className="field" placeholder="Document number" required />
            </div>
            <input name="document" type="file" accept="image/jpeg,image/png,image/webp" className="field !py-1.5" required />
            <button type="submit" disabled={docBusy} className="btn btn-ghost !py-1.5">{docBusy ? "Uploading…" : "Submit for review"}</button>
          </form>
        )}
        {docNotice && <p className="form-ok mt-2">{docNotice}</p>}
      </div>

      {error && <p className="form-error mt-3" role="alert">{error}</p>}
    </section>
  );
}
