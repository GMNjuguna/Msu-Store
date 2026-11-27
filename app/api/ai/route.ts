import { NextResponse } from "next/server";
import { askAssistant } from "@/lib/ai";
import { clientIp, rateLimit } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const ip = clientIp(request.headers);
  if (!rateLimit(`ai:${ip}`, 20, 3_600_000).allowed) {
    return NextResponse.json({ error: "Too many assistant questions. Try again later." }, { status: 429 });
  }
  try {
    const body = (await request.json()) as { question?: string };
    const reply = await askAssistant(String(body.question ?? ""));
    return NextResponse.json(reply);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
