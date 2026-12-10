"use client";

import { useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Calendar, External, Flag, Info, Phone, ShieldCheck, Star, Tag } from "@/components/icons";
import {
  CampusVerifyDialog, MeetupDialog, OfferDialog, PhoneDialog, ReviewDialog,
} from "@/components/chat-dialogs";
import { SubmitButton } from "@/components/submit-button";
import { markDealDoneFormAction, releaseReservationAction } from "@/app/actions/chat";
import { blockUserAction, reportFormAction } from "@/app/actions/products";
import type { Deal, Meetup, MeetupSpot, Product, User } from "@/lib/types";

function icsDate(value: string): string {
  return new Date(value).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

export function ChatContext({
  conversationId, product, other, offers, meetups, deal, spots, phone,
}: {
  conversationId: string;
  product: { id: string; title: string; price: number; photo: string | null; condition: string; category: string; status: string };
  other: { id: string; name: string; username: string; photoUrl: string | null; location: string | null; createdAt: string; verifiedAt?: string | null; itemsSold?: number; averageRating?: number | null; reviewCount?: number };
  offers: Array<{ id: string; amount: number; status: string; expiresAt: string }>;
  meetups: Meetup[];
  deal: Deal | null;
  spots: MeetupSpot[];
  phone: string | null;
}) {
  const [dialog, setDialog] = useState<"offer" | "meetup" | "phone" | "review" | "verify" | null>(null);
  const confirmedMeetup = meetups.find((meetup) => meetup.status === "confirmed");
  const activeOffer = offers.find((offer) => offer.status === "pending");
  const spotName = confirmedMeetup?.spot?.name ?? confirmedMeetup?.customSpot ?? "Campus";

  function icsText(value: string): string {
    return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
  }

  function downloadIcs() {
    if (!confirmedMeetup) return;
    const start = new Date(confirmedMeetup.scheduledAt);
    const end = new Date(start.getTime() + 30 * 60_000);
    const ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Msu Store//Meetup//EN", "BEGIN:VEVENT",
      `UID:${confirmedMeetup.id}@msu-store`,
      `DTSTAMP:${icsDate(new Date().toISOString())}`,
      `DTSTART:${icsDate(confirmedMeetup.scheduledAt)}`,
      `DTEND:${icsDate(end.toISOString())}`,
      `SUMMARY:${icsText(`Meetup — ${product.title}`)}`,
      `LOCATION:${icsText(spotName)}`,
      "DESCRIPTION:Msu Store meetup. Meet in a public place and inspect the item before paying.",
      "END:VEVENT", "END:VCALENDAR",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "msu-store-meetup.ics";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <aside className="hidden w-72 shrink-0 flex-col overflow-y-auto border-l border-[var(--app-border)] p-4 lg:flex xl:w-80">
      <p className="mb-3 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted"><Info className="h-3.5 w-3.5" /> Current discussion</p>
      <div className="card p-3">
        <div className="flex gap-3">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-[var(--app-surface-2)]">
            {product.photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.photo} alt="" className="h-full w-full object-cover" />
            )}
          </div>
          <div className="min-w-0">
            <p className="line-clamp-2 text-xs font-semibold">{product.title}</p>
            <p className="mt-1 text-sm font-bold text-accent">KSh {product.price.toLocaleString("en-KE")}</p>
            <p className="mt-1 text-[10px] text-muted">{product.condition} · {product.category}</p>
            <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${product.status === "sold" ? "bg-[var(--app-surface-2)] text-muted" : "bg-[var(--accent-soft)] text-accent"}`}>
              {product.status === "sold" ? "Sold" : product.status === "reserved" ? "Reserved" : "Available"}
            </span>
          </div>
        </div>
        <Link href={`/products/${product.id}`} className="mt-3 flex items-center justify-center gap-1 text-[11px] font-semibold text-accent">
          View listing <External className="h-3.5 w-3.5" />
        </Link>
      </div>

      {confirmedMeetup && (
        <div className="card mt-3 border-accent/40 p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-accent"><Calendar className="h-3.5 w-3.5" /> Confirmed meetup</p>
          <p className="mt-2 text-xs font-semibold">{spotName}</p>
          <p className="mt-0.5 text-[11px] text-muted">{new Date(confirmedMeetup.scheduledAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>
          <button type="button" onClick={downloadIcs} className="btn btn-ghost btn-block mt-3 !py-1.5">Add to calendar</button>
        </div>
      )}

      {activeOffer && (
        <div className="card mt-3 p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted"><Tag className="h-3.5 w-3.5" /> Active offer</p>
          <p className="mt-2 text-sm font-bold text-accent">KSh {activeOffer.amount.toLocaleString("en-KE")}</p>
          <p className="mt-1 text-[10px] text-muted">Expires {new Date(activeOffer.expiresAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>
        </div>
      )}

      <p className="mb-2 mt-6 text-[10px] font-semibold uppercase tracking-wider text-muted">Quick actions</p>
      <div className="grid gap-2">
        <button type="button" onClick={() => setDialog("offer")} className="btn btn-primary btn-block !py-2">Make an Offer</button>
        <button type="button" onClick={() => setDialog("meetup")} className="btn btn-ghost btn-block !py-2"><Calendar className="h-4 w-4" /> Propose Meetup</button>
        <button type="button" onClick={() => setDialog("phone")} className="btn btn-ghost btn-block !py-2"><Phone className="h-4 w-4" /> Share my phone number</button>
        {deal && !deal.completedAt && (deal.buyerConfirmed || deal.sellerConfirmed) && (
          <form action={markDealDoneFormAction}>
            <input type="hidden" name="dealId" value={deal.id} />
            <input type="hidden" name="conversationId" value={conversationId} />
            <SubmitButton className="btn btn-ghost btn-block !py-2">Mark deal as done</SubmitButton>
          </form>
        )}
        {deal && !deal.reservationReleased && !deal.completedAt && product.status === "reserved" && (
          <form action={releaseReservationAction}>
            <input type="hidden" name="dealId" value={deal.id} />
            <input type="hidden" name="conversationId" value={conversationId} />
            <SubmitButton className="btn btn-ghost btn-block !py-2 !text-red-400">Release reservation</SubmitButton>
          </form>
        )}
        {deal?.completedAt && <button type="button" onClick={() => setDialog("review")} className="btn btn-ghost btn-block !py-2"><Star className="h-4 w-4" /> Leave a review</button>}
      </div>

      <p className="mb-2 mt-6 text-[10px] font-semibold uppercase tracking-wider text-muted">About {other.name}</p>
      <div className="card p-3">
        <div className="flex items-center gap-3">
          <Avatar name={other.name} photoUrl={other.photoUrl} online />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold">{other.name}</p>
            <p className="text-[10px] text-accent">@{other.username}</p>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-muted">{other.location || "Campus area not set"}</p>
        <p className="mt-1 text-[10px] text-muted">Member since {new Date(other.createdAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}</p>
        <p className="mt-1 text-[10px] text-muted">{other.itemsSold ?? 0} items sold</p>
        <p className="mt-1 text-[10px] text-muted">
          {other.reviewCount ? (
            <><Star className="inline h-3 w-3 text-accent" /> {(other.averageRating ?? 0).toFixed(1)} · {other.reviewCount} reviews</>
          ) : "No reviews yet"}
        </p>
        {other.verifiedAt ? (
          <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-green-400"><ShieldCheck className="h-3.5 w-3.5" /> Verified student</p>
        ) : (
          <button type="button" onClick={() => setDialog("verify")} className="mt-2 text-[11px] font-semibold text-accent">Verify campus email</button>
        )}
      </div>

      <div className="mt-6 space-y-2 border-t border-[var(--app-border)] pt-4">
        <form action={blockUserAction}>
          <input type="hidden" name="blockedId" value={other.id} />
          <button type="submit" className="text-[11px] text-muted hover:text-red-400">Block user</button>
        </form>
        <form action={reportFormAction}>
          <input type="hidden" name="targetType" value="user" />
          <input type="hidden" name="targetId" value={other.id} />
          <input type="hidden" name="conversationId" value={conversationId} />
          <input type="hidden" name="reason" value="Inappropriate chat behaviour" />
          <button type="submit" className="flex items-center gap-1 text-[11px] text-muted hover:text-red-400"><Flag className="h-3.5 w-3.5" /> Report user</button>
        </form>
      </div>

      {dialog === "offer" && <OfferDialog conversationId={conversationId} productId={product.id} price={product.price} onClose={() => setDialog(null)} />}
      {dialog === "meetup" && <MeetupDialog conversationId={conversationId} spots={spots} onClose={() => setDialog(null)} />}
      {dialog === "phone" && <PhoneDialog conversationId={conversationId} phone={phone ?? ""} onClose={() => setDialog(null)} />}
      {dialog === "review" && deal && <ReviewDialog dealId={deal.id} revieweeId={other.id} name={other.name} onClose={() => setDialog(null)} />}
      {dialog === "verify" && <CampusVerifyDialog onClose={() => setDialog(null)} />}
    </aside>
  );
}
