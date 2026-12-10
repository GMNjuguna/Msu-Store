"use client";

import { useEffect, useState } from "react";
import { setNotificationPreferenceAction } from "@/app/actions/notifications";
import { Bell } from "@/components/icons";
import { urlBase64ToUint8Array } from "@/lib/client/push";

type Permission = "granted" | "denied" | "default" | "unsupported";

/** Registers the service worker subscription when the server has VAPID keys.
 *  Returns false when push is not configured (in-app notifications still work). */
async function subscribeToPush(): Promise<boolean> {
  const configResponse = await fetch("/api/push/config", { cache: "no-store" });
  if (configResponse.status === 404) return false;
  if (!configResponse.ok) throw new Error("Could not load push settings.");
  const { publicKey } = (await configResponse.json()) as { publicKey: string };
  if (!publicKey) throw new Error("Push settings are incomplete.");

  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("This browser does not support push notifications.");
  }
  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
  }
  const keys = subscription.toJSON().keys;
  const response = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: subscription.endpoint,
      keys: { p256dh: keys?.p256dh, auth: keys?.auth },
    }),
  });
  if (!response.ok) throw new Error("Could not save the push subscription.");
  return true;
}

async function unsubscribeFromPush(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  const response = await fetch("/api/push/subscribe", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  });
  if (!response.ok) throw new Error("Could not remove the push subscription.");
  await subscription.unsubscribe();
}

export function NotificationSettings({ initialEnabled }: { initialEnabled: boolean }) {
  const [permission, setPermission] = useState<Permission>("default");
  const [enabled, setEnabled] = useState(initialEnabled);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pushSupported, setPushSupported] = useState(false);

  useEffect(() => {
    if (typeof Notification === "undefined") setPermission("unsupported");
    else setPermission(Notification.permission as Permission);
    setPushSupported("serviceWorker" in navigator && "PushManager" in window);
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
      if (next) {
        const configured = await subscribeToPush();
        await setNotificationPreferenceAction(true);
        setEnabled(true);
        if (!configured) {
          setMessage("Push delivery is not configured on this server. In-app alerts will still work.");
        }
      } else {
        await setNotificationPreferenceAction(false);
        setEnabled(false);
        await unsubscribeFromPush();
      }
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
        Get a notification when someone messages you or makes an offer — even when this tab is closed.
        You must allow notifications for this site in your browser.
      </p>
      {!supported && <p className="form-error mt-3">This browser does not support notifications.</p>}
      {supported && !pushSupported && (
        <p className="form-error mt-3">This browser does not support background push notifications.</p>
      )}
      {permission === "denied" && (
        <p className="form-error mt-3">Notifications are blocked. Allow this site in your browser address bar, then reload.</p>
      )}
      {supported && permission !== "denied" && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || !pushSupported}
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
      {message && <p className={message.includes("not configured") ? "form-ok mt-3" : "form-error mt-3"}>{message}</p>}
    </section>
  );
}
