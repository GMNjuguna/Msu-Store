"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AuthModal } from "@/components/auth-modal";
import type { AuthStep, OtpPurpose } from "@/lib/types";

export interface AuthIntent {
  type: "none" | "post" | "chat" | "inbox";
  productId?: string;
}

interface AuthRequest {
  view: AuthStep;
  intent: AuthIntent;
  email?: string;
  purpose?: OtpPurpose;
  notice?: string;
  trigger?: HTMLElement;
}

interface AuthContextValue {
  openAuth: (view: AuthStep, intent?: AuthIntent, options?: { email?: string; purpose?: OtpPurpose; notice?: string; trigger?: HTMLElement }) => void;
  closeAuth: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuthModal(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuthModal must be used inside AuthProvider");
  return value;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [request, setRequest] = useState<AuthRequest | null>(null);
  const router = useRouter();

  const openAuth = useCallback((
    view: AuthStep,
    intent: AuthIntent = { type: "none" },
    options: { email?: string; purpose?: OtpPurpose; notice?: string; trigger?: HTMLElement } = {},
  ) => {
    setRequest({ view, intent, email: options.email, purpose: options.purpose, notice: options.notice, trigger: options.trigger });
  }, []);

  const closeAuth = useCallback(() => setRequest(null), []);

  // Any link marked with data-auth-open opens the dialog instead of navigating.
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target as HTMLElement;
      const trigger = target.closest<HTMLElement>("[data-auth-open]");
      if (!trigger) return;
      event.preventDefault();
      const view = (trigger.dataset.authOpen || "login") as AuthStep;
      const rawIntent = trigger.dataset.authIntent || "none";
      const intent: AuthIntent = {
        type: (rawIntent === "post" || rawIntent === "chat" || rawIntent === "inbox" ? rawIntent : "none"),
        productId: trigger.dataset.authProduct,
      };
      openAuth(view, intent, {
        email: trigger.dataset.authEmail,
        purpose: (trigger.dataset.authPurpose as OtpPurpose | undefined),
        trigger,
      });
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [openAuth]);

  // Supabase email links can land here with error params — show the code screen instead.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.get("error") && !params.get("error_code") && !params.get("error_description")) return;
    const email = params.get("email") || undefined;
    openAuth("verify", { type: "none" }, {
      email,
      purpose: "signup",
      notice: "That link has expired. Enter the 6-digit code from your email instead.",
    });
    const clean = new URLSearchParams();
    if (email) clean.set("email", email);
    router.replace(clean.toString() ? `/?${clean.toString()}` : "/", { scroll: false });
  }, [router, openAuth]);

  // Old direct links (/login, /signup, ...) redirect to /?auth=... and open here.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const auth = params.get("auth");
    if (!auth) return;
    const next = params.get("next") || "";
    const intent: AuthIntent = next.includes("/products/")
      ? { type: "chat", productId: next.split("/").filter(Boolean).at(-1) }
      : next.includes("post")
        ? { type: "post" }
        : next === "/inbox"
          ? { type: "inbox" }
          : { type: "none" };
    openAuth(auth as AuthStep, intent, {
      email: params.get("email") || undefined,
      purpose: (params.get("purpose") as OtpPurpose | undefined),
    });
    router.replace("/", { scroll: false });
  }, [router, openAuth]);

  return (
    <AuthContext.Provider value={{ openAuth, closeAuth }}>
      {children}
      {request && (
        <AuthModal
          initialView={request.view}
          intent={request.intent}
          initialEmail={request.email}
          initialPurpose={request.purpose}
          initialNotice={request.notice}
          trigger={request.trigger}
          onClose={closeAuth}
        />
      )}
    </AuthContext.Provider>
  );
}
