import "server-only";

export type OtpChannel = "sms" | "dev";
export type OtpDelivery = { channel: OtpChannel; sent: boolean; error?: string };

/** Phone OTPs are delivered by SMS only. Africa's Talking is preferred;
 *  Twilio is used when configured without Africa's Talking. */
export async function deliverOtp(phone: string, code: string): Promise<OtpDelivery> {
  const digits = phone.replace(/\D/g, "");
  return sendSms(digits, code);
}

async function sendSms(digits: string, code: string): Promise<OtpDelivery> {
  const message = `Your Msu Store verification code is ${code}. Do not share it with anyone.`;

  const atUser = process.env.AFRICASTALKING_USERNAME;
  const atKey = process.env.AFRICASTALKING_API_KEY;
  if (atUser && atKey) {
    try {
      const response = await fetch("https://api.africastalking.com/version1/messaging", {
        method: "POST",
        headers: { "api-key": atKey, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          username: atUser,
          to: `+${digits}`,
          message,
          from: process.env.AFRICASTALKING_SENDER || "MSUSTORE",
        }),
      });
      const body = (await response.json()) as { SMSMessageData?: { Message?: string } };
      const status = body.SMSMessageData?.Message || "";
      if (!response.ok || /failed|error/i.test(status)) {
        return { channel: "sms", sent: false, error: status || "SMS provider rejected the message." };
      }
      return { channel: "sms", sent: true };
    } catch (error) {
      return { channel: "sms", sent: false, error: (error as Error).message };
    }
  }

  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (sid && token && from) {
    try {
      const auth = Buffer.from(`${sid}:${token}`).toString("base64");
      const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ To: `+${digits}`, From: from, Body: message }),
      });
      if (!response.ok) return { channel: "sms", sent: false, error: "SMS provider rejected the message." };
      return { channel: "sms", sent: true };
    } catch (error) {
      return { channel: "sms", sent: false, error: (error as Error).message };
    }
  }

  return { channel: "dev", sent: false, error: "No SMS provider is configured." };
}
