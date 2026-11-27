import type { Review } from "@/lib/types";

export function SellerReviews({
  averageRating, reviewCount, reviews,
}: {
  averageRating: number | null;
  reviewCount: number;
  reviews: Review[];
}) {
  return (
    <div className="border-t border-[var(--app-border)] pt-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Seller feedback</p>
        {reviewCount > 0 && (
          <p className="text-[11px] font-bold text-accent">
            ★ {averageRating ? averageRating.toFixed(1) : "—"} <span className="font-normal text-muted">({reviewCount})</span>
          </p>
        )}
      </div>
      {reviewCount === 0 ? (
        <p className="mt-2 text-[11px] text-muted">No completed-deal reviews yet.</p>
      ) : (
        <div className="mt-2 space-y-2">
          {reviews.slice(0, 3).map((review) => (
            <div key={review.id} className="rounded-lg bg-[var(--app-surface-2)] p-2">
              <p className="text-[11px] font-semibold text-accent">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</p>
              {review.comment && <p className="mt-1 text-[11px] leading-snug">{review.comment}</p>}
              <p className="mt-1 text-[9px] text-muted">Verified buyer · {new Date(review.createdAt).toLocaleDateString("en-GB")}</p>
            </div>
          ))}
          {reviewCount > 3 && <p className="text-[10px] text-muted">+ {reviewCount - 3} more reviews on the seller&apos;s profile.</p>}
        </div>
      )}
    </div>
  );
}
