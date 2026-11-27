import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-24 text-center">
      <p className="text-2xl font-bold">Page not found</p>
      <p className="text-xs text-muted">That page is not part of Msu Store.</p>
      <Link href="/" className="btn btn-primary mt-2">Back to Marketplace</Link>
    </div>
  );
}
