import Link from "next/link";

export const metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6">
      <h1 className="text-2xl font-bold">Terms of Service</h1>
      <p className="mt-1 text-[11px] text-muted">Last updated: November 2026</p>
      <div className="card mt-4 space-y-4 p-5 text-xs leading-relaxed">
        <p>
          Msu Store connects students who want to buy and sell items on campus. By creating an
          account you agree to use your real identity, post accurate item details, and treat other
          members respectfully. You must accept these terms when you sign up.
        </p>
        <p className="font-semibold">Account verification</p>
        <p>
          You may be asked to verify a phone number with a one-time code and to submit an ID document
          to confirm your identity. Documents are used only for verification, are kept private, and
          are never shared with other users. The super admin can view the document and the details
          you entered for manual verification. Providing false details or someone else&apos;s document
          may lead to rejection, suspension or a ban. Super admins can access verification data for
          legitimate moderation and audit purposes. You may delete your account at any time from
          your profile page. Meetings and payments are your own responsibility — meet in public and
          never send money in advance.
        </p>
        <p className="font-semibold">Marketplace rules</p>
        <p>
          Prohibited items, misleading listings, harassment and scams may be removed and can lead to a
          warning, suspension or ban. Moderators keep an audit record of actions taken. Reviews can
          only be left after a completed deal and must reflect a real experience.
        </p>
        <p className="font-semibold">Meetings and payments</p>
        <p>
          Meet in public places and inspect items before paying. Msu Store provides the marketplace
          and chat tools but does not handle payments or guarantee private arrangements between
          users. Report problems from the item page or chat so we can review them.
        </p>
        <p>
          Questions? Use the Contact support button or email{" "}
          <a className="text-accent underline" href="mailto:masenostore@gmail.com">masenostore@gmail.com</a>.
        </p>
        <Link href="/" className="btn btn-ghost mt-2">Back to Marketplace</Link>
      </div>
    </div>
  );
}
