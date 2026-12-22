"use client";

import { useState } from "react";
import Link from "next/link";
import { toggleSettingAction } from "@/app/actions/chat";
import { Avatar } from "@/components/avatar";
import { PageHeader } from "@/components/page-header";
import { Archive, Pin, Search, Sparkles } from "@/components/icons";
import { timeAgo } from "@/lib/format";
import type { Conversation } from "@/lib/types";

type Tab = "all" | "buying" | "selling" | "unread";

export function InboxShell({
  conversations, viewerId, activeId, children, context,
}: {
  conversations: Conversation[];
  viewerId: string;
  activeId?: string;
  children: React.ReactNode;
  context?: React.ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const folders: Array<{ id: Tab; label: string }> = [
    { id: "all", label: "All" },
    { id: "buying", label: "Buying" },
    { id: "selling", label: "Selling" },
    { id: "unread", label: "Unread" },
  ];

  const visible = conversations.filter((conversation) => {
    const other = conversation.buyerId === viewerId ? conversation.seller : conversation.buyer;
    if (conversation.settings?.archived !== showArchived) return false;
    if (tab === "buying" && conversation.buyerId !== viewerId) return false;
    if (tab === "selling" && conversation.sellerId !== viewerId) return false;
    if (tab === "unread" && !conversation.unreadCount) return false;
    if (search) {
      const haystack = `${other?.name ?? ""} ${other?.username ?? ""} ${conversation.product?.title ?? ""} ${conversation.lastMessage?.body ?? ""}`.toLowerCase();
      if (!haystack.includes(search.toLowerCase())) return false;
    }
    return true;
  }).sort((a, b) => {
    if (Boolean(b.settings?.pinned) !== Boolean(a.settings?.pinned)) return b.settings?.pinned ? 1 : -1;
    return (b.lastMessageAt ?? b.createdAt).localeCompare(a.lastMessageAt ?? a.createdAt);
  });

  return (
    <>
      <div className={activeId ? "hidden md:block" : ""}>
        <PageHeader title="Inbox & Chats" subtitle={`${conversations.length} ${conversations.length === 1 ? "conversation" : "conversations"}`} />
      </div>
      <div className="mx-auto flex h-[calc(var(--vv-height,100dvh)-6.8rem)] max-w-[1600px] border-t border-[var(--app-border)] md:h-[calc(100vh-7.2rem)]">
        <div className={`${activeId ? "hidden md:flex" : "flex"} w-full flex-col border-r border-[var(--app-border)] md:w-72 lg:w-80`}>
          <div className="border-b border-[var(--app-border)] p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" aria-label="Search conversations" className="field !pl-9 !py-1.5 !text-[12px]" />
            </div>
            <div className="mt-3 flex gap-1">
              {folders.map((folder) => (
                <button key={folder.id} type="button" onClick={() => setTab(folder.id)} className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${tab === folder.id ? "bg-accent text-white" : "text-muted hover:bg-[var(--app-surface-2)]"}`}>
                  {folder.label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setShowArchived((value) => !value)} className="mt-2 flex items-center gap-1 text-[10px] text-muted hover:text-accent">
              <Archive className="h-3 w-3" /> {showArchived ? "Back to inbox" : "Archived"}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("open-ai-assistant"))}
              className="flex w-full items-center gap-2.5 border-b border-[var(--app-border)] bg-[var(--accent-soft)] px-3 py-3 text-left transition hover:bg-[var(--app-surface-2)]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white"><Sparkles className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-bold text-accent">Msu Assistant</p>
                  <span className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[8px] font-bold text-accent">AI</span>
                </div>
                <p className="mt-0.5 truncate text-[10px] text-muted">Ask anything about listings, chats or safety</p>
              </div>
            </button>
            {visible.length === 0 ? (
              <div className="p-6 text-center text-[11px] text-muted">No conversations here yet.</div>
            ) : visible.map((conversation) => {
              const other = conversation.buyerId === viewerId ? conversation.seller : conversation.buyer;
              const last = conversation.lastMessage;
              const snippet = last?.deletedAt ? "Message deleted" : last ? (last.imageUrls?.length || last.imageUrl ? "Sent a photo" : last.type === "offer" ? "Offer" : last.body) : "Start the conversation";
              const active = conversation.id === activeId;
              return (
                <div key={conversation.id} className={`group relative border-b border-[var(--app-border)] ${active ? "bg-[var(--app-surface-2)]" : "hover:bg-[var(--app-surface-2)]/60"}`}>
                  <Link href={`/inbox/${conversation.id}`} className="flex items-center gap-2.5 px-3 py-3">
                    <Avatar name={other?.name ?? "Member"} photoUrl={other?.photoUrl} size="sm" online />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold">{other?.name ?? "Member"}</p>
                        <span className="shrink-0 text-[10px] text-muted">{timeAgo(conversation.lastMessageAt ?? conversation.createdAt)}</span>
                      </div>
                      <p className="mt-0.5 truncate text-[10px] text-accent">@{other?.username ?? "member"} · {conversation.product?.title}</p>
                      <p className={`mt-1 truncate text-[10px] ${conversation.unreadCount ? "font-semibold text-[var(--app-text)]" : "text-muted"}`}>{snippet}</p>
                    </div>
                    {Boolean(conversation.unreadCount) && (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">{conversation.unreadCount}</span>
                    )}
                  </Link>
                  <div className="absolute right-2 top-2 hidden items-center gap-1 rounded-lg bg-[var(--app-surface)] p-0.5 shadow group-hover:flex">
                    <form action={toggleSettingAction}>
                      <input type="hidden" name="conversationId" value={conversation.id} />
                      <input type="hidden" name="key" value="pinned" />
                      <input type="hidden" name="value" value={conversation.settings?.pinned ? "0" : "1"} />
                      <button type="submit" aria-label="Pin" className={`p-1 ${conversation.settings?.pinned ? "text-accent" : "text-muted"}`}><Pin className="h-3.5 w-3.5" /></button>
                    </form>
                    <form action={toggleSettingAction}>
                      <input type="hidden" name="conversationId" value={conversation.id} />
                      <input type="hidden" name="key" value="archived" />
                      <input type="hidden" name="value" value={conversation.settings?.archived ? "0" : "1"} />
                      <button type="submit" aria-label="Archive" className="p-1 text-muted"><Archive className="h-3.5 w-3.5" /></button>
                    </form>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className={`${activeId ? "flex" : "hidden md:flex"} min-w-0 flex-1`}>{children}</div>
        {context}
      </div>
    </>
  );
}

export function ChatPlaceholder() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
      <p className="text-sm font-semibold">Pick a conversation</p>
      <p className="text-[11px] text-muted">Your chats about items will appear here.</p>
    </div>
  );
}
