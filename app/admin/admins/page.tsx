import { deleteUserDataAction, setUserRoleAction, setUserStatusAction } from "@/app/actions/admin";
import { AdminActionForm } from "@/components/admin/action-form";
import { listUsers, requireSuperAdmin } from "@/lib/admin";

export const metadata = { title: "Admins" };

type Search = { q?: string | string[] };
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim().slice(0, 80) : "");

export default async function AdminsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireSuperAdmin();
  const { q } = await searchParams;
  const query = one(q);
  const [users, admins] = await Promise.all([listUsers(query), listUsers()]);
  const members = users.filter((user) => user.role !== "admin" && user.role !== "super_admin");
  const currentAdmins = admins.filter((user) => user.role === "admin" || user.role === "super_admin");

  return (
    <div>
      <h1 className="text-2xl font-bold">Admins</h1>
      <p className="mt-1 text-[11px] text-muted">
        Promote a member below, or manage existing admins further down. Sensitive actions require re-entering your password. The last super admin cannot be changed.
      </p>

      <section className="card mt-4 p-4">
        <h2 className="text-sm font-bold">Promote a member</h2>
        <p className="mt-0.5 text-[11px] text-muted">Search by name or username, then promote. Only a super admin can do this.</p>
        <form action="/admin/admins" method="get" className="mt-3 flex flex-wrap gap-2">
          <input name="q" className="field max-w-xs" placeholder="Search name or username" defaultValue={query} />
          <button type="submit" className="btn btn-primary">Search</button>
        </form>
        <div className="mt-3 space-y-2">
          {query && members.length === 0 && (
            <p className="text-xs text-muted">No members found for “{query}”.</p>
          )}
          {!query && (
            <p className="text-xs text-muted">Type a name or username to find a member.</p>
          )}
          {members.map((member) => (
            <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] p-3">
              <div>
                <p className="text-xs font-semibold">{member.name} <span className="text-muted">@{member.username}</span></p>
                <p className="mt-0.5 text-[10px] text-muted">{member.role} · {member.status}{member.location ? ` · ${member.location}` : ""}</p>
              </div>
              <AdminActionForm action={setUserRoleAction} label="Promote to admin" confirmMessage={`Promote @${member.username} to admin?`}>
                <input type="hidden" name="userId" value={member.id} />
                <input type="hidden" name="role" value="admin" />
                <input name="reason" className="field !py-1.5" placeholder="Reason" required />
                <input name="password" type="password" className="field !py-1.5" placeholder="Your password" required />
              </AdminActionForm>
            </div>
          ))}
        </div>
      </section>

      <h2 className="mt-6 text-sm font-bold">Current admins</h2>
      <div className="mt-3 space-y-3">
        {currentAdmins.map((admin) => (
          <div key={admin.id} className="card p-4">
            <p className="text-xs font-semibold">{admin.name} <span className="text-muted">@{admin.username}</span></p>
            <p className="mt-0.5 text-[10px] text-accent">{admin.role} · {admin.status}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              {admin.role === "user" ? null : (
                <AdminActionForm action={setUserRoleAction} label="Demote to user" confirmMessage="Demote this admin?">
                  <input type="hidden" name="userId" value={admin.id} />
                  <input type="hidden" name="role" value="user" />
                  <input name="reason" className="field !py-1.5" placeholder="Reason" required />
                  <input name="password" type="password" className="field !py-1.5" placeholder="Your password" required />
                </AdminActionForm>
              )}
              <AdminActionForm action={setUserStatusAction} label="Suspend 7d" confirmMessage="Suspend this admin?">
                <input type="hidden" name="userId" value={admin.id} />
                <input type="hidden" name="status" value="suspended" />
                <input type="hidden" name="days" value="7" />
                <input name="reason" className="field !py-1.5" placeholder="Reason" required />
                <input name="password" type="password" className="field !py-1.5" placeholder="Your password" required />
              </AdminActionForm>
              <AdminActionForm action={deleteUserDataAction} label="Delete data" className="btn btn-ghost !py-1.5 !text-[11px] !text-red-400" confirmMessage="Permanently delete this user's app data?">
                <input type="hidden" name="userId" value={admin.id} />
                <input name="reason" className="field !py-1.5" placeholder="Reason" required />
                <input name="password" type="password" className="field !py-1.5" placeholder="Your password" required />
              </AdminActionForm>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
