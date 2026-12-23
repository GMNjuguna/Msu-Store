import { requireDeveloperAdmin } from "@/lib/admin";
import { setAppConfigAction } from "@/app/actions/admin";
import { AdminActionForm } from "@/components/admin/action-form";
import { getAppConfig, getMeetupSpots } from "@/lib/admin";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireDeveloperAdmin();
  const [config, spots] = await Promise.all([getAppConfig(), getMeetupSpots()]);
  const rows = [
    { key: "campus_email_domains", label: "Campus email domains", value: config.campus_email_domains },
    { key: "categories", label: "Categories", value: config.categories },
    { key: "announcement", label: "Announcement banner", value: config.announcement },
    { key: "feature_toggles", label: "Feature toggles", value: config.feature_toggles },
  ];
  return (
    <div>
      <h1 className="text-2xl font-bold">Site settings</h1>
      <p className="mt-1 text-[11px] text-muted">Values are JSON. Changes are written through a super-admin-only database function and logged.</p>
      <div className="mt-4 space-y-3">
        {rows.map((row) => (
          <div key={row.key} className="card p-4">
            <p className="text-xs font-semibold">{row.label}</p>
            <AdminActionForm action={setAppConfigAction} label="Save" confirmMessage="Save this setting?">
              <input type="hidden" name="key" value={row.key} />
              {row.key === "announcement" ? (
                <input name="value" className="field" defaultValue={typeof row.value === "string" ? row.value : ""} placeholder="Banner text (leave blank to hide)" />
              ) : (
                <textarea name="value" className="field" defaultValue={JSON.stringify(row.value ?? null)} rows={3} />
              )}
            </AdminActionForm>
          </div>
        ))}
      </div>
      <div className="card mt-4 p-4">
        <h2 className="text-lg font-semibold">Meetup spots</h2>
        <ul className="mt-2 space-y-1 text-[11px] text-muted">
          {spots.map((spot) => <li key={spot.id}>{spot.name} â€” {spot.description}</li>)}
        </ul>
      </div>
    </div>
  );
}

