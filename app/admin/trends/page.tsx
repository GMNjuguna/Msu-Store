import { requireAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "User trends" };

function lastSevenDays() {
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date();
    day.setDate(day.getDate() - (6 - index));
    return day.toISOString().slice(0, 10);
  });
}

function bars(values: number[], labels: string[]) {
  const max = Math.max(1, ...values);
  return (
    <div className="mt-3 flex h-32 items-end gap-2">
      {values.map((value, index) => (
        <div key={labels[index]} className="flex flex-1 flex-col items-center gap-1">
          <div className="w-full rounded-t bg-accent/80" style={{ height: `${Math.max(3, (value / max) * 100)}%` }} title={`${value}`} />
          <span className="text-[8px] text-muted">{labels[index]}</span>
        </div>
      ))}
    </div>
  );
}

export default async function TrendsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const days = lastSevenDays();
  const since = `${days[0]}T00:00:00.000Z`;
  const [profiles, products, messages, allProducts] = await Promise.all([
    supabase.from("profiles").select("created_at").gte("created_at", since),
    supabase.from("products").select("created_at").gte("created_at", since),
    supabase.from("messages").select("created_at").gte("created_at", since),
    supabase.from("products").select("category"),
  ]);

  const countByDay = (rows: Array<{ created_at: string }>) => days.map((day) =>
    rows.filter((row) => row.created_at.slice(0, 10) === day).length,
  );
  const signups = countByDay(profiles.data ?? []);
  const listings = countByDay(products.data ?? []);
  const chats = countByDay(messages.data ?? []);

  const categories = new Map<string, number>();
  for (const row of allProducts.data ?? []) categories.set(row.category, (categories.get(row.category) ?? 0) + 1);
  const top = [...categories.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const total = Math.max(1, allProducts.data?.length ?? 0);

  return (
    <div>
      <h1 className="text-2xl font-bold">User trends</h1>
      <p className="mt-1 text-[11px] text-muted">Activity over the last 7 days. Updated on every page load.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs font-bold">New members</p>
          <p className="text-2xl font-extrabold text-accent">{signups.reduce((a, b) => a + b, 0)}</p>
          {bars(signups, days.map((d) => d.slice(8)))}
        </div>
        <div className="card p-4">
          <p className="text-xs font-bold">New listings</p>
          <p className="text-2xl font-extrabold text-accent">{listings.reduce((a, b) => a + b, 0)}</p>
          {bars(listings, days.map((d) => d.slice(8)))}
        </div>
        <div className="card p-4">
          <p className="text-xs font-bold">Messages sent</p>
          <p className="text-2xl font-extrabold text-accent">{chats.reduce((a, b) => a + b, 0)}</p>
          {bars(chats, days.map((d) => d.slice(8)))}
        </div>
      </div>
      <div className="card mt-4 p-4">
        <h2 className="text-sm font-bold">Popular categories</h2>
        <div className="mt-3 space-y-2">
          {top.map(([name, count]) => (
            <div key={name}>
              <div className="flex justify-between text-[11px]"><span>{name}</span><span>{count}</span></div>
              <div className="mt-1 h-1.5 rounded-full bg-[var(--app-surface-2)]">
                <div className="h-1.5 rounded-full bg-accent" style={{ width: `${Math.round((count / total) * 100)}%` }} />
              </div>
            </div>
          ))}
          {top.length === 0 && <p className="text-[11px] text-muted">No listings yet.</p>}
        </div>
      </div>
    </div>
  );
}
