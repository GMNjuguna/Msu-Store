"use client";

import { useEffect, useState } from "react";
import { X } from "@/components/icons";

export function AdminGuide() {
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(localStorage.getItem("msu-store-admin-guide") !== "1"); }, []);
  if (!show) return null;
  return (
    <div className="mb-5 flex items-start gap-3 rounded-xl border border-accent/30 bg-[var(--accent-soft)] p-4 text-[11px]">
      <div className="flex-1">
        <p className="font-bold">Welcome to the Admin Panel</p>
        <p className="mt-1">Use the sections on the left to review reports, moderate content and users, and answer support messages. Every action is recorded in the audit log. Super admins also manage other admins and site settings.</p>
      </div>
      <button type="button" aria-label="Dismiss guide" onClick={() => { localStorage.setItem("msu-store-admin-guide", "1"); setShow(false); }}><X className="h-4 w-4" /></button>
    </div>
  );
}
