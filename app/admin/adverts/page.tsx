import { requireDeveloperAdmin } from "@/lib/admin";
import { createAdvertAction, deleteAdvertAction, updateAdvertAction } from "@/app/actions/adverts";
import { AdminActionForm } from "@/components/admin/action-form";
import { AdvertForm } from "@/components/admin/advert-form";
import { listAdvertsForAdmin } from "@/lib/admin";

export const metadata = { title: "Adverts" };

export default async function AdvertsPage() {
  await requireDeveloperAdmin();
  const adverts = await listAdvertsForAdmin();
  return (
    <div>
      <h1 className="text-2xl font-bold">Adverts</h1>
      <p className="mt-1 text-[11px] text-muted">
        Manage the promotional banner above the marketplace listings. Upload a poster image or use a
        gradient background. Slides rotate automatically.
      </p>

      <section className="card mt-4 p-4">
        <h2 className="text-sm font-bold">Add an advert</h2>
        <div className="mt-3">
          <AdvertForm action={createAdvertAction} label="Add advert" confirmMessage="Add this advert?" />
        </div>
      </section>

      <h2 className="mt-6 text-sm font-bold">Existing adverts ({adverts.length})</h2>
      <div className="mt-3 space-y-3">
        {adverts.length === 0 && (
          <p className="card p-4 text-xs text-muted">No adverts yet. Add one above to show a banner on the marketplace.</p>
        )}
        {adverts.map((advert) => (
          <div key={advert.id} className="card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold">{advert.title}</p>
                <p className="text-[10px] text-muted">{advert.active ? "Visible" : "Hidden"} Â· position {advert.position}</p>
              </div>
              <AdminActionForm
                action={deleteAdvertAction}
                label="Delete"
                className="btn btn-ghost !py-1.5 !text-[11px] !text-red-400"
                confirmMessage="Delete this advert permanently?"
              >
                <input type="hidden" name="id" value={advert.id} />
              </AdminActionForm>
            </div>
            <AdvertForm
              action={updateAdvertAction}
              label="Save changes"
              confirmMessage="Save changes to this advert?"
              advert={advert}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

