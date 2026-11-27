import { getAdminCounts } from "@/lib/admin";

export const metadata = { title: "Admin Dashboard" };

export default async function AdminDashboard() {
  const counts = await getAdminCounts();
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
