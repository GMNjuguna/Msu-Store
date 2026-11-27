import Link from "next/link";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6">
      <h1 className="text-2xl font-bold">Privacy Policy</h1>
      <p className="mt-1 text-[11px] text-muted">Last updated: November 2026</p>
      <div className="card mt-4 space-y-4 p-5 text-xs leading-relaxed">
        <p>
          Msu Store is a campus marketplace for students. We collect only what is needed to run it:
          your name, username, email, phone number, campus area, profile photo, listings, chats and
          verification documents you choose to submit.
        </p>
        <p className="font-semibold">Why we ask for your phone number and ID</p>
        <p>
          Your phone number is verified with a one-time code sent to WhatsApp so other students can
          trust who they are dealing with. If you choose to verify your identity, you submit a photo
          of an ID document and the details on it. The document is stored in a <strong>private</strong>{" "}
          area: it is never public, never shown to other users, and is never used for advertising.
          The system stores a hashed version of the ID number for matching. An authorised super
          admin can view the document and the details you submitted in order to verify them; every
          review is recorded in an audit log.
        </p>
        <p className="font-semibold">What is shared</p>
        <p>
          Your public profile (name, username, photo, campus area and reviews) and your active
          listings are visible to other users so they can browse and contact you. Your phone number,
          email and ID document are not shown publicly. You can choose to share your phone number
          with a buyer or seller inside a chat using the “Share my phone number” action.
        </p>
        <p className="font-semibold">Your choices</p>
        <p>
          Verification is optional, but some actions may require it. You may request removal of your
          data at any time. We do not sell personal information. Data is stored with Supabase with
          row-level security and private storage buckets. Browser notifications are off until you
          turn them on and grant permission.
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
