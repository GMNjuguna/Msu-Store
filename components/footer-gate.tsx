"use client";

import { usePathname } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";

/** The footer is dropped inside chats so the conversation uses the full screen. */
export function FooterGate() {
  const pathname = usePathname();
  if (pathname === "/inbox" || pathname.startsWith("/inbox/")) return null;
  return <SiteFooter />;
}
