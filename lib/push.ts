import "server-only";
import webpush from "web-push";

/** Server-only Web Push helpers. VAPID keys never leave the server; the
 *  public key is served by /api/push/config for the browser subscription. */

export type PushSubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  tag: string;
};

let vapidReady = false;

function vapidConfig(): { publicKey: string; privateKey: string; subject: string } | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  const subject = process.env.VAPID_SUBJECT || "mailto:masenostore@gmail.com";
  if (!subject.startsWith("mailto:") && !subject.startsWith("https://")) return null;
  return { publicKey, privateKey, subject };
}

export function publicVapidKey(): string | null {
  return vapidConfig()?.publicKey ?? null;
}

export function pushConfigured(): boolean {
  return vapidConfig() !== null;
}

function setupVapid(): void {
  if (vapidReady) return;
  const config = vapidConfig();
  if (!config) throw new Error("Web Push is not configured (missing VAPID keys).");
  webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
  vapidReady = true;
}

/** Returns true when the subscription is gone and should be removed. */
export async function sendPush(subscription: PushSubscriptionRow, payload: PushPayload): Promise<{ sent: boolean; gone: boolean }> {
  setupVapid();
  try {
    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      JSON.stringify(payload),
      { TTL: 60 },
    );
    return { sent: true, gone: false };
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) return { sent: false, gone: true };
    console.error("[msu-store] push delivery failed", (error as Error).message);
    return { sent: false, gone: false };
  }
}
