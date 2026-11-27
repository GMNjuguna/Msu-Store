"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/submit-button";

export function MfaSetup() {
  const [status, setStatus] = useState<"idle" | "enrolled" | "done">("idle");
  const [uri, setUri] = useState("");
  const [qr, setQr] = useState("");
  const [factorId, setFactorId] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!uri) return;
    void QRCode.toDataURL(uri, {
      width: 220,
      margin: 2,
      color: { dark: "#141414", light: "#ffffff" },
    }).then(setQr).catch(() => setQr(""));
  }, [uri]);

  async function start() {
    setError("");
    const supabase = createClient();
    const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: "totp" });
    if (enrollError) { setError(enrollError.message); return; }
    setUri(data.totp.uri);
    setFactorId(data.id);
    setStatus("enrolled");
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const supabase = createClient();
    const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
    if (challengeError) { setError(challengeError.message); return; }
    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId, challengeId: challenge.id, code,
    });
    if (verifyError) { setError(verifyError.message); return; }
    setStatus("done");
  }

  return (
    <div className="card mt-4 border-accent/40 p-5">
      <h2 className="text-lg font-semibold">Two-factor authentication</h2>
      <p className="mt-1 text-[11px] text-muted">Admins must enable TOTP before opening the admin area.</p>
      {error && <p className="form-error mt-2" role="alert">{error}</p>}
      {status === "idle" && (
        <button type="button" onClick={start} className="btn btn-primary mt-3">Enable 2FA</button>
      )}
      {status === "enrolled" && (
        <form onSubmit={verify} className="mt-3 space-y-2">
          <p className="text-[11px]">Scan this QR code with Google Authenticator (or another authenticator app):</p>
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt="Authenticator QR code" className="mx-auto h-52 w-52 rounded-lg bg-white p-2" />
          ) : (
            <code className="block break-all rounded-lg bg-[var(--app-surface-2)] p-2 text-[10px]">{uri}</code>
          )}
          <details className="text-[10px] text-muted">
            <summary className="cursor-pointer">Can&apos;t scan? Enter this key manually</summary>
            <code className="mt-1 block break-all rounded-lg bg-[var(--app-surface-2)] p-2">{uri}</code>
          </details>
          <input value={code} onChange={(event) => setCode(event.target.value)} className="field" placeholder="6-digit code from the app" inputMode="numeric" maxLength={6} required />
          <SubmitButton pendingText="Checking…">Verify and enable</SubmitButton>
        </form>
      )}
      {status === "done" && <p className="form-ok mt-3">Two-factor authentication is enabled.</p>}
    </div>
  );
}
