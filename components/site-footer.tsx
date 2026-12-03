"use client";

import Link from "next/link";
import { LogoHorizontal } from "@/components/logo";
import { CheckCheck, Mail, MapPin, MessageCircle, Phone, ShieldCheck } from "@/components/icons";
import { InstallAppButton } from "@/components/install-app-button";
import { SUPPORT_EMAIL } from "@/lib/constants";

const REASONS = [
  { icon: ShieldCheck, text: "Verified campus students" },
  { icon: MessageCircle, text: "Chat with sellers before you meet" },
  { icon: MapPin, text: "Meet in safe, public campus spots" },
  { icon: CheckCheck, text: "Reviews from completed deals" },
];

const EXPLORE = [
  { label: "Marketplace", href: "/" },
  { label: "Post an item", href: "/?post=1" },
  { label: "My listings", href: "/my-listings" },
  { label: "Inbox & chats", href: "/inbox" },
  { label: "My profile", href: "/profile" },
];

export function SiteFooter() {
  const whatsapp = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const channel = process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL || "";

  return (
    <footer className="mt-8 border-t border-[var(--app-border)] bg-[var(--app-surface)] pb-20 md:pb-0">
      <div className="mx-auto max-w-[1600px] px-4 py-8 md:px-6 md:py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" aria-label="Msu Store home" className="inline-flex">
              <LogoHorizontal size={30} />
            </Link>
            <p className="mt-3 max-w-xs text-[11px] leading-relaxed text-muted">
              Maseno&apos;s trusted campus marketplace. Buy and sell with students nearby, chat
              safely, and meet in public places across campus.
            </p>
            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp}?text=${encodeURIComponent("Hi Msu Store, I need help with an item.")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex items-center gap-2 text-[11px] font-semibold hover:text-accent"
              >
                <Phone className="h-3.5 w-3.5 text-accent" /> WhatsApp: +{whatsapp}
              </a>
            )}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="mt-2 flex items-center gap-2 text-[11px] font-semibold hover:text-accent"
            >
              <Mail className="h-3.5 w-3.5 text-accent" /> {SUPPORT_EMAIL}
            </a>
          </div>

          <div className="hidden sm:block">
            <h2 className="text-[10px] font-bold uppercase tracking-wider">Explore Msu Store</h2>
            <ul className="mt-3 space-y-2">
              {EXPLORE.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-[11px] text-muted hover:text-accent">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="hidden sm:block">
            <h2 className="text-[10px] font-bold uppercase tracking-wider">Why Msu Store</h2>
            <ul className="mt-3 space-y-2">
              {REASONS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-2 text-[11px] text-muted">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-accent" /> {text}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-wider">Stay connected</h2>
            {channel ? (
              <a
                href={channel}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-accent px-3 py-2 text-[11px] font-bold text-white transition hover:bg-[var(--accent-hover)]"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Join our Msu Channel
              </a>
            ) : null}
            <div className="mt-3">
              <InstallAppButton />
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-muted">
              Safety first: meet sellers in public campus spots and check items before paying.
            </p>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("open-support-modal"))}
              className="mt-3 flex items-center gap-2 text-[11px] font-semibold hover:text-accent"
            >
              <MessageCircle className="h-3.5 w-3.5 text-accent" /> Contact support
            </button>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--app-border)] pt-4">
          <p className="text-[10px] text-muted">
            © {new Date().getFullYear()} Msu Store. All rights reserved. Built for Maseno students.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-[10px] text-muted">
            <button type="button" onClick={() => window.dispatchEvent(new Event("open-support-modal"))} className="hover:text-accent">Help Center</button>
            <Link href="/privacy" className="hover:text-accent">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-accent">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
