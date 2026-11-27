"use server";

import { headers } from "next/headers";
import { sendSupportEmail } from "@/lib/email-notify";
import { clientIp, rateLimit } from "@/lib/security";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/types";
import { cleanText, validEmail } from "@/lib/validate";

export async function createSupportTicketAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const name = cleanText(form.get("name"), 80);
  const email = cleanText(form.get("email"), 200).toLowerCase();
  const topic = cleanText(form.get("topic"), 20);
  const message = cleanText(form.get("message"), 3000);
  const attachment = cleanText(form.get("attachment"), 500) || null;
  if (name.length < 2) return { error: "Enter your name." };
  if (!validEmail(email)) return { error: "Enter a valid email address." };
  if (!["account", "listing", "safety", "bug", "other"].includes(topic)) return { error: "Choose a topic." };
  if (message.length < 5) return { error: "Tell us a little more (at least 5 characters)." };

  const ip = clientIp(await headers());
  if (!rateLimit(`support:${ip}`, 10, 3_600_000).allowed) {
    return { error: "You've sent several messages already. Please try again later." };
  }

  const supabase = await createClient();
  // A security-definer function is used so guests can submit without needing
  // SELECT access to other people's tickets just to read their reference.
  const { data: reference, error } = await supabase.rpc("submit_support_ticket", {
    p_name: name, p_email: email, p_topic: topic, p_message: message, p_attachment: attachment,
  });
  if (error) {
    console.error("[msu-store] support ticket failed", error.message);
    if (/Enter your name|valid email|Choose a topic|Tell us a little more/.test(error.message)) {
      return { error: error.message };
    }
    return { error: "Something went wrong on our side. Please try again." };
  }
  await sendSupportEmail({
    reference: String(reference), name, email, topic, message, attachment,
  });
  return { ok: true, message: `Thanks. Your reference is ${reference}. We usually reply within 2 working days.` };
}
