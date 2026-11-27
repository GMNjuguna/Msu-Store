"use client";

import { useActionState, useState } from "react";
import {
  counterOfferAction, makeOfferAction, makeReviewAction, proposeMeetupAction,
  requestCampusCodeAction, sharePhoneAction, verifyCampusCodeAction,
} from "@/app/actions/chat";
import { SubmitButton } from "@/components/submit-button";
import { X } from "@/components/icons";
import type { ActionState, MeetupSpot } from "@/lib/types";

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div className="card max-h-[90vh] w-full max-w-md overflow-y-auto p-5" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="icon-btn"><X /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function OfferDialog({
  conversationId, productId, price, onClose,
}: {
  conversationId: string; productId: string; price: number; onClose: () => void;
}) {
  const [state, action] = useActionState<ActionState, FormData>(makeOfferAction, {});
  const [amount, setAmount] = useState("");
  const value = Number(amount);
  const low = value > 0 && value < price * 0.4;
  return (
    <Dialog title="Make an offer" onClose={onClose}>
      <form action={action} className="space-y-3">
        <input type="hidden" name="conversationId" value={conversationId} />
        <input type="hidden" name="productId" value={productId} />
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        <p className="text-[11px] text-muted">Listing price: KSh {price.toLocaleString("en-KE")}</p>
        <div>
          <label className="label" htmlFor="offer-amount">Your offer (KSh)</label>
          <input id="offer-amount" name="amount" type="number" min="1" max={price} className="field" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </div>
        {low && <p className="rounded-lg bg-[var(--accent-soft)] p-2 text-[11px] text-accent">That is quite a bit below the asking price. The seller may decline — a friendly note helps.</p>}
        <div>
          <label className="label" htmlFor="offer-note">Note <span className="text-muted">(optional)</span></label>
          <textarea id="offer-note" name="note" className="field" maxLength={500} placeholder="When can you pay and collect?" />
        </div>
        <SubmitButton pendingText="Sending…">Send offer</SubmitButton>
      </form>
    </Dialog>
  );
}

export function CounterDialog({
  offerId, conversationId, onClose,
}: {
  offerId: string; conversationId: string; onClose: () => void;
}) {
  const [state, action] = useActionState<ActionState, FormData>(counterOfferAction, {});
  return (
    <Dialog title="Counter offer" onClose={onClose}>
      <form action={action} className="space-y-3">
        <input type="hidden" name="offerId" value={offerId} />
        <input type="hidden" name="conversationId" value={conversationId} />
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        <div>
          <label className="label" htmlFor="counter-amount">New amount (KSh)</label>
          <input id="counter-amount" name="amount" type="number" min="1" className="field" required />
        </div>
        <textarea name="note" className="field" maxLength={500} placeholder="Add a short note (optional)" />
        <SubmitButton pendingText="Sending…">Send counter</SubmitButton>
      </form>
    </Dialog>
  );
}

export function MeetupDialog({
  conversationId, spots, onClose,
}: {
  conversationId: string; spots: MeetupSpot[]; onClose: () => void;
}) {
  const [state, action] = useActionState<ActionState, FormData>(proposeMeetupAction, {});
  const [custom, setCustom] = useState("");
  return (
    <Dialog title="Propose a meetup" onClose={onClose}>
      <form action={action} className="space-y-3">
        <input type="hidden" name="conversationId" value={conversationId} />
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        <div>
          <label className="label" htmlFor="meetup-spot">Public campus spot</label>
          <select id="meetup-spot" name="spotId" className="field" defaultValue="" onChange={(e) => setCustom(e.target.value === "__custom__" ? "custom" : "")}>
            <option value="">Choose a busy, public place</option>
            {spots.map((spot) => <option key={spot.id} value={spot.id}>{spot.name} — {spot.description}</option>)}
            <option value="__custom__">Somewhere else…</option>
          </select>
        </div>
        {custom && (
          <div>
            <label className="label" htmlFor="custom-spot">Where exactly?</label>
            <input id="custom-spot" name="customSpot" className="field" placeholder="e.g. Outside the library" required />
            <p className="mt-1 text-[11px] text-accent">Please choose a public place with people around.</p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="meetup-date">Date</label>
            <input id="meetup-date" name="date" type="date" className="field" required />
          </div>
          <div>
            <label className="label" htmlFor="meetup-time">Time</label>
            <input id="meetup-time" name="time" type="time" className="field" required />
          </div>
        </div>
        <SubmitButton pendingText="Sending…">Propose meetup</SubmitButton>
      </form>
    </Dialog>
  );
}

export function ReviewDialog({
  dealId, revieweeId, name, onClose,
}: {
  dealId: string; revieweeId: string; name: string; onClose: () => void;
}) {
  const [state, action] = useActionState<ActionState, FormData>(makeReviewAction, {});
  const [rating, setRating] = useState(5);
  return (
    <Dialog title={`Review ${name}`} onClose={onClose}>
      <form action={action} className="space-y-3">
        <input type="hidden" name="dealId" value={dealId} />
        <input type="hidden" name="revieweeId" value={revieweeId} />
        <input type="hidden" name="rating" value={rating} />
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button key={value} type="button" onClick={() => setRating(value)} aria-label={`${value} stars`} className={`text-2xl ${value <= rating ? "text-accent" : "text-muted"}`}>★</button>
          ))}
        </div>
        <textarea name="comment" className="field" maxLength={500} placeholder="How was the meetup and the item?" />
        <SubmitButton pendingText="Posting…">Post review</SubmitButton>
      </form>
    </Dialog>
  );
}

export function PhoneDialog({
  conversationId, phone, onClose,
}: {
  conversationId: string; phone: string; onClose: () => void;
}) {
  return (
    <Dialog title="Share your number" onClose={onClose}>
      <form action={sharePhoneAction} className="space-y-3">
        <input type="hidden" name="conversationId" value={conversationId} />
        <p className="text-[11px] text-muted">Your number is only sent to this conversation, as a message you choose to send.</p>
        <input name="phone" className="field" defaultValue={phone} placeholder="07..." required />
        <SubmitButton pendingText="Sharing…">Send my number</SubmitButton>
      </form>
    </Dialog>
  );
}

export function CampusVerifyDialog({ onClose }: { onClose: () => void }) {
  const [requestState, requestAction] = useActionState<ActionState, FormData>(requestCampusCodeAction, {});
  const [verifyState, verifyAction] = useActionState<ActionState, FormData>(verifyCampusCodeAction, {});
  const [sent, setSent] = useState(false);
  return (
    <Dialog title="Verify with campus email" onClose={onClose}>
      {!sent ? (
        <form action={requestAction} className="space-y-3" onSubmit={() => setSent(true)}>
          {requestState.error && <p className="form-error" role="alert">{requestState.error}</p>}
          <p className="text-[11px] text-muted">Use your school email. The Verified badge is only shown after the code is confirmed.</p>
          <input name="email" type="email" className="field" placeholder="you@maseno.ac.ke" required />
          <SubmitButton pendingText="Sending…">Send code</SubmitButton>
        </form>
      ) : (
        <form action={verifyAction} className="space-y-3">
          {verifyState.error && <p className="form-error" role="alert">{verifyState.error}</p>}
          {verifyState.ok && <p className="form-ok">Verified. Thanks!</p>}
          <input name="code" inputMode="numeric" maxLength={6} className="field text-center text-lg tracking-widest" placeholder="000000" required />
          <SubmitButton pendingText="Checking…">Verify</SubmitButton>
        </form>
      )}
    </Dialog>
  );
}
