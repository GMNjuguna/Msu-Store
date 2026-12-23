import Link from "next/link";
import { getAdminCounts, requireAdmin } from "@/lib/admin";
import { getSystemBills } from "@/lib/bills";

export const metadata = { title: "Admin Dashboard" };

export default async function AdminDashboard() {
  const admin = await requireAdmin();
  const counts = await getAdminCounts();
  const bills = admin.role === "super_admin" ? await getSystemBills() : [];
  const dueBills = bills.filter((bill) => bill.status === "unpaid" && bill.dueDate);
  const cards = [
    { label: "New users this week", value: counts.newUsersWeek },
    { label: "Active listings", value: counts.activeListings },
    { label: "Reports open", value: counts.openReports },
    { label: "Items sold", value: counts.itemsSold },
    { label: "Messages sent", value: counts.messagesSent },
  ];
  return (
    <div>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="mt-1 text-[11px] text-muted">Site numbers at a glance. No message content is shown.</p>
      {dueBills.length > 0 && (
        <div className="mt-4 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-bg)] p-3 text-[11px] text-[var(--warn-text)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p><strong>System payments to track:</strong> {dueBills.map((b) => `${b.name} (${b.amount})`).join(" · ")}</p>
            <Link href="/admin/bills" className="font-bold underline">Manage bills</Link>
          </div>
        </div>
      )}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="card p-5">
            <p className="text-[11px] text-muted">{card.label}</p>
            <p className="mt-2 text-3xl font-extrabold text-accent">{card.value.toLocaleString("en-KE")}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
