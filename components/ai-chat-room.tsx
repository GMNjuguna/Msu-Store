"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronLeft, Send, Sparkles } from "@/components/icons";

type Message = { role: "user" | "assistant"; text: string; at?: string };
const KEY = "msu-store-ai-conversation";
const PROMPTS = [
  "How many items am I selling?",
  "Do I have unread messages?",
  "What are the safety rules?",
  "Explain the Terms and Privacy policy",
];

export function AiChatRoom({ privileged }: { privileged: boolean }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    document.body.classList.add("chat-open");
    try {
      const saved = sessionStorage.getItem(KEY);
      if (saved) setMessages(JSON.parse(saved) as Message[]);
      else setMessages([{ role: "assistant", text: "Hi! I'm the Msu Store assistant. I only use data your account is allowed to see. Ask me anything about listings, chats, safety or your account." }]);
    } catch {
      setMessages([{ role: "assistant", text: "Hi! I'm the Msu Store assistant. Ask me anything about listings, chats, safety or your account." }]);
    }
    loaded.current = true;
    return () => document.body.classList.remove("chat-open");
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try { sessionStorage.setItem(KEY, JSON.stringify(messages)); } catch { /* ignore */ }
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  async function ask(question: string) {
    if (busy || !question.trim()) return;
    setError("");
    setBusy(true);
    setMessages((current) => [...current, { role: "user", text: question.trim(), at: new Date().toISOString() }]);
    setText("");
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = (await response.json()) as { answer?: string; error?: string };
      if (!response.ok || !data.answer) throw new Error(data.error || "Assistant unavailable.");
      setMessages((current) => [...current, { role: "assistant", text: data.answer!, at: new Date().toISOString() }]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void ask(text);
  }

  return (
    <div className="mx-auto flex h-[calc(var(--vv-height,100dvh)-6.8rem)] max-w-[1600px] border-t border-[var(--app-border)] md:h-[calc(100vh-7.2rem)]">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-[var(--app-border)] px-3 py-2.5">
          <Link href="/inbox" className="icon-btn" aria-label="Back to inbox"><ChevronLeft className="h-4 w-4" /></Link>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white"><Sparkles className="h-4 w-4" /></span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">Msu Assistant</p>
            <p className="text-[10px] text-muted">{privileged ? "AI support · scoped admin insights" : "AI support · your account data only"}</p>
          </div>
        </div>

        <div ref={scrollRef} className="relative flex-1 space-y-2 overflow-y-auto bg-[var(--app-bg)] p-3">
          {messages.map((message, index) => (
            <div key={index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed md:max-w-[68%] ${message.role === "user" ? "bg-accent text-white" : "border border-[var(--app-border)] bg-[var(--app-surface)]"}`}>
                <p className="whitespace-pre-wrap break-words">{message.text}</p>
                {message.at && <p className={`mt-1 text-right text-[9px] ${message.role === "user" ? "text-white/80" : "text-muted"}`}>{new Date(message.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</p>}
              </div>
            </div>
          ))}
          {busy && <p className="text-center text-[10px] text-muted">Thinking…</p>}
          {error && <p className="form-error mx-auto max-w-xs">{error}</p>}
        </div>

        <form onSubmit={submit} className="border-t border-[var(--app-border)] p-2.5">
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {(privileged
              ? ["Summarise open reports and tickets", "What can admins do?", "Explain my legal responsibilities", "How many listings are on the site?"]
              : PROMPTS
            ).map((prompt) => (
              <button key={prompt} type="button" onClick={() => void ask(prompt)} className="shrink-0 rounded-full border border-[var(--app-border)] px-2 py-1 text-[9px] text-muted hover:border-accent hover:text-accent">
                {prompt}
              </button>
            ))}
          </div>
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void ask(text); } }}
              onFocus={(event) => { window.setTimeout(() => event.currentTarget.scrollIntoView({ block: "nearest" }), 200); }}
              rows={1}
              className="field max-h-28 min-h-[2.4rem] flex-1 !rounded-2xl !py-2"
              placeholder="Ask Msu Assistant…"
              aria-label="Message"
            />
            <button type="submit" disabled={busy || !text.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white disabled:opacity-50" aria-label="Send message"><Send className="h-4 w-4" /></button>
          </div>
        </form>
      </div>
    </div>
  );
}
