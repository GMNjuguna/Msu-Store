"use client";

import { useActionState, useState } from "react";
import { changePasswordAction } from "@/app/actions/auth";
import { PasswordField } from "@/components/password-field";
import { SubmitButton } from "@/components/submit-button";
import type { ActionState } from "@/lib/types";

export function ChangePassword({ name }: { name: string }) {
  const [state, action] = useActionState<ActionState, FormData>(changePasswordAction, {});
  const [newPassword, setNewPassword] = useState("");
  return (
    <section className="card p-5">
      <h2 className="text-sm font-bold">Change password</h2>
      <p className="mt-1 text-[11px] text-muted">Use a strong password you don&apos;t use elsewhere.</p>
      <form action={action} className="mt-3 space-y-2">
        <div>
          <label className="label" htmlFor="current-password">Current password</label>
          <input id="current-password" name="currentPassword" type="password" className="field" autoComplete="current-password" required />
        </div>
        <PasswordField
          id="new-password" name="password" label="New password" placeholder="At least 12 characters"
          autoComplete="new-password" value={newPassword}
          onChange={setNewPassword} context={{ name }}
        />
        <div>
          <label className="label" htmlFor="confirm-new-password">Confirm new password</label>
          <input id="confirm-new-password" name="confirmPassword" type="password" className="field" autoComplete="new-password" required />
        </div>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        {state.ok && <p className="form-ok">{state.message}</p>}
        <SubmitButton pendingText="Saving…" className="btn btn-primary !py-1.5">Update password</SubmitButton>
      </form>
    </section>
  );
}
