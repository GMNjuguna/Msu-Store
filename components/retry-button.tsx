"use client";

import { useRouter } from "next/navigation";
import { RefreshCw } from "@/components/icons";

export function RetryButton() {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.refresh()} className="btn btn-primary mt-4">
      <RefreshCw className="h-4 w-4" /> Retry
    </button>
  );
}
