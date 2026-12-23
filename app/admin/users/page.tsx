import { requireSupportAdmin } from "@/lib/admin";
import Link from "next/link";
import { listUsers } from "@/lib/admin";

export const metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireSupportAdmin();
  const { q = "" } = await searchParams;
  const users = await listUsers(q);
  return (
    <div>
      <h1 className="text-2xl font-bold">Users</h1>
      <form action="/admin/users" className="mt-4 flex gap-2">
        <input name="q" defaultValue={q} className="field max-w-sm" placeholder="Search name or username" />
        <button className="btn btn-primary">Search</button>
      </form>
      <div className="card mt-4 divide-y divide-[var(--app-border)]">
        {users.length === 0 && <p className="p-6 text-center text-[11px] text-muted">No users found.</p>}
        {users.map((user) => (
          <Link key={user.id} href={`/admin/users/${user.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-[var(--app-surface-2)]">
            <div>
              <p className="text-xs font-semibold">{user.name} <span className="text-muted">@{user.username}</span></p>
              <p className="mt-0.5 text-[10px] text-muted">{user.location || "No campus area"} Â· joined {new Date(user.createdAt).toLocaleDateString("en-GB")}</p>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${user.status === "active" ? "bg-green-400/10 text-green-400" : "bg-red-400/10 text-red-400"}`}>{user.status}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

