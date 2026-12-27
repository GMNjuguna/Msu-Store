import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanText } from "@/lib/validate";

export const runtime = "nodejs";

/** Super-admin-only lawful chat export. Every call requires password re-entry,
 *  a case/reference number and a reason, and is permanently audited. */
export async function POST(request: Request) {
  const admin = await requireSuperAdmin();
  const form = await request.formData();
  const conversationId = cleanText(form.get("conversationId"), 60);
  const caseRef = cleanText(form.get("caseRef"), 120);
  const reason = cleanText(form.get("reason"), 500);
  const password = cleanText(form.get("password"), 200);

  if (!conversationId || !caseRef || !reason || !password) {
    return NextResponse.json({ error: "All fields are required." }, { status: 400 });
  }
  const client = await createClient();
  if (!admin.email) return NextResponse.json({ error: "Admin email missing." }, { status: 400 });
  const { error: verifyError } = await client.auth.signInWithPassword({ email: admin.email, password });
  if (verifyError) return NextResponse.json({ error: "Your password is incorrect." }, { status: 403 });

  const supabase = createAdminClient();
  const { data: conversation } = await supabase.from("conversations")
    .select("id,product_id,buyer_id,seller_id,created_at").eq("id", conversationId).maybeSingle();
  if (!conversation) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  const [{ data: messages }, { data: profiles }] = await Promise.all([
    supabase.from("messages").select("id,sender_id,body,image_url,created_at,read_at,deleted_at")
      .eq("conversation_id", conversationId).order("created_at", { ascending: true }),
    supabase.from("profiles").select("id,name,username"),
  ]);
  const names = new Map<string, string>((profiles ?? []).map((p: any) => [p.id, `${p.name} (@${p.username})`]));
  const cell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const lines = [
    ["Msu Store — Lawful conversation export"].map(cell).join(","),
    ["Case / reference", caseRef].map(cell).join(","),
    ["Reason", reason].map(cell).join(","),
    ["Requested by", `${admin.name} (${admin.email})`].map(cell).join(","),
    ["Exported at (UTC)", new Date().toISOString()].map(cell).join(","),
    ["Conversation ID", conversationId].map(cell).join(","),
    "",
    ["message_id", "sender", "body", "image_url", "created_at", "read_at", "deleted_at"].map(cell).join(","),
    ...(messages ?? []).map((m: any) => [
      m.id, names.get(m.sender_id) || m.sender_id, m.body, m.image_url, m.created_at, m.read_at, m.deleted_at,
    ].map(cell).join(",")),
  ];

  await supabase.rpc("write_audit", {
    p_action: "legal_chat_export",
    p_target: conversationId,
    p_reason: `${caseRef}: ${reason}`,
    p_metadata: { caseRef, messages: messages?.length ?? 0, adminId: admin.id, adminName: admin.name },
  });

  return new Response(`\uFEFF${lines.join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="msu-legal-${caseRef.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40)}.csv"`,
    },
  });
}
