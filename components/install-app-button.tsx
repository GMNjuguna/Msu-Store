"use client";

import { useEffect, useState } from "react";
import { Download, X } from "@/components/icons";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};

const INSTALLED_KEY = "msu-store-pwa-installed";

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const media = window.matchMedia?.("(display-mode: standalone)");
  return Boolean(media?.matches) || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

export function InstallAppButton({ compact = false }: { compact?: boolean }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [installed, setInstalled] = useState(isStandalone());

  useEffect(() => {
    function onPrompt(event: Event) {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    }
    function onInstalled() {
      try { localStorage.setItem(INSTALLED_KEY, "1"); } catch { /* storage can be disabled */ }
      setInstalled(true);
      setPrompt(null);
    }
    function onDisplayChange() { if (isStandalone()) setInstalled(true); }

    if (isStandalone()) {
      setInstalled(true);
      return;
    }
    try {
      if (localStorage.getItem(INSTALLED_KEY) === "1") {
        setInstalled(true);
        return;
      }
    } catch { /* storage can be disabled */ }

    const media = window.matchMedia?.("(display-mode: standalone)");
    media?.addEventListener?.("change", onDisplayChange);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      media?.removeEventListener?.("change", onDisplayChange);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (prompt) {
      await prompt.prompt();
      await prompt.userChoice;
      setPrompt(null);
      return;
    }
    setShowHelp(true);
  }

  if (installed) return null;

  return (
    <>
      <button type="button" onClick={install} className={compact ? "flex items-center gap-2 text-[11px] font-bold hover:text-accent" : "inline-flex items-center gap-2 rounded-full bg-accent px-3 py-2 text-[11px] font-bold text-white hover:bg-[var(--accent-hover)]"}>
        <Download className="h-3.5 w-3.5" /> Install Msu Store app
      </button>
      {showHelp && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4" onClick={() => setShowHelp(false)}>
          <div className="card w-full max-w-sm p-5" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Install Msu Store</h3>
              <button type="button" onClick={() => setShowHelp(false)} aria-label="Close" className="icon-btn"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-3 space-y-2 text-[11px] leading-relaxed text-muted">
              <p><strong className="text-[var(--app-text)]">Android / Chrome:</strong> open your browser menu and tap <em>Install app</em> or <em>Add to Home screen</em>.</p>
              <p><strong className="text-[var(--app-text)]">iPhone / Safari:</strong> tap the Share button, then <em>Add to Home Screen</em>.</p>
              <p>The app works like a normal app and keeps your account and messages.</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
