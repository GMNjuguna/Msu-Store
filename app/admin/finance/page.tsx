import { FinancePeriod } from "@/components/admin/finance-period";
import { requireFinanceAdmin } from "@/lib/admin";

export const metadata = { title: "Finance" };

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  await requireFinanceAdmin();
  const params = await searchParams;
  return (
    <div>
      <h1 className="text-2xl font-bold">Finance & accounts</h1>
      <p className="mt-1 text-[11px] text-muted">
        Book of records and analysis for Msu Store. Finance Admin maintains records and downloads
        reports but does not hold or collect money.
      </p>
      <FinancePeriod period={params.period || "this_month"} from={params.from || ""} to={params.to || ""} />
      <div className="card mt-4 p-5">
        <h2 className="text-sm font-bold">About this report</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          Includes real listings, values, category breakdown, period comparison and a QR verification
          code. No payment or fee is processed by Msu Store; listed values are sellers&apos; asking
          prices. Personal contact details and ID documents are never included.
        </p>
      </div>
    </div>
  );
}
