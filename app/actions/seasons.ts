"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/admin";
import { invalidateMemo } from "@/lib/memo";
import { listSeasons, SEASON_THEMES, type Season } from "@/lib/seasons";
import { createClient } from "@/lib/supabase/server";
import { cleanText } from "@/lib/validate";

async function persist(seasons: Season[]): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_app_config", {
    p_key: "seasonal_events",
    p_value: seasons as never,
  });
  if (error) throw new Error(error.message);
  invalidateMemo("seasons");
  invalidateMemo("app_config");
  revalidatePath("/");
  revalidatePath("/admin/seasons");
}

export async function saveSeasonAction(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const md = /^\d{2}-\d{2}$/;
  const start = cleanText(form.get("start"), 5);
  const end = cleanText(form.get("end"), 5);
  if (!md.test(start) || !md.test(end)) throw new Error("Dates must be in MM-DD format.");
  const theme = cleanText(form.get("theme"), 20);
  const seasons = await listSeasons();
  const id = cleanText(form.get("id"), 60) || randomUUID();
  const entry: Season = {
    id,
    name: cleanText(form.get("name"), 60) || "Event",
    theme: SEASON_THEMES.includes(theme as Season["theme"]) ? (theme as Season["theme"]) : "generic",
    start,
    end,
    enabled: form.get("enabled") === "1",
    title: cleanText(form.get("title"), 120),
    message: cleanText(form.get("message"), 300),
    ctaLabel: cleanText(form.get("ctaLabel"), 40) || "Explore deals",
    ctaHref: cleanText(form.get("ctaHref"), 200) || "/",
  };
  const index = seasons.findIndex((item) => item.id === id);
  if (index >= 0) seasons[index] = entry;
  else seasons.push(entry);
  await persist(seasons);
}

export async function deleteSeasonAction(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = cleanText(form.get("id"), 60);
  const seasons = (await listSeasons()).filter((item) => item.id !== id);
  await persist(seasons);
}
