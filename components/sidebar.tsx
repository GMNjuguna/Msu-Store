"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthModal } from "@/components/auth-provider";
import { MessageCircle, ShoppingCart } from "@/components/icons";

export function Sidebar({ loggedIn }: { loggedIn: boolean }) {
  const { openAuth } = useAuthModal();
  const pathname = usePathname();
  const active = (prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);
  const items = [
    { href: "/", label: "Marketplace", icon: ShoppingCart, on: active("/") && !active("/inbox") },
    { href: "/inbox", label: "Inbox & Chats", icon: MessageCircle, on: active("/inbox") },
  ];

  return (
    <nav className="flex h-full flex-col gap-1 p-2" aria-label="Sections">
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
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
            on ? "bg-[var(--app-surface-2)] text-accent" : "text-muted hover:bg-[var(--app-surface-2)] hover:text-accent"
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
