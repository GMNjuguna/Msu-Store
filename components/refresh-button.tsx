"use client";

import { useRouter } from "next/navigation";
import { RefreshCw } from "@/components/icons";

export function RefreshButton() {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.refresh()} aria-label="Refresh marketplace" className="icon-btn">
      <RefreshCw />
    </button>
  );
}
