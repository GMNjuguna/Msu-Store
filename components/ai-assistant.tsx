"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { Sparkles, X } from "@/components/icons";

type Message = { role: "user" | "assistant"; text: string };

const USER_PROMPTS = [
  "How many items am I selling?",
  "Do I have unread messages?",
  "What are the safety rules?",
  "Explain the Terms and Privacy policy",
];
const ADMIN_PROMPTS = [
  "Summarise open reports and tickets",
  "What can admins do?",
  "Explain my legal responsibilities",
  "How many listings are on the site?",
];

export function AiAssistant({ role, userId }: { role?: string; userId?: string }) {
  const storageKey = `msu-store-ai-conversation:${userId || "guest"}`;
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) setMessages(JSON.parse(saved) as Message[]);
      else setMessages([{ role: "assistant", text: "Hi! I'm the Msu Store assistant. I only use data your account is allowed to see." }]);
    } catch { /* ignore */ }
    loaded.current = true;
  }, [storageKey]);

  useEffect(() => {
    if (!loaded.current) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify(messages)); } catch { /* ignore */ }
  }, [messages, storageKey]);

  useEffect(() => {
    function onOpen() { setOpen(true); }
    window.addEventListener("open-ai-assistant", onOpen);
    return () => window.removeEventListener("open-ai-assistant", onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onDown(event: MouseEvent) {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) { if (event.key === "Escape") setOpen(false); }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const privileged = role === "admin" || role === "super_admin";
  const prompts = privileged ? ADMIN_PROMPTS : USER_PROMPTS;

  async function ask(question: string) {
    if (busy || !question.trim()) return;
    setError("");
    setBusy(true);
    setMessages((current) => [...current, { role: "user", text: question }]);
    setInput("");
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = (await response.json()) as { answer?: string; error?: string };
      if (!response.ok || !data.answer) throw new Error(data.error || "Assistant unavailable.");
      setMessages((current) => [...current, { role: "assistant", text: data.answer! }]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void ask(input);
  }

  return (
    <>
      {!pathname.startsWith("/inbox") && (
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="fixed bottom-[76px] right-4 z-[60] flex items-center gap-1.5 rounded-full bg-accent px-3 py-2 text-[11px] font-bold text-white shadow-lg transition hover:bg-[var(--accent-hover)] md:bottom-6 md:right-6"
        >
          <Sparkles className="h-4 w-4" /> Ask Msu AI
        </button>
      )}

      {open && (
        <div ref={panelRef} className="fixed bottom-[124px] right-3 z-[65] flex max-h-[70vh] w-[min(92vw,360px)] flex-col overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-2xl md:bottom-20 md:right-6">
          <div className="flex items-center justify-between border-b border-[var(--app-border)] px-3 py-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold"><Sparkles className="h-3.5 w-3.5 text-accent" /> Msu Assistant</p>
              <p className="text-[9px] uppercase tracking-wider text-muted">{privileged ? `${role} · scoped insights` : "your account data only"}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close assistant" className="icon-btn"><X className="h-4 w-4" /></button>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`max-w-[92%] rounded-xl px-2.5 py-2 text-[11px] leading-snug ${message.role === "user" ? "ml-auto bg-accent text-white" : "bg-[var(--app-surface-2)]"}`}
              >
                {message.text}
              </div>
            ))}
            {busy && <p className="text-[10px] text-muted">Thinking…</p>}
            {error && <p className="form-error">{error}</p>}
          </div>

          <div className="border-t border-[var(--app-border)] p-2.5">
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {prompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void ask(prompt)}
                  className="shrink-0 rounded-full border border-[var(--app-border)] px-2 py-1 text-[9px] text-muted hover:border-accent hover:text-accent"
                >
                  {prompt}
                </button>
              ))}
            </div>
            <form onSubmit={submit} className="flex gap-2">
              <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask about your account…" className="field !py-1.5" />
              <button type="submit" disabled={busy || !input.trim()} className="btn btn-primary !px-3">Ask</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
