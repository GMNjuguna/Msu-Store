"use client";

import { useEffect, useState } from "react";
import { Megaphone, X } from "@/components/icons";

const KEY = "msu-store-announcement-dismissed";
const LEGACY_KEY = "biasharacampus-announcement-dismissed";
const OLDER_KEY = "msutrade-announcement-dismissed";

export function Announcement({ text }: { text?: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(
        sessionStorage.getItem(KEY) !== "1" &&
        sessionStorage.getItem(LEGACY_KEY) !== "1" &&
        sessionStorage.getItem(OLDER_KEY) !== "1",
      );
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;
  return (
    <div className="flex items-center gap-2 border-b border-[var(--accent)]/25 bg-[var(--accent-soft)] px-4 py-1.5 text-[11px]">
      <Megaphone className="h-3.5 w-3.5 shrink-0 text-accent" />
      <p className="announcement-text flex-1 truncate">{text || "Welcome to Msu Store — buy and sell with people on campus. Meet in a public place."}</p>
      <button
        type="button"
        onClick={() => {
          setVisible(false);
          try { sessionStorage.setItem(KEY, "1"); } catch { /* ignore */ }
        }}
        className="text-muted hover:text-accent"
        aria-label="Dismiss announcement"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
