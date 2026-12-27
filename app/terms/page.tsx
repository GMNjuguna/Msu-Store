import Link from "next/link";

export const metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6">
      <h1 className="text-2xl font-bold">Terms of Service</h1>
      <p className="mt-1 text-[11px] text-muted">Last updated: December 2026</p>
      <div className="card mt-4 space-y-4 p-5 text-xs leading-relaxed">
        <p>
          Msu Store connects students who want to buy and sell items on campus. By creating an
          account you agree to these terms. They are governed by the laws of the Republic of Kenya.
          This is a plain-language summary, not legal advice.
        </p>

        <p className="font-semibold">1. Who may use Msu Store</p>
        <p>
          You must be a student or a member of the campus community, use your real name, and provide
          accurate details. You must be 18 or older, or have guardian consent where the law requires
          it. One person may not operate multiple accounts to evade moderation.
        </p>

        <p className="font-semibold">2. Verification and your documents</p>
        <p>
          You may be asked to verify your identity with a phone number, student ID or Kenyan ID and
          a document photo. Documents are used only for verification, are kept private, and are never
          shown to other users. Verification is handled by Msu Store, and you can track whether
          your credentials are pending, accepted or not accepted in your profile. You will receive
          the outcome in the app, by push notification and by email. If your documents do not comply
          with these rules, your active listings may be withdrawn until verification is completed.
        </p>

        <p className="font-semibold">3. Prohibited items and conduct</p>
        <p>
          Do not list illegal items, drugs, weapons, counterfeit goods, stolen property, regulated
          medicines, live animals, or anything that infringes another person&apos;s rights. Do not
          impersonate others, harass members, post misleading photos or prices, or arrange scams.
          We may hide or remove listings, suspend or ban accounts, and keep an audit record.
        </p>

        <p className="font-semibold">4. Meetings and payments</p>
        <p>
          Msu Store provides the marketplace and chat tools but does not hold money, process
          payments, or guarantee private arrangements between users. Meet in public campus places,
          inspect items before paying, and never send money in advance. You are responsible for your
          own transactions. Where a posting fee is introduced, it will be charged only under the
          rules published in the app and never for items below the stated free threshold.
        </p>

        <p className="font-semibold">5. Your consumer rights</p>
        <p>
          Under Kenya&apos;s Consumer Protection Act, you have the right to accurate information,
          fair treatment, and to be protected from unfair or misleading trade practices. Sellers
          must describe items honestly. If you have a dispute, contact us through the app first; you
          may also seek redress from the relevant Kenyan authority.
        </p>

        <p className="font-semibold">6. Your data and privacy</p>
        <p>
          We handle personal data in line with Article 31 of the Constitution of Kenya and the Data
          Protection Act, 2019. You have rights to be informed, to access, to correct, to object,
          and to deletion. See our Privacy Policy. You may complain to the Office of the Data
          Protection Commissioner (ODPC) in Kenya. Private chats are not routinely reviewed by
          admins. Where we receive a valid legal request (such as a police case or court order), a
          Super Admin may disclose the specific conversation covered by that request, with the case
          reference, reason and admin identity permanently recorded in our audit log.
        </p>

        <p className="font-semibold">7. Reviews and intellectual property</p>
        <p>
          Reviews may only be left after a completed deal and must be honest. Product photos and
          text remain yours, but you give Msu Store permission to display them to other users so
          the marketplace can work. Do not upload content you do not own.
        </p>

        <p className="font-semibold">8. Changes and contact</p>
        <p>
          We may update these terms as the service grows. Continued use means you accept updates.
          Questions? Use Contact support or email{" "}
          <a className="text-accent underline" href="mailto:masenostore@gmail.com">masenostore@gmail.com</a>.
        </p>
        <Link href="/" className="btn btn-ghost mt-2">Back to Marketplace</Link>
      </div>
    </div>
  );
}
