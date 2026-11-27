"use client";

import { useRef, useState } from "react";

export function ConfirmButton({
  formAction, children, className, message,
}: {
  formAction: (formData: FormData) => Promise<void>;
  children: React.ReactNode;
  className: string;
  message: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  if (confirming) {
    return (
      <div className="rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-2">
        <p className="text-[10px] font-semibold">{message}</p>
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={() => setConfirming(false)} className="btn btn-ghost !py-1 !text-[10px]">Cancel</button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              const form = buttonRef.current?.closest("form");
              if (!form) return;
              setBusy(true);
              try { await formAction(new FormData(form)); setConfirming(false); }
              finally { setBusy(false); }
            }}
            className={className}
          >
            {busy ? "Working…" : "Confirm"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button ref={buttonRef} type="button" className={className} onClick={() => setConfirming(true)}>
      {children}
    </button>
  );
}
