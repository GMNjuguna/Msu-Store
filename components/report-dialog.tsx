"use client";

import { useEffect, useActionState, useState } from "react";
import { reportAction } from "@/app/actions/products";
import { SubmitButton } from "@/components/submit-button";
import { Flag } from "@/components/icons";
import { REPORT_REASONS } from "@/lib/constants";
import type { ActionState } from "@/lib/types";

export function ReportDialog({
  targetType, targetId, label = "Report", conversationId,
}: {
  targetType: "product" | "user";
  targetId: string;
  label?: string;
  conversationId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<ActionState, FormData>(reportAction, {});
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) { if (event.key === "Escape") setOpen(false); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1 whitespace-nowrap text-[11px] text-muted hover:text-red-400"><Flag className="h-3.5 w-3.5" /> {label}</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center" onClick={() => setOpen(false)}>
          <div className="card w-full max-w-sm rounded-b-none p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold">Report this {targetType === "user" ? "member" : "item"}</h3>
              <button type="button" onClick={() => setOpen(false)} className="text-muted" aria-label="Close">✕</button>
            </div>
            {state.ok ? (
              <div>
                <p className="form-ok">Thanks — a real person will take a look.</p>
                <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-block mt-3">Close</button>
              </div>
            ) : (
              <form action={action} className="space-y-3">
                <input type="hidden" name="targetType" value={targetType} />
                <input type="hidden" name="conversationId" value={conversationId ?? ""} />
                <input type="hidden" name="targetId" value={targetId} />
                {state.error && <p className="form-error" role="alert">{state.error}</p>}
                <select name="reason" className="field" required defaultValue="">
                  <option value="" disabled>Choose a reason</option>
                  {REPORT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <textarea name="details" className="field" maxLength={1000} placeholder="Anything else? (optional)" />
                <SubmitButton pendingText="Sending…">Send report</SubmitButton>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
