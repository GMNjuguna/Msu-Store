"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  acceptOfferAction, counterOfferAction, deleteMessageAction, editMessageFormAction,
  markConversationReadAction, toggleSettingAction, updateMeetupAction, withdrawOfferAction,
} from "@/app/actions/chat";
import { blockUserAction } from "@/app/actions/products";
import { Avatar } from "@/components/avatar";
import {
  BellOff, Calendar, Check, CheckCheck, ChevronLeft, Image, Info, Pin, Reply,
  Send, Shield, Smile, Trash, Edit, More, External, Tag,
} from "@/components/icons";
import { timeAgo } from "@/lib/format";
import { uploadPhoto } from "@/lib/client/image";
import { createClient } from "@/lib/supabase/client";
import type {
  Deal, Meetup, MeetupSpot, Message, Offer, Product, User,
} from "@/lib/types";

const EMOJIS = ["😀", "😂", "😍", "👍", "🙏", "🔥", "😊", "😎", "🤝", "✅", "👀", "💚"];
const RISKY = /(send deposit|pay first|mpesa before|before meeting|advance payment|send money first)/i;

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(date, today)) return "Today";
  if (same(date, yesterday)) return "Yesterday";
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function linkify(text: string) {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, index) =>
    /^https?:\/\//.test(part)
      ? <a key={index} href={part} target="_blank" rel="noreferrer" className="underline break-all">{part}</a>
      : <span key={index}>{part}</span>,
  );
}

const SEASON_GREETINGS: Record<string, string[]> = {
  christmas: ["🎄 Merry Christmas!", "🎁 Happy holidays!", "❄️ Stay warm out there!"],
  valentines: ["💝 Happy Valentine's!", "❤️ Love this find!", "🌹 Thanks for sharing!"],
  easter: ["🐣 Happy Easter!", "🌸 Spring vibes!"],
  newyear: ["🎉 Happy New Year!", "✨ Wishing you all the best!"],
  generic: ["✨ Happy holidays!", "🎉 Celebrating with you!"],
};

export function ChatRoom({
  conversationId, currentUserId, other, product, initialMessages, offers, meetups, deal,
  spots, phone, context, season,
}: {
  conversationId: string;
  currentUserId: string;
  other: User;
  product: Product;
  initialMessages: Message[];
  offers: Offer[];
  meetups: Meetup[];
  deal: Deal | null;
  spots: MeetupSpot[];
  phone: string | null;
  context?: React.ReactNode;
  season?: string;
}) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [text, setText] = useState("");
  const [pendingImages, setPendingImages] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [typing, setTyping] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [showJump, setShowJump] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [showContext, setShowContext] = useState(false);
  const [showSafety, setShowSafety] = useState(true);
  const [hasMore, setHasMore] = useState(initialMessages.length >= 30);

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastTyping = useRef(0);
  const retryRef = useRef<Map<string, { body: string; imageUrls: string[]; replyToId?: string }>>(new Map());

  useEffect(() => {
    if (!showMenu) return;
    function onDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setShowMenu(false);
    }
    function onKey(event: KeyboardEvent) { if (event.key === "Escape") setShowMenu(false); }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [showMenu]);

  const router = useRouter();
  const refreshTimer = useRef<number | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  function refreshCounts() {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => router.refresh(), 400);
  }

  useEffect(() => {
    document.body.classList.add("chat-open");
    return () => document.body.classList.remove("chat-open");
  }, []);

  useEffect(() => {
    void markConversationReadAction(conversationId).finally(() => router.refresh());
  }, [conversationId, router]);
  const disabled = product.status === "sold";

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`conversation-${conversationId}`, { config: { presence: { key: currentUserId } } });
    channelRef.current = channel;

    channel
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (payload) => {
        const row = payload.new as Record<string, unknown>;
        const message: Message = {
          id: row.id as string, conversationId: row.conversation_id as string,
          senderId: row.sender_id as string, body: (row.body as string) ?? "",
          imageUrl: (row.image_url as string | null) ?? null,
          imageUrls: Array.isArray(row.image_urls) ? (row.image_urls as string[]) : [],
          type: (row.type as Message["type"]) ?? "text",
          replyToId: (row.reply_to_id as string | null) ?? null,
          editedAt: (row.edited_at as string | null) ?? null,
          deletedAt: (row.deleted_at as string | null) ?? null,
          deliveredAt: (row.delivered_at as string | null) ?? null,
          readAt: (row.read_at as string | null) ?? null,
          createdAt: row.created_at as string,
        };
        setMessages((current) => {
          if (current.some((item) => item.id === message.id)) return current;
          // Consume only one matching optimistic entry so two identical quick
          // messages don't share the same real id as React keys.
          const tempIndex = current.findIndex((item) =>
            item.id.startsWith("temp-") && item.body === message.body && item.senderId === message.senderId,
          );
          return tempIndex >= 0
            ? current.map((item, index) => (index === tempIndex ? message : item))
            : [...current, message];
        });
        if (message.senderId !== currentUserId) {
          void markConversationReadAction(conversationId).finally(refreshCounts);
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (payload) => {
        const row = payload.new as Record<string, unknown>;
        const previous = (payload.old ?? {}) as Record<string, unknown>;
        setMessages((current) => current.map((item) =>
          item.id === row.id
            ? { ...item, readAt: (row.read_at as string | null) ?? null, deliveredAt: (row.delivered_at as string | null) ?? null, editedAt: (row.edited_at as string | null) ?? null, deletedAt: (row.deleted_at as string | null) ?? null, body: (row.body as string) ?? "" }
            : item,
        ));
        if (row.read_at !== previous.read_at || row.delivered_at !== previous.delivered_at) refreshCounts();
      })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload.userId !== currentUserId) {
          setTyping(Boolean(payload.typing));
          window.setTimeout(() => setTyping(false), 2500);
        }
      })
      .on("presence", { event: "sync" }, () => {
        const states = channel.presenceState();
        setTyping(Object.values(states).some((list: any[]) => list.some((p) => p.typing && p.user_id !== currentUserId)));
      });

    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") await channel.track({ user_id: currentUserId, typing: false });
    });
    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element && !showJump) element.scrollTop = element.scrollHeight;
  }, [messages.length, showJump]);

  function broadcastTyping(value: boolean) {
    const now = Date.now();
    if (now - lastTyping.current < 1200) return;
    lastTyping.current = now;
    // Reuse the subscribed channel; creating one per keystroke leaks channels.
    void channelRef.current?.send({
      type: "broadcast", event: "typing",
      payload: { userId: currentUserId, typing: value },
    });
  }

  async function deliver(body: string, imageUrls: string[], replyId?: string, tempId?: string) {
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, body, imageUrls, imageUrl: imageUrls[0] ?? null, replyToId: replyId }),
      });
      const data = (await response.json()) as { message?: Message; error?: string };
      if (!response.ok || !data.message) throw new Error(data.error || "Could not send that message.");
      const sent = data.message;
      setMessages((current) => current.map((item) => (item.id === tempId ? sent : item)));
      retryRef.current.delete(tempId ?? "");
    } catch (err) {
      setMessages((current) => current.map((item) => (item.id === tempId ? { ...item, localState: "failed" } : item)));
      if (tempId) retryRef.current.set(tempId, { body, imageUrls, replyToId: replyId });
      setError(err instanceof Error ? err.message : "Could not send. Tap the message to retry.");
    } finally {
      setSending(false);
    }
  }

  async function send(event?: React.FormEvent) {
    event?.preventDefault();
    if (sending || (!text.trim() && !pendingImages.length) || disabled) return;
    setError("");
    const urls: string[] = [];
    for (const file of pendingImages) urls.push(await uploadPhoto(file));
    const body = text.trim();
    const replyId = replyTo?.id;
    const tempId = `temp-${Date.now()}`;
    const optimistic: Message = {
      id: tempId, conversationId, senderId: currentUserId, body,
      imageUrl: urls[0] ?? null, imageUrls: urls, type: urls.length ? "image" : "text",
      replyToId: replyId, replyTo: replyTo ?? undefined,
      readAt: null, deliveredAt: null, createdAt: new Date().toISOString(), localState: "sending",
    };
    setMessages((current) => [...current, optimistic]);
    setText("");
    setPendingImages([]);
    setReplyTo(null);
    if (fileRef.current) fileRef.current.value = "";
    void deliver(body, urls, replyId, tempId);
  }

  function quickSend(body: string) {
    if (sending || disabled) return;
    const tempId = `temp-${Date.now()}`;
    const optimistic: Message = {
      id: tempId, conversationId, senderId: currentUserId, body,
      imageUrl: null, imageUrls: [], type: "text",
      replyToId: replyTo?.id, replyTo: replyTo ?? undefined,
      readAt: null, deliveredAt: null, createdAt: new Date().toISOString(), localState: "sending",
    };
    setMessages((current) => [...current, optimistic]);
    setReplyTo(null);
    void deliver(body, [], replyTo?.id, tempId);
  }

  async function loadOlder() {
    const oldest = messages[0]?.createdAt;
    if (!oldest) return;
    const response = await fetch(`/api/messages?conversationId=${encodeURIComponent(conversationId)}&before=${encodeURIComponent(oldest)}`, { cache: "no-store" });
    if (!response.ok) return;
    const data = (await response.json()) as { messages: Message[] };
    if (!data.messages.length) { setHasMore(false); return; }
    setMessages((current) => [...data.messages, ...current]);
  }

  const warning = useMemo(
    () => messages.some((message) => message.senderId !== currentUserId && RISKY.test(message.body)),
    [messages, currentUserId],
  );

  return (
    <div className="flex h-full min-h-0">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <div className="flex items-center gap-2 border-b border-[var(--app-border)] px-3 py-2.5">
          <Link href="/inbox" className="icon-btn md:hidden" aria-label="Back to inbox"><ChevronLeft /></Link>
          <Avatar name={other.name} photoUrl={other.photoUrl} size="sm" online />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate text-xs font-semibold">
              {other.name}
              {other.verifiedAt && <Shield className="h-3.5 w-3.5 text-green-400" aria-label="Verified" />}
            </p>
            <p className="text-[10px] text-muted">
              {(other.lastSeenAt && Date.now() - new Date(other.lastSeenAt).getTime() < 5 * 60_000) ? "Online" : `Last seen ${other.lastSeenAt ? timeAgo(other.lastSeenAt) : "recently"}`}
              {typing && <span className="ml-1 text-accent">· typing…</span>}
            </p>
          </div>
          <button type="button" onClick={() => setShowContext(true)} className="icon-btn lg:hidden" aria-label="Conversation info"><Info /></button>
          <div ref={menuRef} className="relative">
            <button type="button" onClick={() => setShowMenu((value) => !value)} className="icon-btn" aria-label="Conversation menu"><More /></button>
            {showMenu && (
              <div className="absolute right-0 top-full z-20 mt-1 w-44 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-1 shadow-xl">
                <Link href={`/profile/${other.id}`} className="block rounded-lg px-2 py-1.5 text-[11px] hover:bg-[var(--app-surface-2)]">View profile</Link>
                <form action={toggleSettingAction}>
                  <input type="hidden" name="conversationId" value={conversationId} />
                  <input type="hidden" name="key" value="muted" />
                  <input type="hidden" name="value" value={product.status === "sold" ? "0" : "1"} />
                  <button type="submit" className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[11px] hover:bg-[var(--app-surface-2)]"><BellOff className="h-3.5 w-3.5" /> Mute</button>
                </form>
                <form action={blockUserAction} onSubmit={() => setShowMenu(false)}>
                  <input type="hidden" name="blockedId" value={other.id} />
                  <button type="submit" className="block w-full rounded-lg px-2 py-1.5 text-left text-[11px] text-red-400 hover:bg-[var(--app-surface-2)]">Block</button>
                </form>
                <form action={toggleSettingAction}>
                  <input type="hidden" name="conversationId" value={conversationId} />
                  <input type="hidden" name="key" value="archived" />
                  <input type="hidden" name="value" value="1" />
                  <button type="submit" className="block w-full rounded-lg px-2 py-1.5 text-left text-[11px] hover:bg-[var(--app-surface-2)]">Archive</button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Pinned product bar */}
        <Link href={`/products/${product.id}`} className="flex items-center gap-3 border-b border-[var(--app-border)] bg-[var(--app-surface-2)]/60 p-2.5">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[var(--app-surface-2)]">
            {product.photos[0] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.photos[0]} alt="" className="h-full w-full object-cover" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">{product.title}</p>
            <p className="text-[11px] font-bold text-accent">KSh {product.price.toLocaleString("en-KE")} · {product.status}</p>
          </div>
          <External className="h-4 w-4 text-accent" />
        </Link>

        {/* Safety banner */}
        {showSafety && messages.length > 0 && (
          <div className="flex items-start gap-2 border-b border-accent/20 bg-[var(--accent-soft)] px-3 py-2 text-[10px] text-accent">
            <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p className="flex-1">Meet in a public place. Inspect the item before paying. Never send money in advance.</p>
            <button type="button" onClick={() => setShowSafety(false)} aria-label="Dismiss safety tip">✕</button>
          </div>
        )}

        {/* Messages */}
        <div
          ref={scrollRef}
          onScroll={(event) => {
            const element = event.currentTarget;
            setShowJump(element.scrollHeight - element.scrollTop - element.clientHeight > 160);
          }}
          className="relative flex-1 space-y-2 overflow-y-auto bg-[var(--app-bg)] p-3"
        >
          {hasMore && (
            <button type="button" onClick={loadOlder} className="btn btn-ghost mx-auto block !py-1.5 !text-[11px]">Load older messages</button>
          )}
          {showJump && (
            <button type="button" onClick={() => { const el = scrollRef.current; if (el) el.scrollTop = el.scrollHeight; setShowJump(false); }} className="sticky bottom-2 z-10 mx-auto block rounded-full bg-accent px-3 py-1 text-[10px] font-semibold text-white shadow-lg">
              New messages ↓
            </button>
          )}
          {messages.length === 0 && (
            <p className="mt-16 text-center text-[11px] text-muted">No messages yet. Say hi and ask about the item.</p>
          )}
          {messages.map((message, index) => {
            const previous = messages[index - 1];
            const newDay = !previous || dayLabel(previous.createdAt) !== dayLabel(message.createdAt);
            const grouped = previous && previous.senderId === message.senderId && !newDay &&
              new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() < 5 * 60_000;
            const mine = message.senderId === currentUserId;
            const deleted = Boolean(message.deletedAt);
            return (
              <div key={message.id}>
                {newDay && <p className="py-3 text-center text-[10px] font-semibold text-muted">{dayLabel(message.createdAt)}</p>}
                {message.type === "system" ? (
                  <p className="py-1 text-center text-[10px] text-muted">{message.body}</p>
                ) : (
                  <div className={`group flex ${mine ? "justify-end" : "justify-start"} ${grouped ? "mt-0.5" : "mt-2"}`}>
                    <div className={`relative max-w-[82%] rounded-2xl px-3 py-2 text-xs md:max-w-[68%] ${mine ? "bg-accent text-white" : "border border-[var(--app-border)] bg-[var(--app-surface)]"}`}>
                      {message.replyTo && (
                        <div className={`mb-1.5 rounded-lg p-1.5 text-[10px] ${mine ? "bg-white/15" : "bg-[var(--app-surface-2)]"}`}>
                          <p className="font-semibold opacity-80">Replying to {message.replyTo.senderId === currentUserId ? "you" : other.name}</p>
                          <p className="truncate opacity-70">{message.replyTo.body}</p>
                        </div>
                      )}
                      {message.imageUrls?.map((url) => (
                        <button key={url} type="button" onClick={() => setLightbox(url)} className="mb-1 block">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="Shared photo" className="max-h-56 w-full rounded-lg object-cover" />
                        </button>
                      ))}
                      {!deleted && message.body && (
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                          {message.body.length > 300 ? <>{linkify(message.body.slice(0, 300))}… <span className="underline">Read more</span></> : linkify(message.body)}
                        </p>
                      )}
                      {deleted && <p className="italic text-muted">Message deleted</p>}
                      <p className={`mt-1 flex items-center justify-end gap-1 text-[9px] ${mine ? "text-white/80" : "text-muted"} ${grouped ? "opacity-0 group-hover:opacity-100" : ""}`}>
                        {message.editedAt && "edited · "}{timeAgo(message.createdAt)}
                        {mine && !deleted && (message.readAt
                          ? <CheckCheck className="h-3 w-3" aria-label="Read" />
                          : message.localState === "sending"
                            ? <span className="text-[8px]">sending</span>
                            : message.localState === "failed"
                              ? <button type="button" onClick={() => { const payload = retryRef.current.get(message.id); if (payload) void deliver(payload.body, payload.imageUrls, payload.replyToId, message.id); }} className="text-[8px] text-white underline">Failed, tap to retry</button>
                              : <Check className="h-3 w-3" aria-label="Delivered" />)}
                      </p>
                      {!mine && !deleted && RISKY.test(message.body) && (
                        <p className="mt-1 rounded bg-[var(--accent-soft)] p-1 text-[9px] text-accent">Be careful — this looks like a request for advance payment.</p>
                      )}
                      {!deleted && (
                        <div className="absolute -top-2 right-1 hidden gap-1 rounded-full border border-[var(--app-border)] bg-[var(--app-surface)] p-0.5 shadow group-hover:flex">
                          <button type="button" onClick={() => setReplyTo(message)} aria-label="Reply" className="p-1 text-muted hover:text-accent"><Reply className="h-3 w-3" /></button>
                          {mine && (
                            <>
                              <button type="button" onClick={() => setEditingId(message.id)} aria-label="Edit" className="p-1 text-muted hover:text-accent"><Edit className="h-3 w-3" /></button>
                              <form action={deleteMessageAction}>
                                <input type="hidden" name="messageId" value={message.id} />
                                <button type="submit" aria-label="Delete" className="p-1 text-muted hover:text-red-400"><Trash className="h-3 w-3" /></button>
                              </form>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {editingId === message.id && (
                  <form action={editMessageFormAction} className="mt-1 flex gap-2" onSubmit={() => setEditingId(null)}>
                    <input type="hidden" name="messageId" value={message.id} />
                    <input name="body" defaultValue={message.body} className="field !py-1.5" autoFocus />
                    <button type="submit" className="btn btn-primary !px-3">Save</button>
                  </form>
                )}
              </div>
            );
          })}

          {/* Offer cards */}
          {offers.map((offer) => (
            <div key={offer.id} className="mx-auto max-w-md rounded-xl border border-accent/40 bg-[var(--app-surface)] p-3 text-center">
              <p className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-accent"><Tag className="h-3.5 w-3.5" /> Offer · {offer.status}</p>
              <p className="mt-1 text-lg font-bold text-accent">KSh {offer.amount.toLocaleString("en-KE")}</p>
              <p className="text-[10px] text-muted">Listing KSh {product.price.toLocaleString("en-KE")}</p>
              {offer.note && <p className="mt-1 text-[11px]">{offer.note}</p>}
              <p className="mt-1 text-[9px] text-muted">Expires {new Date(offer.expiresAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                {offer.status === "pending" && offer.madeBy !== currentUserId && (
                  <form action={acceptOfferAction}>
                    <input type="hidden" name="offerId" value={offer.id} />
                    <input type="hidden" name="conversationId" value={conversationId} />
                    <Submit className="btn btn-primary !py-1.5 !text-[11px]">Accept</Submit>
                  </form>
                )}
                {offer.status === "pending" && offer.madeBy === currentUserId && (
                  <form action={withdrawOfferAction}>
                    <input type="hidden" name="offerId" value={offer.id} />
                    <input type="hidden" name="conversationId" value={conversationId} />
                    <button type="submit" className="btn btn-ghost !py-1.5 !text-[11px]">Withdraw</button>
                  </form>
                )}
              </div>
            </div>
          ))}

          {/* Meetup cards */}
          {meetups.map((meetup) => (
            <div key={meetup.id} className="mx-auto max-w-md rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-3 text-center">
              <p className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted"><Calendar className="h-3.5 w-3.5" /> Meetup · {meetup.status}</p>
              <p className="mt-1 text-xs font-semibold">{meetup.spot?.name ?? meetup.customSpot}</p>
              <p className="text-[11px] text-muted">{new Date(meetup.scheduledAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>
              {meetup.status === "proposed" && (
                <div className="mt-2 flex justify-center gap-2">
                  <form action={updateMeetupAction}>
                    <input type="hidden" name="meetupId" value={meetup.id} />
                    <input type="hidden" name="conversationId" value={conversationId} />
                    <input type="hidden" name="action" value="confirm" />
                    <Submit className="btn btn-primary !py-1.5 !text-[11px]">Confirm</Submit>
                  </form>
                  <form action={updateMeetupAction}>
                    <input type="hidden" name="meetupId" value={meetup.id} />
                    <input type="hidden" name="conversationId" value={conversationId} />
                    <input type="hidden" name="action" value="cancel" />
                    <button type="submit" className="btn btn-ghost !py-1.5 !text-[11px]">Cancel</button>
                  </form>
                </div>
              )}
            </div>
          ))}
        </div>

        {disabled && (
          <p className="border-t border-[var(--app-border)] p-3 text-center text-[11px] text-muted">
            {product.status === "sold" ? "This deal is closed — the item has been sold." : "You cannot message this member."}
          </p>
        )}

        {/* Composer */}
        {!disabled && (
          <form onSubmit={send} className="border-t border-[var(--app-border)] p-2.5">
            {season && (
              <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {(SEASON_GREETINGS[season] || SEASON_GREETINGS.generic).map((greeting) => (
                  <button
                    key={greeting}
                    type="button"
                    onClick={() => quickSend(greeting)}
                    className="shrink-0 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2.5 py-1 text-[10px] font-semibold text-accent transition hover:bg-[var(--accent)] hover:text-white"
                  >
                    {greeting}
                  </button>
                ))}
              </div>
            )}
            {error && <p className="form-error mb-2" role="alert">{error}</p>}
            {replyTo && (
              <div className="mb-2 flex items-center justify-between rounded-lg bg-[var(--app-surface-2)] px-2 py-1 text-[10px] text-muted">
                <span>Replying to {replyTo.body.slice(0, 40)}…</span>
                <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply">✕</button>
              </div>
            )}
            {pendingImages.length > 0 && (
              <div className="mb-2 flex gap-2 overflow-x-auto">
                {pendingImages.map((file, index) => (
                  <div key={index} className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[var(--app-border)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={URL.createObjectURL(file)} alt="Preview" className="h-full w-full object-cover" />
                    <button type="button" onClick={() => setPendingImages((current) => current.filter((_, i) => i !== index))} className="absolute right-0 top-0 bg-black/60 px-1 text-[10px] text-white">✕</button>
                  </div>
                ))}
              </div>
            )}
            <div className="relative flex items-end gap-2">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(event) => setPendingImages(Array.from(event.target.files ?? []).slice(0, 5))} />
              <button type="button" onClick={() => fileRef.current?.click()} className="icon-btn shrink-0 border border-[var(--app-border)]" aria-label="Attach photos"><Image /></button>
              <button type="button" onClick={() => setShowEmoji((value) => !value)} className="icon-btn shrink-0" aria-label="Emoji picker"><Smile /></button>
              {showEmoji && (
                <div className="absolute bottom-12 left-8 z-20 flex max-w-xs flex-wrap gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-2 shadow-xl">
                  {EMOJIS.map((emoji) => <button key={emoji} type="button" onClick={() => { setText((value) => value + emoji); setShowEmoji(false); }} className="text-xl">{emoji}</button>)}
                </div>
              )}
              <textarea
                value={text}
                onChange={(event) => { setText(event.target.value); if (event.target.value) broadcastTyping(true); }}
                onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); } }}
                onFocus={(event) => { window.setTimeout(() => event.currentTarget.scrollIntoView({ block: "nearest" }), 200); }}
                className="field max-h-28 min-h-[2.4rem] flex-1 !rounded-2xl !py-2"
                placeholder="Write a message…"
                aria-label="Message"
                rows={1}
              />
              <button type="submit" disabled={sending || (!text.trim() && !pendingImages.length)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white disabled:opacity-50" aria-label="Send message"><Send className="h-4 w-4" /></button>
            </div>
          </form>
        )}
      </div>

      {showContext && context && (
        <div className="fixed inset-0 z-[60] flex items-end bg-black/60 lg:hidden" onClick={() => setShowContext(false)}>
          <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-[var(--app-surface)] p-3" onClick={(event) => event.stopPropagation()}>
            {context}
          </div>
        </div>
      )}

      {lightbox && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4" onClick={() => setLightbox(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="Full size" className="max-h-full max-w-full object-contain" />
        </div>
      )}
    </div>
  );
}

function Submit({ children, className }: { children: React.ReactNode; className: string }) {
  return <button type="submit" className={className}>{children}</button>;
}
