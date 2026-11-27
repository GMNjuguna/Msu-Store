"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthModal } from "@/components/auth-provider";
import { MessageCircle, ShoppingCart } from "@/components/icons";

export function MobileTabs({ unreadCount = 0, loggedIn }: { unreadCount?: number; loggedIn: boolean }) {
  const pathname = usePathname();
  const { openAuth } = useAuthModal();
  // When a conversation is open on a phone, the chat fills the screen.
  if (/^\/inbox\/[^/]+/.test(pathname)) return null;
  const inInbox = pathname === "/inbox" || pathname.startsWith("/inbox/");
  const items = [
    { href: "/", label: "Marketplace", icon: ShoppingCart, on: !inInbox },
    { href: "/inbox", label: "Inbox & Chats", icon: MessageCircle, on: inInbox },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-[var(--app-border)] bg-[var(--app-surface)]/95 px-2 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
      {items.map(({ href, label, icon: Icon, on }) => (
        <Link
          key={href}
          href={href}
          onClick={(event) => {
            if (!loggedIn && href === "/inbox") {
              event.preventDefault();
              openAuth("login", { type: "inbox" });
            }
          }}
          className={`relative flex min-w-[7rem] flex-col items-center gap-0.5 rounded-lg py-1 ${on ? "text-accent" : "text-muted"}`}
        >
          <Icon className="h-5 w-5" />
          <span className="text-[10px] font-medium">{label}</span>
          {href === "/inbox" && unreadCount > 0 && (
            <span className="absolute right-5 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
