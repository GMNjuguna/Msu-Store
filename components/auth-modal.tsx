"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  checkUsernameAction,
  requestPasswordResetAction,
  resendOtpAction,
  resetPasswordAction,
  signInAction,
  signUpAction,
  verifyResetAction,
  verifySignUpAction,
} from "@/app/actions/auth";
import { startChatAction } from "@/app/actions/products";
import type { AuthIntent } from "@/components/auth-provider";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { Check, ChevronLeft, X } from "@/components/icons";
import { OtpInput } from "@/components/otp-input";
import { PasswordField } from "@/components/password-field";
import { SubmitButton } from "@/components/submit-button";
import { checkPassword } from "@/lib/password-rules";
import { SUPPORT_EMAIL } from "@/lib/constants";
import type { ActionState, AuthStep, OtpPurpose } from "@/lib/types";
import { validEmail, validUsername } from "@/lib/validate";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

const COPY: Record<AuthStep, { title: string; subtitle: string }> = {
  login: { title: "Welcome back to Msu Store", subtitle: "Log in to post items and chat with sellers." },
  signup: { title: "Join Msu Store", subtitle: "Create a free account to sell and chat." },
  verify: { title: "Enter verification code", subtitle: "Check your email for your Msu Store code." },
  forgot: { title: "Forgot password?", subtitle: "If an account exists, we've sent a code." },
  resetPassword: { title: "Set new password", subtitle: "Choose a strong password you have not used here before." },
  success: { title: "Password changed", subtitle: "You can log in with your new password." },
};

export function AuthModal({
  initialView, intent, initialEmail, initialPurpose, initialNotice, trigger, onClose,
}: {
  initialView: AuthStep;
  intent: AuthIntent;
  initialEmail?: string;
  initialPurpose?: OtpPurpose;
  initialNotice?: string;
  trigger?: HTMLElement;
  onClose: () => void;
}) {
  const router = useRouter();
  const [step, setStep] = useState<AuthStep>(initialView);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(initialNotice || "");
  const [countdown, setCountdown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const [email, setEmail] = useState(initialEmail || "");
  const [purpose, setPurpose] = useState<OtpPurpose>(initialPurpose || "signup");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [context, setContext] = useState<{ username: string; name: string; email: string } | null>(null);
  const [signupDirty, setSignupDirty] = useState(false);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const [confirmBlurred, setConfirmBlurred] = useState(false);
  const [confirmNewBlurred, setConfirmNewBlurred] = useState(false);
  const [signupEmail, setSignupEmail] = useState(initialEmail || "");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [signupLocation, setSignupLocation] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [forgotEmail, setForgotEmail] = useState(initialEmail || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNew, setConfirmNew] = useState("");

  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  // Lock background scroll and restore focus to whatever opened the dialog.
  useEffect(() => {
    triggerRef.current = trigger ?? (document.activeElement as HTMLElement | null);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
      triggerRef.current?.focus?.();
    };
  }, []);

  // Focus the first usable field whenever the view changes.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const panel = panelRef.current;
      const firstInput = panel?.querySelector<HTMLElement>("input:not([type=hidden])");
      (firstInput ?? panel?.querySelector<HTMLElement>("button:not([disabled])"))?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [step]);

  // Escape closes; Tab is trapped inside the dialog.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        requestClose();
        return;
      }
      if (event.key !== "Tab") return;
      const nodes = panelRef.current?.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled]), a[href], select, textarea",
      );
      if (!nodes?.length) return;
      const items = Array.from(nodes);
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [step, signupDirty]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => setCountdown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (step !== "success") return;
    const timer = window.setTimeout(() => setStep("login"), 1800);
    return () => window.clearTimeout(timer);
  }, [step]);

  const signupRules = useMemo(
    () => checkPassword(signupPassword, { username, name, email: signupEmail }),
    [signupPassword, username, name, signupEmail],
  );
  const resetRules = useMemo(
    () => checkPassword(newPassword, context ?? {}),
    [newPassword, context],
  );

  useEffect(() => {
    if (!username) { setUsernameStatus("idle"); return; }
    if (!validUsername(username)) { setUsernameStatus("invalid"); return; }
    setUsernameStatus("checking");
    let active = true;
    const timer = window.setTimeout(() => {
      void checkUsernameAction(username)
        .then((available) => {
          if (active) setUsernameStatus(available ? "available" : "taken");
        })
        .catch(() => {
          // If the live check fails, allow submit — the server re-checks uniqueness.
          if (active) setUsernameStatus("idle");
        });
    }, 400);
    return () => { active = false; window.clearTimeout(timer); };
  }, [username]);

  function finishClose() {
    setClosing(true);
    window.setTimeout(onClose, 150);
  }

  function requestClose() {
    // Closing is always instant — no browser confirm dialog to get stuck on.
    finishClose();
  }

  function back() {
    setError("");
    setMessage("");
    if (step === "verify") setStep(purpose === "reset" ? "forgot" : "signup");
    else if (step === "forgot" || step === "resetPassword" || step === "success") setStep("login");
  }

  async function continueIntent(kind: "login" | "verified") {
    if (intent.type === "chat" && intent.productId) {
      const form = new FormData();
      form.append("productId", intent.productId);
      form.append("next", `/products/${intent.productId}`);
      try {
        const result = await startChatAction({}, form);
        if (result.conversationId) router.push(`/inbox/${result.conversationId}`);
        else if (result.error) setError(result.error);
      } catch {
        setError("Could not open the chat. Please try again.");
      }
    } else if (intent.type === "post") {
      router.push("/?post=1");
    } else if (intent.type === "inbox") {
      router.push("/inbox");
    } else if (kind === "verified") {
      router.replace("/?welcome=1");
    }
  }

  function handleResult(result: ActionState) {
    setBusy(false);
    if (result.error) {
      setError(result.error);
      setCountdown(result.retryAfter ?? 0);
      return;
    }
    setCountdown(0);
    if (result.message) setMessage(result.message);
    if (result.kind === "verify") {
      setStep("verify");
      setEmail(result.email || email);
      setPurpose(result.purpose || "signup");
      setCode("");
      setCooldown(60);
    } else if (result.kind === "resetPassword") {
      setContext(result.context ?? null);
      setStep("resetPassword");
      setNewPassword("");
      setConfirmNew("");
    } else if (result.kind === "resetDone") {
      setStep("success");
    } else if (result.kind === "login" || result.kind === "verified") {
      finishClose();
      router.refresh();
      void continueIntent(result.kind);
    } else if (result.ok) {
      setCooldown(60);
    }
  }

  async function run(action: Action, form: FormData) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      handleResult(await action({}, form));
    } catch {
      setBusy(false);
      setError("Something went wrong. Please try again.");
    }
  }

  function switchTo(next: AuthStep) {
    setError("");
    setMessage("");
    setStep(next);
  }

  const canSignUp = name.trim().length >= 2 && validUsername(username) && usernameStatus === "available"
    && validEmail(signupEmail) && signupRules.valid
    && confirmPassword === signupPassword && signupPassword.length > 0 && acceptedTerms;
  const canReset = resetRules.valid && confirmNew === newPassword && newPassword.length > 0;

  return (
    <div className={`auth-overlay fixed inset-0 z-[70] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4 ${closing ? "auth-overlay-out" : ""}`} onClick={requestClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={COPY[step].title}
        onClick={(event) => event.stopPropagation()}
        className={`auth-panel card flex max-h-[92vh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-2xl shadow-2xl sm:max-h-[88vh] sm:rounded-2xl ${closing ? "auth-panel-out" : ""}`}
      >
        <div className="flex items-start gap-2 border-b border-[var(--app-border)] p-3.5">
          {step !== "login" && step !== "signup" && (
            <button type="button" onClick={back} aria-label="Back" className="icon-btn shrink-0"><ChevronLeft /></button>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold">{COPY[step].title}</h2>
            <p className="mt-0.5 text-[11px] text-muted">
              {step === "verify" ? `We sent a 6-digit code to ${email}. It expires in 10 minutes.` : COPY[step].subtitle}
            </p>
          </div>
          <button type="button" onClick={requestClose} aria-label="Close" className="icon-btn shrink-0"><X /></button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          {error && (
            <div className="form-error mb-3" role="alert">
              <p>{error}</p>
              {countdown > 0 && <p className="mt-1 text-[10px]">Try again in {Math.ceil(countdown / 60)} minute(s) ({countdown}s).</p>}
              <p className="mt-1 text-[10px]">Having trouble? <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">Contact support</a></p>
            </div>
          )}
          {message && <p className="form-ok mb-3">{message}</p>}

          {step === "login" && (
            <>
            <form
              className="space-y-2.5"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void run(signInAction, form);
              }}
            >
              <div>
                <label className="label" htmlFor="modal-login-email">Email</label>
                <input id="modal-login-email" name="email" type="email" className="field" placeholder="you@example.com" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} required autoComplete="email" />
              </div>
              <PasswordField id="modal-login-password" name="password" label="Password" placeholder="Your password" autoComplete="current-password" value={loginPassword} onChange={setLoginPassword} checklist={false} />
              <button type="button" onClick={() => switchTo("forgot")} className="block w-full text-right text-[11px] font-semibold text-accent">Forgot password?</button>
              <SubmitButton pendingText="One moment…" disabled={!loginEmail || !loginPassword}>Log in</SubmitButton>
              <p className="text-center text-[11px] text-muted">
                New here? <button type="button" onClick={() => switchTo("signup")} className="font-semibold text-accent">Create an account</button>
              </p>
            </form>
            <div className="my-1 flex items-center gap-2 text-[10px] text-muted">
              <span className="h-px flex-1 bg-[var(--app-border)]" /> or <span className="h-px flex-1 bg-[var(--app-border)]" />
            </div>
            <GoogleSignInButton />
            </>
          )}

          {step === "signup" && (
            <>
            <form
              className="space-y-2.5"
              onSubmit={(event) => {
                event.preventDefault();
                void run(signUpAction, new FormData(event.currentTarget));
              }}
            >
              <div>
                <label className="label" htmlFor="modal-name">Name</label>
                <input id="modal-name" name="name" className="field" placeholder="Your full name" value={name} onChange={(e) => { setName(e.target.value); setSignupDirty(true); }} required autoComplete="name" />
              </div>
              <div>
                <label className="label" htmlFor="modal-username">Username</label>
                <input id="modal-username" name="username" className="field !py-2" placeholder="e.g. amina_yusuf" value={username} onChange={(e) => { setUsername(e.target.value.toLowerCase()); setSignupDirty(true); }} required minLength={3} maxLength={20} autoComplete="username" />
                {usernameStatus === "invalid" && <p className="mt-1 text-[10px] text-red-400">Use 3–20 lowercase letters, numbers or underscores, starting with a letter.</p>}
                {usernameStatus === "taken" && <p className="mt-1 text-[10px] text-red-400">That username is taken. Try another.</p>}
                {usernameStatus === "checking" && <p className="mt-1 text-[10px] text-muted">Checking username…</p>}
                {usernameStatus === "available" && <p className="mt-1 text-[10px] text-green-400">Available</p>}
              </div>
              <div>
                <label className="label" htmlFor="modal-signup-email">Email</label>
                <input id="modal-signup-email" name="email" type="email" className="field" placeholder="you@example.com" value={signupEmail} onChange={(e) => { setSignupEmail(e.target.value); setSignupDirty(true); }} required autoComplete="email" />
              </div>
              <PasswordField
                id="modal-signup-password" name="password" label="Password" placeholder="At least 12 characters"
                autoComplete="new-password" value={signupPassword}
                onChange={(value) => { setSignupPassword(value); setSignupDirty(true); }}
                context={{ username, name, email: signupEmail }}
              />
              <PasswordField
                id="modal-confirm-password" name="confirmPassword" label="Confirm password"
                placeholder="Type your password again" autoComplete="new-password"
                value={confirmPassword} onChange={(value) => { setConfirmPassword(value); setSignupDirty(true); }}
                onBlur={() => setConfirmBlurred(true)}
                matchValue={signupPassword} checklist={false}
              />
              {confirmPassword && confirmPassword !== signupPassword &&
                (confirmBlurred || confirmPassword.length >= signupPassword.length) && (
                  <p className="text-[10px] text-red-400">Passwords do not match.</p>
                )}
              <div>
                <label className="label" htmlFor="modal-location">Campus or area <span className="text-muted">(optional)</span></label>
                <input id="modal-location" name="location" className="field" placeholder="e.g. Maseno University" value={signupLocation} onChange={(e) => { setSignupLocation(e.target.value); setSignupDirty(true); }} />
              </div>
              <label className="flex items-start gap-2 rounded-lg bg-[var(--app-surface-2)] p-2 text-[10px] leading-snug text-muted">
                <input
                  type="checkbox"
                  name="terms"
                  value="1"
                  checked={acceptedTerms}
                  onChange={(event) => setAcceptedTerms(event.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
                  required
                />
                <span>
                  I agree to the <Link href="/terms" target="_blank" className="font-semibold text-accent underline">Terms of Service</Link>{" "}
                  and <Link href="/privacy" target="_blank" className="font-semibold text-accent underline">Privacy Policy</Link>.
                </span>
              </label>
              <SubmitButton pendingText="Sending code…" disabled={!canSignUp}>Create account</SubmitButton>
              <p className="text-center text-[11px] text-muted">
                Already have an account? <button type="button" onClick={() => switchTo("login")} className="font-semibold text-accent">Log in</button>
              </p>
            </form>
            <div className="my-1 flex items-center gap-2 text-[10px] text-muted">
              <span className="h-px flex-1 bg-[var(--app-border)]" /> or <span className="h-px flex-1 bg-[var(--app-border)]" />
            </div>
            <GoogleSignInButton label="Sign up with Google" />
            </>
          )}

          {step === "verify" && (
            <div className="space-y-4">
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  form.set("email", email);
                  void run(purpose === "signup" ? verifySignUpAction : verifyResetAction, form);
                }}
              >
                <input type="hidden" name="email" value={email} />
                <input type="hidden" name="code" value={code} />
                <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-3 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent">Check your email</p>
                  <p className="mt-1 break-all text-base font-extrabold sm:text-lg">{email}</p>
                  <p className="mt-1 text-[10px] text-muted">Enter the 6-digit code below. It expires in 10 minutes.</p>
                </div>
                <OtpInput value={code} onChange={setCode} />
                <SubmitButton pendingText="Checking…" disabled={code.length !== 6}>Verify code</SubmitButton>
              </form>
              <div className="text-center text-[11px] text-muted">
                <p>Didn&apos;t get it? Check your spam folder.</p>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    form.set("email", email);
                    form.set("purpose", purpose);
                    void run(resendOtpAction, form);
                  }}
                >
                  <input type="hidden" name="email" value={email} />
                  <input type="hidden" name="purpose" value={purpose} />
                  <button type="submit" disabled={cooldown > 0} className="mt-1 font-semibold text-accent disabled:text-muted">
                    Resend code{cooldown > 0 ? ` (${cooldown}s)` : ""}
                  </button>
                </form>
              </div>
            </div>
          )}

          {step === "forgot" && (
            <form
              className="space-y-2.5"
              onSubmit={(event) => {
                event.preventDefault();
                void run(requestPasswordResetAction, new FormData(event.currentTarget));
              }}
            >
              <div>
                <label className="label" htmlFor="modal-forgot-email">Email</label>
                <input id="modal-forgot-email" name="email" type="email" className="field" placeholder="you@example.com" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} required autoComplete="email" />
              </div>
              <SubmitButton pendingText="Sending…">Send verification code</SubmitButton>
              <p className="text-center text-[11px] text-muted">
                <button type="button" onClick={() => switchTo("login")} className="font-semibold text-accent">Back to log in</button>
              </p>
            </form>
          )}

          {step === "resetPassword" && (
            <form
              className="space-y-2.5"
              onSubmit={(event) => {
                event.preventDefault();
                void run(resetPasswordAction, new FormData(event.currentTarget));
              }}
            >
              <PasswordField
                id="modal-new-password" name="password" label="New password" placeholder="At least 12 characters"
                autoComplete="new-password" value={newPassword} onChange={setNewPassword} context={context ?? {}}
              />
              <PasswordField
                id="modal-confirm-new-password" name="confirmPassword" label="Confirm new password"
                placeholder="Type your new password again" autoComplete="new-password"
                value={confirmNew} onChange={setConfirmNew} checklist={false}
                onBlur={() => setConfirmNewBlurred(true)}
                matchValue={newPassword}
              />
              {confirmNew && confirmNew !== newPassword &&
                (confirmNewBlurred || confirmNew.length >= newPassword.length) && (
                  <p className="text-[10px] text-red-400">Passwords do not match.</p>
                )}
              <SubmitButton pendingText="Saving…" disabled={!canReset}>Set new password</SubmitButton>
            </form>
          )}

          {step === "success" && (
            <div className="py-6 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-400/10 text-green-400"><Check className="h-6 w-6" /></span>
              <p className="mt-4 text-sm font-semibold">Your password was changed.</p>
              <p className="mt-1 text-[11px] text-muted">Log in again with your new password.</p>
              <button type="button" onClick={() => switchTo("login")} className="btn btn-primary mt-4">Log in</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
