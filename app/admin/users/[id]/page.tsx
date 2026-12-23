import { requireSupportAdmin } from "@/lib/admin";
import { notFound } from "next/navigation";
import { setUserStatusAction, warnUserAction } from "@/app/actions/admin";
import { AdminActionForm } from "@/components/admin/action-form";
import { getUserDetail } from "@/lib/admin";
import { money } from "@/lib/format";

export const metadata = { title: "User detail" };

export default async function UserDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireSupportAdmin();
  const { id } = await params;
  const detail = await getUserDetail(id);
  if (!detail.profile) notFound();
  const profile = detail.profile;
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold">{profile.name}</h1>
      <p className="text-xs text-muted">@{profile.username} Â· {profile.campus_area || "No campus area"} Â· joined {new Date(profile.created_at).toLocaleDateString("en-GB")}</p>
      <p className="mt-1 text-[11px]">Status: <span className="font-semibold">{profile.status}</span>{profile.status_reason ? ` â€” ${profile.status_reason}` : ""}</p>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="card p-4">
          <h2 className="text-lg font-semibold">Warn user</h2>
          <AdminActionForm action={warnUserAction} label="Send warning" confirmMessage="Send this warning to the user?">
            <input type="hidden" name="userId" value={id} />
            <textarea name="reason" className="field" placeholder="Reason (required)" required />
          </AdminActionForm>
        </div>
        <div className="card p-4">
          <h2 className="text-lg font-semibold">Suspend or ban</h2>
          <AdminActionForm action={setUserStatusAction} label="Apply status" confirmMessage="Change this account's status?">
            <input type="hidden" name="userId" value={id} />
            <select name="status" className="field" defaultValue="suspended">
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="banned">Banned</option>
            </select>
            <select name="days" className="field" defaultValue="7">
              <option value="1">1 day</option>
              <option value="3">3 days</option>
              <option value="7">7 days</option>
              <option value="30">30 days</option>
            </select>
            <textarea name="reason" className="field" placeholder="Reason (required for suspension/ban)" />
            <input name="password" type="password" className="field" placeholder="Your password (required for ban)" />
          </AdminActionForm>
        </div>
      </div>

      <div className="card mt-4 p-4">
        <h2 className="text-lg font-semibold">Listings ({detail.listings.length})</h2>
        {detail.listings.length === 0 ? <p className="mt-2 text-[11px] text-muted">No listings.</p> : (
          <ul className="mt-2 space-y-1 text-[11px]">
            {detail.listings.map((item) => <li key={item.id} className="flex justify-between"><span>{item.title}</span><span className="text-accent">{money(Number(item.price))} Â· {item.status}</span></li>)}
          </ul>
        )}
      </div>
      <div className="card mt-4 p-4">
        <h2 className="text-lg font-semibold">Report history ({detail.reports.length})</h2>
        {detail.reports.length === 0 ? <p className="mt-2 text-[11px] text-muted">No reports.</p> : (
          <ul className="mt-2 space-y-1 text-[11px]">{detail.reports.map((item) => <li key={item.id}>{item.type} Â· {item.reason} Â· {item.status}</li>)}</ul>
        )}
      </div>
      <div className="card mt-4 p-4">
        <h2 className="text-lg font-semibold">Warnings ({detail.warnings.length})</h2>
        {detail.warnings.length === 0 ? <p className="mt-2 text-[11px] text-muted">No warnings.</p> : (
          <ul className="mt-2 space-y-1 text-[11px]">{detail.warnings.map((item) => <li key={item.id}>{item.reason} Â· {new Date(item.created_at).toLocaleDateString("en-GB")}</li>)}</ul>
        )}
      </div>
    </div>
  );
}

