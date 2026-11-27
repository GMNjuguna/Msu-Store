"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ProductForm } from "@/components/product-form";
import { X } from "@/components/icons";

export function PostItemModal() {
  const router = useRouter();
  const [dismissed, setDismissed] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQuery(params.get("q") || "");
    setOpen(params.get("post") === "1");
    function onOpen() { setDismissed(false); setOpen(true); }
    window.addEventListener("open-post-modal", onOpen);
    return () => window.removeEventListener("open-post-modal", onOpen);
  }, []);

  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open || dismissed) return null;
  const close = () => {
    setDismissed(true);
    router.replace(query ? `/?q=${encodeURIComponent(query)}` : "/", { scroll: false });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" onClick={close}>
      <div className="card max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-b-none p-5 sm:rounded-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Post an item</h2>
            <p className="text-[11px] text-muted">Take a couple of photos and add a fair price.</p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="icon-btn"><X /></button>
        </div>
        <ProductForm />
      </div>
    </div>
  );
}
