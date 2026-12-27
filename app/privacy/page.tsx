import Link from "next/link";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6">
      <h1 className="text-2xl font-bold">Privacy Policy</h1>
      <p className="mt-1 text-[11px] text-muted">Last updated: December 2026</p>
      <div className="card mt-4 space-y-4 p-5 text-xs leading-relaxed">
        <p>
          Msu Store is a campus marketplace for students. We collect only what is needed to run it:
          your name, username, email, phone number, campus area, profile photo, listings, chats and
          verification details you choose to submit.
        </p>
        <p className="font-semibold">Why we ask for your details</p>
        <p>
          If you choose to verify your identity, you submit your phone number, student ID or Kenyan
          ID number and a photo of a document. These are used only to confirm that you are a real
          student and to reduce scams. The document is stored in a <strong>private</strong> area —
          it is never public, never shown to other users and never used for advertising.
          Verification is handled by Msu Store's verification process; we keep a hash of the ID
          number for matching and record every status change. You can track whether your details
          are pending, accepted or not accepted in your profile, and you receive notifications in
          the app and by email.
        </p>
        <p className="font-semibold">What is shared</p>
        <p>
          Your public profile (name, username, photo, campus area and reviews) and your active
          listings are visible to other users so they can browse and contact you. Your phone number,
          email and verification documents are not shown publicly. You can choose to share your phone
          number with a buyer or seller inside a chat.
        </p>
        <p className="font-semibold">Your rights under Kenyan law</p>
        <p>
          We handle personal data in line with the Kenyan Constitution (Article 31) and the Data
          Protection Act, 2019. You have the right to be informed, to access your data, to correct
          it, to object to processing, and to have it deleted. You may withdraw consent at any time.
          To exercise these rights, use <strong>Profile → Delete my account</strong> or contact us.
          You may also complain to the Office of the Data Protection Commissioner (ODPC) in Kenya.
          This summary is plain language, not legal advice.
        </p>
        <p className="font-semibold">Lawful disclosure</p>
        <p>
          Admins cannot browse your private chats. If a valid legal request is received (for example
          a Kenyan police case or court order), a Super Admin may export only the conversation
          identified in that request, with a case reference and reason permanently recorded in the
          audit log. We do not provide chat histories outside this lawful process.
        </p>
        <p className="font-semibold">Your choices</p>
        <p>
          Verification is optional, but unverified accounts may have limited trust. We do not sell
          personal information. Data is stored with Supabase using row-level security and private
          storage buckets. Browser notifications are off until you turn them on and grant permission.
          We keep data only while your account is active or as required for safety and legal records.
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
