import "server-only";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type AiReply = { answer: string; role: string };

type Ctx = Record<string, unknown> & {
  role?: string;
  myListings?: number;
  myConversations?: number;
  myUnreadMessages?: number;
  openReports?: number;
  openTickets?: number;
  myAssignedReports?: number;
  users?: number;
  listings?: number;
  recentTickets?: Array<{ reference: string; topic: string; status: string }>;
};

const SYSTEM = `You are the Msu Store campus marketplace assistant.
Answer using ONLY the JSON context provided by the application. Never invent numbers or data.
Never reveal another user's private information. Respect the caller's role:
- users may only discuss their own listings and messages;
- admins may discuss moderation queues and assigned reports;
- super admins may discuss site-wide totals and support tickets.
For legal questions, point to the Terms of Service and Privacy Policy pages and explain them in plain language appropriate to the caller's role (admins: moderation duties; super admins: audit duties).
If the context does not contain the answer, say so and suggest Contact support.`;

function localAnswer(role: string, ctx: Ctx, question: string): string {
  const q = question.toLowerCase();
  const n = (value: unknown) => String(value ?? 0);

  if (/term|condition|legal|privacy|policy|rule/.test(q)) {
    if (role === "super_admin") {
      return "As super admin you are responsible for role changes, audit records and site settings. The full rules are on the Terms of Service and Privacy Policy pages. Sensitive actions require password re-entry and are written to the audit log.";
    }
    if (role === "admin") {
      return "As an admin you may moderate listings, warn or suspend users, and review reports. Your actions are recorded in the audit log. The full rules are on the Terms of Service and Privacy Policy pages.";
    }
    return "Use the marketplace only for genuine campus buying and selling, meet in public places, and treat other students respectfully. Reviews come only from completed deals. Full details are on the Terms of Service and Privacy Policy pages in the footer.";
  }
  if (/report|ticket|support|complaint/.test(q)) {
    if (role === "user") return "You can send a support request with Contact support (the ? button). Guests can use it too, and you can attach a screenshot. Our target reply time is two working days.";
    return `Open reports: ${n(ctx.openReports)}. Open support tickets: ${n(ctx.openTickets)}.${role === "admin" ? ` Reports assigned to you: ${n(ctx.myAssignedReports)}.` : ""}`;
  }
  if (/listing|item|post|sell|sold/.test(q)) {
    if (role === "user") return `You currently have ${n(ctx.myListings)} listing(s). Active listings appear in the marketplace; sold items are hidden from public feeds.`;
    return `There are ${n(ctx.listings)} listings on the site. Use Admin → Listings to hide or remove items that break the rules.`;
  }
  if (/message|chat|offer|deal|unread/.test(q)) {
    if (role === "user") return `You have ${n(ctx.myConversations)} conversation(s) and ${n(ctx.myUnreadMessages)} unread message(s). Open Inbox & Chats to reply, make an offer, or propose a meetup.`;
    return "Admins cannot read private conversations. Message context is shown only around a reported message, and that view is recorded in the audit log.";
  }
  if (/user|member|account|admin/.test(q) && role !== "user") {
    return `Registered profiles: ${n(ctx.users)}. Role changes are super-admin-only and require password re-entry. The first super admin is created manually.`;
  }
  if (/hello|hi|hey|help|what can you do/.test(q)) {
    return role === "user"
      ? "I can explain your listings, messages, deals, safety rules and the Terms/Privacy pages using your own account data. Ask me something specific."
      : "I can summarise reports, support tickets, listings and account totals for your role, and explain the applicable legal responsibilities. Ask me something specific.";
  }
  return `I can help with listings, messages, reports, support tickets and the Terms/Privacy pages. Your current role is ${role}. Try one of those topics, or use Contact support for anything else.`;
}

export async function askAssistant(question: string): Promise<AiReply> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Please log in first.");
  const clean = question.trim().slice(0, 600);
  if (!clean) throw new Error("Type a question.");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ai_support_context");
  if (error) throw new Error(error.message);
  const ctx = (data ?? {}) as Ctx;
  const role = String(ctx.role ?? "user");

  const key = process.env.AI_API_KEY;
  if (!key) return { answer: localAnswer(role, ctx, clean), role };

  const base = process.env.AI_BASE_URL || "https://api.openai.com/v1";
  const model = process.env.AI_MODEL || "gpt-4o-mini";
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: `Question: ${clean}\n\nApplication context (role-scoped): ${JSON.stringify(ctx)}` },
      ],
    }),
  });
  if (!response.ok) throw new Error("The assistant is unavailable right now. Try again shortly.");
  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const answer = payload.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new Error("The assistant returned no answer. Try again.");
  return { answer, role };
}
