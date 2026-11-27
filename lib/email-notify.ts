import "server-only";
import { SUPPORT_EMAIL } from "@/lib/constants";

/** Sends a plain notification email via Resend's REST API (optional). */
export async function sendSupportEmail(input: {
  reference: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  attachment?: string | null;
}): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[msu-store] support ticket ${input.reference} created (email not sent: RESEND_API_KEY missing)`);
    return;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Msu Store <onboarding@resend.dev>",
        to: [SUPPORT_EMAIL],
        subject: `New support ticket ${input.reference}`,
        text: [
          `Reference: ${input.reference}`,
          `From: ${input.name} <${input.email}>`,
          `Topic: ${input.topic}`,
          "",
          input.message,
          "",
          ...(input.attachment ? [`Screenshot: ${input.attachment}`] : []),
        ].join("\n"),
      }),
    });
    if (!response.ok) console.error("[msu-store] support email failed", await response.text());
  } catch (error) {
    console.error("[msu-store] support email failed", (error as Error).message);
  }
}
