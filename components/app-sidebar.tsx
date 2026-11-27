"use client";

import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/sidebar";

export function AppSidebar() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;
  return <Sidebar loggedIn />;
}
