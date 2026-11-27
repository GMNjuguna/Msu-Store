"use client";

import { useAuthModal } from "@/components/auth-provider";

export function PostItemButton({ loggedIn }: { loggedIn: boolean }) {
  const { openAuth } = useAuthModal();
  return (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => {
        if (loggedIn) window.dispatchEvent(new Event("open-post-modal"));
        else openAuth("login", { type: "post" });
      }}
    >
      + Post Item
    </button>
  );
}
