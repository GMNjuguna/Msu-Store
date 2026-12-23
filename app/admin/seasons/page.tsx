import { requireDeveloperAdmin } from "@/lib/admin";
import { deleteSeasonAction, saveSeasonAction } from "@/app/actions/seasons";
import { listSeasons, SEASON_EMOJI, SEASON_THEMES, type Season } from "@/lib/seasons";

export const metadata = { title: "Seasons" };

function SeasonFields({ season }: { season?: Season }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="block">
        <span className="label">Event name</span>
        <input name="name" className="field" defaultValue={season?.name ?? ""} placeholder="Christmas" required />
      </label>
      <label className="block">
        <span className="label">Style</span>
        <select name="theme" className="field" defaultValue={season?.theme ?? "generic"}>
          {SEASON_THEMES.map((theme) => <option key={theme} value={theme}>{SEASON_EMOJI[theme]} {theme}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="label">Starts (MM-DD)</span>
        <input name="start" className="field" defaultValue={season?.start ?? "12-01"} placeholder="12-01" required />
      </label>
      <label className="block">
        <span className="label">Ends (MM-DD)</span>
        <input name="end" className="field" defaultValue={season?.end ?? "12-31"} placeholder="12-31" required />
      </label>
      <label className="block sm:col-span-2">
        <span className="label">Banner title</span>
        <input name="title" className="field" defaultValue={season?.title ?? ""} placeholder="Merry Christmas from Msu Store!" />
      </label>
      <label className="block sm:col-span-2">
        <span className="label">Short message</span>
        <input name="message" className="field" defaultValue={season?.message ?? ""} placeholder="Happy holidays â€” meet safely on campus." />
      </label>
      <label className="block">
        <span className="label">Button label</span>
        <input name="ctaLabel" className="field" defaultValue={season?.ctaLabel ?? "Explore deals"} />
      </label>
      <label className="block">
        <span className="label">Button link</span>
        <input name="ctaHref" className="field" defaultValue={season?.ctaHref ?? "/"} placeholder="/" />
      </label>
      <label className="flex items-center gap-2 sm:col-span-2">
        <input name="enabled" type="checkbox" value="1" defaultChecked={season?.enabled ?? true} className="h-4 w-4 accent-[#c81e1e]" />
        <span className="text-xs font-semibold">Active in this date range</span>
      </label>
    </div>
  );
}

export default async function SeasonsPage() {
  await requireDeveloperAdmin();
  const seasons = await listSeasons();
  return (
    <div>
      <h1 className="text-2xl font-bold">Seasons & events</h1>
      <p className="mt-1 text-[11px] text-muted">
        Events activate automatically from their date range â€” no manual switching. Set ranges like
        12-20 to 01-05 for events that cross New Year. Only a super admin can change these.
      </p>

      <section className="card mt-4 p-4">
        <h2 className="text-sm font-bold">Add an event</h2>
        <form action={saveSeasonAction} className="mt-3 space-y-3">
          <SeasonFields />
          <button type="submit" className="btn btn-primary">Add event</button>
        </form>
      </section>

      <h2 className="mt-6 text-sm font-bold">Configured events ({seasons.length})</h2>
      <div className="mt-3 space-y-3">
        {seasons.length === 0 && <p className="card p-4 text-xs text-muted">No events yet.</p>}
        {seasons.map((season) => (
          <div key={season.id} className="card p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold">{SEASON_EMOJI[season.theme]} {season.name} Â· {season.start} â†’ {season.end}</p>
              <form action={deleteSeasonAction}>
                <input type="hidden" name="id" value={season.id} />
                <button type="submit" className="text-[11px] text-red-400">Delete</button>
              </form>
            </div>
            <form action={saveSeasonAction} className="space-y-3">
              <input type="hidden" name="id" value={season.id} />
              <SeasonFields season={season} />
              <button type="submit" className="btn btn-ghost !py-1.5 !text-[11px]">Save changes</button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}

