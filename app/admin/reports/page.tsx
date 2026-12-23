import { requireSupportAdmin } from "@/lib/admin";
import Link from "next/link";
import { listReports } from "@/lib/admin";

export const metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireSupportAdmin();
  const { status = "all" } = await searchParams;
  const reports = await listReports(status);
  return (
    <div>
      <h1 className="text-2xl font-bold">Reports</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {["all", "open", "reviewing", "resolved", "dismissed"].map((item) => (
          <Link key={item} href={`/admin/reports?status=${item}`} className={`chip capitalize ${status === item ? "!border-accent !text-accent" : ""}`}>{item}</Link>
        ))}
      </div>
      <div className="card mt-4 divide-y divide-[var(--app-border)]">
        {reports.length === 0 && <p className="p-6 text-center text-[11px] text-muted">No reports here.</p>}
        {reports.map((report) => (
          <Link key={report.id} href={`/admin/reports/${report.id}`} className="block p-4 hover:bg-[var(--app-surface-2)]">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold capitalize">{report.type} Â· {report.reason}</p>
              <span className="text-[10px] text-muted">{new Date(report.createdAt).toLocaleDateString("en-GB")}</span>
            </div>
            <p className="mt-1 truncate text-[11px] text-muted">{report.details || "No extra details"}</p>
            <span className="mt-2 inline-block rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[9px] font-bold capitalize text-accent">{report.status}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

