"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z" />
      <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 .9-3.4.9-2.6 0-4.8-1.7-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.4 13.8a6 6 0 0 1 0-3.8V7.4H3.1a10 10 0 0 0 0 9.2l3.3-2.8Z" />
      <path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.4l3.3 2.6C7.2 7.6 9.4 6 12 6Z" />
    </svg>
  );
}

export function GoogleSignInButton({ label = "Continue with Google" }: { label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn() {
    setBusy(true);
    setError("");
    try {
      // Avoid sending users to a raw Supabase JSON error when Google is not enabled.
      const settingsResponse = await fetch(`${supabaseUrl()}/auth/v1/settings`, {
        headers: { apikey: supabaseAnonKey() },
      });
      const settings = (await settingsResponse.json()) as { external?: { google?: boolean } };
      if (!settings.external?.google) {
        setError("Google sign-in is not enabled yet. Ask the administrator to enable Google in Supabase → Authentication → Providers.");
        setBusy(false);
        return;
      }
      const supabase = createClient();
      const next = new URLSearchParams(window.location.search).get("next") || "/";
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch (err) {
      setError((err as Error).message || "Could not start Google sign-in.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={() => void signIn()} disabled={busy} className="btn btn-ghost btn-block !py-2">
        <GoogleMark /> {busy ? "Opening Google…" : label}
      </button>
      <p className="text-center text-[9px] leading-snug text-muted">
        By continuing you agree to the <Link href="/terms" target="_blank" className="text-accent underline">Terms</Link> and{" "}
        <Link href="/privacy" target="_blank" className="text-accent underline">Privacy Policy</Link>.
      </p>
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
