import { requireDeveloperAdmin, requireAdmin } from "@/lib/admin";
import Link from "next/link";
import { listAuditLogs } from "@/lib/admin";

export const metadata = { title: "Audit Log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ actor?: string; action?: string; from?: string }> }) {
  await requireDeveloperAdmin();
  const viewer = await requireAdmin();
  const isSuper = viewer.role === "super_admin";
  const filters = await searchParams;
  const logs = await listAuditLogs(filters);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Audit Log</h1>
        {isSuper && <Link href="/api/admin/audit/export" className="btn btn-primary btn-sm">Export CSV</Link>}
      </div>
      <form action="/admin/audit" className="card mt-4 flex flex-wrap gap-2 p-3">
        <input name="actor" defaultValue={filters.actor ?? ""} className="field max-w-[180px]" placeholder="Actor UUID" />
        <input name="action" defaultValue={filters.action ?? ""} className="field max-w-[180px]" placeholder="Action" />
        <input name="from" type="date" defaultValue={filters.from ?? ""} className="field max-w-[180px]" />
        <button className="btn btn-ghost">Filter</button>
      </form>
      <div className="card mt-4 divide-y divide-[var(--app-border)]">
        {logs.length === 0 && <p className="p-6 text-center text-[11px] text-muted">No audit entries.</p>}
        {logs.map((log) => (
          <div key={log.id} className="p-3 text-[11px]">
            <p className="font-semibold">{log.action}</p>
            <p className="mt-0.5 text-muted">
              {new Date(log.createdAt).toLocaleString("en-GB")} Â· actor {log.actor ?? "system"} Â· target {log.target ?? "â€”"}
            </p>
            {log.reason && <p className="mt-1">Reason: {log.reason}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

