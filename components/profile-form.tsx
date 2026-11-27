"use client";

import { useActionState } from "react";
import { updateProfileAction } from "@/app/actions/auth";
import { PhotoUploader } from "@/components/photo-uploader";
import { SubmitButton } from "@/components/submit-button";
import type { ActionState, User } from "@/lib/types";

export function ProfileForm({ user }: { user: User }) {
  const [state, formAction] = useActionState<ActionState, FormData>(updateProfileAction, {});
  return (
    <form action={formAction} className="space-y-4">
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.ok && <p className="form-ok">Saved. Thanks!</p>}

      <PhotoUploader name="photoUrl" single max={1} initial={user.photoUrl ? [user.photoUrl] : []} label="Profile photo" hint="A real photo helps people recognise you when you meet." />

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="profile-name">Name</label>
          <input id="profile-name" name="name" className="field" defaultValue={user.name} required />
        </div>
        <div>
          <label className="label" htmlFor="profile-username">Username</label>
          <input id="profile-username" name="username" className="field" defaultValue={user.username} required minLength={3} maxLength={20} />
        </div>
        <div>
          <label className="label" htmlFor="profile-phone">Phone <span className="text-muted">(optional)</span></label>
          <input id="profile-phone" name="phone" className="field" defaultValue={user.phone ?? ""} placeholder="07..." />
        </div>
        <div>
          <label className="label" htmlFor="profile-location">Campus / hostel / area</label>
          <input id="profile-location" name="location" className="field" defaultValue={user.location ?? ""} placeholder="e.g. Maseno University" />
        </div>
      </div>
      <SubmitButton>Save changes</SubmitButton>
    </form>
  );
}
