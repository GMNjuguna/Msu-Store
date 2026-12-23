import { requireFinanceAdmin } from "@/lib/admin";

export const metadata = { title: "Finance" };

export default async function FinancePage() {
  await requireFinanceAdmin();
  return (
    <div>
      <h1 className="text-2xl font-bold">Finance & accounts</h1>
      <p className="mt-1 text-[11px] text-muted">
        Book of records and analysis for Msu Store. Finance Admin maintains records and downloads
        reports but does not hold or collect money.
      </p>
      <div className="card mt-4 p-5">
        <h2 className="text-sm font-bold">Download finance report (PDF)</h2>
        <p className="mt-1 text-[11px] text-muted">
          Colourful PDF with the Msu Store logo, member counts, listings, category breakdown, reports,
          support tickets and recent audit activity.
        </p>
        <a href="/api/admin/finance/report" className="btn btn-primary mt-4">Download PDF report</a>
      </div>
    </div>
  );
}
