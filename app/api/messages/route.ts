import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getConversation, listMessagesPage, markConversationRead, sendMessage } from "@/lib/data";
import { clientIp, rateLimit } from "@/lib/security";
import { cleanText, validPhotoUrl } from "@/lib/validate";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  const url = new URL(request.url);
  const conversationId = cleanText(url.searchParams.get("conversationId"), 60);
  const before = cleanText(url.searchParams.get("before"), 40);
  if (!conversationId) return NextResponse.json({ error: "Missing conversation." }, { status: 400 });
  const conversation = await getConversation(conversationId, user.id);
  if (!conversation) return NextResponse.json({ error: "Not your conversation." }, { status: 403 });
  if (!before) await markConversationRead(conversationId, user.id);
  const messages = await listMessagesPage(conversationId, before || undefined);
  return NextResponse.json({ messages }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  const ip = clientIp(request.headers);
  if (!rateLimit(`message:${ip}`, 40, 60_000).allowed) {
    return NextResponse.json({ error: "You're sending messages too fast." }, { status: 429 });
  }

  let data: { conversationId?: unknown; body?: unknown; imageUrl?: unknown; imageUrls?: unknown; replyToId?: unknown };
  try {
    data = (await request.json()) as typeof data;
  } catch {
    return NextResponse.json({ error: "Invalid message." }, { status: 400 });
  }
  const conversationId = typeof data.conversationId === "string" ? data.conversationId.slice(0, 60) : "";
  const body = cleanText(data.body as FormDataEntryValue | null, 2000);
  const imageUrl = typeof data.imageUrl === "string" && validPhotoUrl(data.imageUrl) ? data.imageUrl : null;
  const imageUrls = Array.isArray(data.imageUrls)
    ? data.imageUrls.filter((url): url is string => typeof url === "string" && validPhotoUrl(url)).slice(0, 5)
    : [];
  const replyToId = typeof data.replyToId === "string" ? data.replyToId.slice(0, 60) : null;
  if (!conversationId) return NextResponse.json({ error: "Missing conversation." }, { status: 400 });
  if (!body && !imageUrl && !imageUrls.length) return NextResponse.json({ error: "Write a message or add a photo." }, { status: 400 });

  const conversation = await getConversation(conversationId, user.id);
  if (!conversation) return NextResponse.json({ error: "Not your conversation." }, { status: 403 });
  try {
    const message = await sendMessage({
      conversationId, senderId: user.id, body, imageUrl,
      imageUrls: imageUrls.length ? imageUrls : undefined,
      replyToId,
    });
    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error("[msu-store] message send failed", (error as Error).message);
    return NextResponse.json({ error: "Could not send that message." }, { status: 500 });
  }
}
