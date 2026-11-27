"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOutAction } from "@/app/actions/auth";
import { markNotificationReadAction } from "@/app/actions/chat";
import { Avatar } from "@/components/avatar";
import { useAuthModal } from "@/components/auth-provider";
import { LogoHorizontal } from "@/components/logo";
import { Bell, ChevronDown, HelpCircle, LogIn, LogOut, MessageCircle, Search, ShieldCheck, ShoppingCart, User, UserPlus, X } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { timeAgo } from "@/lib/format";
import type { AppNotification, Viewer } from "@/lib/types";

const SEASON_MARK: Record<string, string> = { valentines: "💝", easter: "🐣", newyear: "🎉", generic: "✨" };

export function TopBar({ viewer, unreadCount = 0, notifications = [], season }: { viewer: Viewer | null; unreadCount?: number; notifications?: AppNotification[]; season?: string }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const { openAuth } = useAuthModal();
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [hasNotifications, setHasNotifications] = useState(notifications.some((item) => !item.readAt));
  const timer = useRef<number | null>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q") ?? "";
    setQuery(q);
  }, []);

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  useEffect(() => {
    function onDown(event: MouseEvent) {
      const target = event.target as Node;
      if (!notificationsRef.current?.contains(target)) setNotificationsOpen(false);
      if (!accountRef.current?.contains(target)) setMenuOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") { setNotificationsOpen(false); setMenuOpen(false); }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  function onSearch(value: string) {
    setQuery(value);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      if (value.trim()) params.set("q", value.trim());
      else params.delete("q");
      params.delete("post");
      const query = params.toString();
      // Non-blocking navigation: typing stays instant while results stream in.
      startTransition(() => router.replace(query ? `/?${query}` : "/", { scroll: false }));
    }, 250);
  }

  const handle = viewer ? `@${viewer.username}` : "Guest";

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--app-border)] bg-[var(--app-surface)]/95 backdrop-blur">
      <div className="mx-auto flex min-h-[60px] max-w-[1600px] flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 sm:h-14 sm:min-h-14 sm:flex-nowrap sm:gap-4 sm:py-0 md:px-6">
        <Link href="/" className="relative flex shrink-0 items-center" onClick={() => setQuery("")} aria-label="Msu Store — Marketplace home">
          {season === "christmas" ? <span className="santa-hat" aria-hidden /> : season ? <span className="season-logo-mark" aria-hidden>{SEASON_MARK[season] || "✨"}</span> : null}
          <LogoHorizontal size={28} />
        </Link>

        <div className="relative order-3 mx-auto w-full max-w-md flex-1 sm:order-none">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={query}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search items, e.g. mattress, laptop..."
            aria-label="Search items"
            className="w-full rounded-full border border-[var(--app-border)] bg-[var(--app-surface-2)] py-1.5 pl-9 pr-8 text-xs text-[var(--app-text)] outline-none placeholder:text-muted focus:border-accent md:py-2 md:text-[13px]"
          />
          {query && (
            <button type="button" onClick={() => onSearch("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-accent">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5 md:gap-2">
          <ThemeToggle />
          <button type="button" onClick={() => window.dispatchEvent(new Event("open-support-modal"))} className="icon-btn" aria-label="Support" title="Support"><HelpCircle /></button>

          {viewer && <div ref={notificationsRef} className="relative">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => { setNotificationsOpen((v) => !v); setMenuOpen(false); }}
              className="icon-btn relative"
            >
              <Bell />
              {hasNotifications && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full border border-[var(--app-surface)] bg-accent" />}
            </button>
            {notificationsOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-3 shadow-2xl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider">Notifications</span>
                  <button type="button" onClick={() => setHasNotifications(false)} className="text-[10px] text-accent hover:underline">Mark all read</button>
                </div>
                {notifications.length === 0 ? (
                  <p className="rounded-lg bg-[var(--app-surface-2)] p-2 text-[11px] text-muted">Nothing new yet.</p>
                ) : (
                  <div className="max-h-72 space-y-1 overflow-y-auto">
                    {notifications.map((notification) => (
                      <form key={notification.id} action={markNotificationReadAction} className="rounded-lg bg-[var(--app-surface-2)] p-2">
                        <input type="hidden" name="id" value={notification.id} />
                        <button type="submit" className="w-full text-left">
                          <span className="block text-[11px] font-semibold">{notification.title}</span>
                          <span className="block truncate text-[10px] text-muted">{notification.body || "Open your inbox for details."}</span>
                          <span className="mt-0.5 block text-[9px] text-muted">{timeAgo(notification.createdAt)}</span>
                        </button>
                      </form>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>}

          {viewer && <Link
            href="/inbox"
            aria-label="Inbox and chats"
            className="icon-btn relative"
          >
            <MessageCircle />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Link>}

          <div ref={accountRef} className="relative" onMouseLeave={() => setMenuOpen(false)}>
            <button
              type="button"
              onClick={() => { setMenuOpen((v) => !v); setNotificationsOpen(false); }}
              aria-label="Account menu"
              aria-expanded={menuOpen}
              className="flex items-center gap-1 rounded-lg p-1 hover:bg-[var(--app-surface-2)]"
            >
              <Avatar name={viewer?.name ?? "Guest"} photoUrl={viewer?.photoUrl} online={Boolean(viewer)} />
              <span className="hidden text-xs text-muted lg:block">{handle}</span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-muted lg:block" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-full z-50 w-48 pt-2">
                <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] py-1.5 shadow-2xl">
                  <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">{viewer ? handle : "Welcome"}</div>
                  {viewer ? (
                    <>
                      <Link href="/profile" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-[var(--app-surface-2)] hover:text-accent"><User className="h-3.5 w-3.5" /> My Profile</Link>
                      <Link href="/my-listings" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-[var(--app-surface-2)] hover:text-accent"><ShoppingCart className="h-3.5 w-3.5" /> My Listings</Link>
                      {(viewer?.role === "admin" || viewer?.role === "super_admin") && (
                        <Link href="/admin" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-[var(--app-surface-2)] hover:text-accent"><ShieldCheck className="h-3.5 w-3.5" /> Admin Panel</Link>
                      )}
                      <div className="my-1 border-t border-[var(--app-border)]" />
                      <form action={signOutAction}>
                        <button type="submit" className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-accent hover:bg-[var(--app-surface-2)]"><LogOut className="h-3.5 w-3.5" /> Log out</button>
                      </form>
                    </>
                  ) : (
                    <>
                      <Link href="/login" data-auth-open="login" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-[var(--app-surface-2)] hover:text-accent"><LogIn className="h-3.5 w-3.5" /> Log in</Link>
                      <Link href="/signup" data-auth-open="signup" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 text-xs text-accent hover:bg-[var(--app-surface-2)]"><UserPlus className="h-3.5 w-3.5" /> Sign up</Link>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
