import { Avatar } from "@/components/avatar";
import { ChangePassword } from "@/components/change-password";
import { DeleteAccount } from "@/components/delete-account";
import { MfaSetup } from "@/components/mfa-setup";
import { NotificationSettings } from "@/components/notification-settings";
import { PageHeader } from "@/components/page-header";
import { ProfileForm } from "@/components/profile-form";
import { VerificationPanel } from "@/components/verification-panel";
import { requireUser } from "@/lib/auth";
import { itemCount, listReviews } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { getMyVerification } from "@/lib/verification";

export const metadata = { title: "My Profile" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ mfa?: string }> }) {
  const user = await requireUser("/profile");
  const { mfa } = await searchParams;
  const showMfa = mfa === "1" || user.role === "admin" || user.role === "super_admin";
  const [count, reviews, verification] = await Promise.all([
    itemCount(user.id), listReviews(user.id), getMyVerification(),
  ]);
  return (
    <>
      <PageHeader title="My Profile" subtitle="How other members see you." />
      <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6">
        <div className="card flex items-center gap-3 p-4">
          <Avatar name={user.name} photoUrl={user.photoUrl} size="lg" online />
          <div className="min-w-0">
            <p className="truncate font-bold">{user.name}</p>
            <p className="text-xs text-muted">@{user.username}</p>
            <p className="mt-1 text-[11px] text-muted">
              Joined {shortDate(user.createdAt)} · {count} {count === 1 ? "item" : "items"} posted
            </p>
          </div>
        </div>
        <div className="card p-5">
          <ProfileForm user={user} />
        </div>
        <NotificationSettings initialEnabled={Boolean(user.notificationsEnabled)} />
        <VerificationPanel state={verification} />
        <ChangePassword name={user.name} />
        <DeleteAccount />
        {showMfa && (
          <>
            {mfa === "1" && <p className="form-error">Enable two-factor authentication before opening the admin area.</p>}
            <MfaSetup />
          </>
        )}
        <div className="card p-5">
          <h2 className="mb-3 text-lg font-semibold">Reviews</h2>
          {reviews.length === 0 ? (
            <p className="text-[11px] text-muted">No reviews yet.</p>
          ) : (
            <div className="space-y-3">
              {reviews.map((review) => (
                <div key={review.id} className="border-b border-[var(--app-border)] pb-3 last:border-0">
                  <p className="text-xs font-semibold text-accent">{"★".repeat(review.rating)}</p>
                  <p className="mt-1 text-[11px]">{review.comment || "No comment"}</p>
                  <p className="mt-1 text-[10px] text-muted">{new Date(review.createdAt).toLocaleDateString("en-GB")}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
