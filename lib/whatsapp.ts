import "server-only";

/** Sends an OTP using WhatsApp Cloud API. The code is generated server-side
 *  and never stored in plain text. Requires server-only env variables. */
export async function sendWhatsAppOtp(phone: string, code: string): Promise<{ sent: boolean; error?: string }> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const template = process.env.WHATSAPP_OTP_TEMPLATE || "msu_store_otp";

  if (!token || !phoneId) {
    // Development fallback only — never enabled in production because the
    // server action checks NODE_ENV before returning the code to the UI.
    console.log(`[msu-store] WhatsApp OTP for ${phone}: ${code}`);
    return { sent: false, error: "WhatsApp is not configured on this server." };
  }

  const response = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: phone.replace(/\D/g, ""),
      type: "template",
      template: {
        name: template,
        language: { code: "en" },
        components: [{ type: "body", parameters: [{ type: "text", text: code }] }],
      },
    }),
  });
  if (!response.ok) {
    console.error("[msu-store] WhatsApp OTP failed", await response.text());
    return { sent: false, error: "We couldn't send the WhatsApp message. Try again shortly." };
  }
  return { sent: true };
}
