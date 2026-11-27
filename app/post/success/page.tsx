import Link from "next/link";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Item posted" };

export default function PostSuccessPage() {
  return (
    <>
      <PageHeader title="Item posted" subtitle="Your listing is live on the marketplace." />
      <div className="mx-auto max-w-xl p-6">
        <div className="card p-10 text-center">
          <p className="text-lg font-bold">Your item is live 🎉</p>
          <p className="mt-2 text-[11px] text-muted">
            Buyers can now find it on the marketplace. Keep an eye on your inbox for messages and offers.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/my-listings" className="btn btn-primary">View my listings</Link>
            <Link href="/" className="btn btn-ghost">Back to Marketplace</Link>
          </div>
        </div>
      </div>
    </>
  );
}
