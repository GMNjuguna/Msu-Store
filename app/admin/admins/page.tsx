import { setUserRoleAction, setUserStatusAction, deleteUserDataAction } from "@/app/actions/admin";
import { AdminActionForm } from "@/components/admin/action-form";
import { listUsers, requireSuperAdmin, ROLE_LABELS } from "@/lib/admin";

export const metadata = { title: "Admins" };

type Search = { q?: string | string[] };
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim().slice(0, 80) : "");
const ROLES = ["finance_admin", "support_admin", "developer_admin", "admin"];

export default async function AdminsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireSuperAdmin();
  const { q } = await searchParams;
  const query = one(q);
  const [users, admins] = await Promise.all([listUsers(query), listUsers()]);
  const members = users.filter((user) => !user.role || user.role === "user");
  const currentAdmins = admins.filter((user) => user.role && user.role !== "user");

  return (
    <div>
      <h1 className="text-2xl font-bold">Admins & categories</h1>
      <p className="mt-1 text-[11px] text-muted">
        Only the Super Admin can grant admin roles. Finance keeps records and PDF reports but cannot
        hold money; Customer Service handles user needs; Developer manages site configuration. You
        cannot change your own role, and the last Super Admin cannot be demoted.
      </p>

      <section className="card mt-4 p-4">
        <h2 className="text-sm font-bold">Grant a member an admin role</h2>
        <form action="/admin/admins" method="get" className="mt-3 flex flex-wrap gap-2">
          <input name="q" className="field max-w-xs" placeholder="Search name or username" defaultValue={query} />
          <button type="submit" className="btn btn-primary">Search</button>
        </form>
        <div className="mt-3 space-y-2">
          {query && members.length === 0 && <p className="text-xs text-muted">No members found for “{query}”.</p>}
          {!query && <p className="text-xs text-muted">Type a name or username to find a member.</p>}
          {members.map((member) => (
            <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] p-3">
              <div>
                <p className="text-xs font-semibold">{member.name} <span className="text-muted">@{member.username}</span></p>
                <p className="mt-0.5 text-[10px] text-muted">{member.status}</p>
              </div>
              <AdminActionForm action={setUserRoleAction} label="Grant role" confirmMessage={`Grant @${member.username} this admin role?`}>
                <input type="hidden" name="userId" value={member.id} />
                <select name="role" className="field !py-1.5" required defaultValue="support_admin">
                  {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                </select>
                <input name="reason" className="field !py-1.5" placeholder="Reason" required />
                <input name="password" type="password" className="field !py-1.5" placeholder="Your password" required />
              </AdminActionForm>
            </div>
          ))}
        </div>
      </section>

      <h2 className="mt-6 text-sm font-bold">Current admins ({currentAdmins.length})</h2>
      <div className="mt-3 space-y-3">
        {currentAdmins.map((admin) => (
          <div key={admin.id} className="card p-4">
            <p className="text-xs font-semibold">{admin.name} <span className="text-muted">@{admin.username}</span></p>
            <p className="mt-0.5 text-[10px] text-accent">{ROLE_LABELS[admin.role || "admin"]} · {admin.status}</p>
            {admin.role !== "super_admin" && (
              <div className="mt-3 flex flex-wrap gap-3">
                <AdminActionForm action={setUserRoleAction} label="Change category" confirmMessage={`Change @${admin.username}'s role?`}>
                  <input type="hidden" name="userId" value={admin.id} />
                  <select name="role" className="field !py-1.5" defaultValue={admin.role || "support_admin"}>
                    {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                    <option value="user">Remove admin (make member)</option>
                  </select>
                  <input name="reason" className="field !py-1.5" placeholder="Reason" required />
                  <input name="password" type="password" className="field !py-1.5" placeholder="Your password" required />
                </AdminActionForm>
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
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
