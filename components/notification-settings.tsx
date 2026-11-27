"use client";

import { useEffect, useState } from "react";
import { setNotificationPreferenceAction } from "@/app/actions/notifications";
import { Bell } from "@/components/icons";

type Permission = "granted" | "denied" | "default" | "unsupported";

export function NotificationSettings({ initialEnabled }: { initialEnabled: boolean }) {
  const [permission, setPermission] = useState<Permission>("default");
  const [enabled, setEnabled] = useState(initialEnabled);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (typeof Notification === "undefined") setPermission("unsupported");
    else setPermission(Notification.permission as Permission);
  }, []);

  async function change(next: boolean) {
    setMessage("");
    if (next && typeof Notification !== "undefined" && Notification.permission !== "granted") {
      const result = await Notification.requestPermission();
      setPermission(result as Permission);
      if (result !== "granted") {
        setMessage("Browser notifications are blocked. Allow them in your browser settings first.");
        return;
      }
    }
    setBusy(true);
    try {
      await setNotificationPreferenceAction(next);
      setEnabled(next);
      if (next && typeof Notification !== "undefined") {
        new Notification("Msu Store", { body: "Notifications are on. We'll let you know about new messages and offers." });
      }
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const supported = permission !== "unsupported";

  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 text-sm font-bold"><Bell className="h-4 w-4 text-accent" /> Browser notifications</h2>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">
        Get a desktop notification when someone messages you or makes an offer. You must allow
        notifications for this site in your browser.
      </p>
      {!supported && <p className="form-error mt-3">This browser does not support notifications.</p>}
      {permission === "denied" && (
        <p className="form-error mt-3">Notifications are blocked. Allow this site in your browser address bar, then reload.</p>
      )}
      {supported && permission !== "denied" && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => change(!enabled)}
            className={`relative h-6 w-11 rounded-full transition ${enabled ? "bg-accent" : "bg-[var(--app-surface-2)] border border-[var(--app-border)]"}`}
            aria-label={enabled ? "Turn notifications off" : "Turn notifications on"}
            aria-pressed={enabled}
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${enabled ? "left-[22px]" : "left-0.5"}`} />
          </button>
          <span className="text-xs font-semibold">{enabled ? "On" : "Off"}</span>
        </div>
      )}
      {message && <p className="form-error mt-3">{message}</p>}
    </section>
  );
}
