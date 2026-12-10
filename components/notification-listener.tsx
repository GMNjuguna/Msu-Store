"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Shows a browser notification for new in-app notifications when the user
 *  enabled the preference and granted browser permission. */
export function NotificationListener({ userId, enabled }: { userId: string; enabled: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const supabase = createClient();
    const channel = supabase
      .channel(`notify-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        async (payload) => {
          const row = payload.new as { title?: string; body?: string };
          // Refresh server data so the inbox bell and notification panel update.
          router.refresh();
          try {
            // If a push subscription exists, the service worker shows the
            // notification — do not show a second one in this open tab.
            const registration = "serviceWorker" in navigator
              ? await navigator.serviceWorker.getRegistration()
              : undefined;
            const subscription = await registration?.pushManager.getSubscription();
            if (!subscription && typeof Notification !== "undefined" && Notification.permission === "granted") {
              new Notification(row.title || "Msu Store", { body: row.body || "You have a new notification." });
            }
          } catch {
            /* Some browsers require a service worker; ignore silently. */
          }
        },
      )
      .subscribe();

    return () => { void supabase.removeChannel(channel); };
  }, [userId, enabled, router]);

  return null;
}
