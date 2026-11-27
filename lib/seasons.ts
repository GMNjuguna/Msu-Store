import "server-only";
import { cache } from "react";
import { getAppConfig } from "@/lib/admin";
import { ttlMemo } from "@/lib/memo";

export type SeasonTheme = "christmas" | "valentines" | "easter" | "newyear" | "generic";

export type Season = {
  id: string;
  name: string;
  theme: SeasonTheme;
  start: string; // MM-DD
  end: string; // MM-DD
  enabled: boolean;
  title: string;
  message: string;
  ctaLabel: string;
  ctaHref: string;
};

export const SEASON_THEMES: SeasonTheme[] = ["christmas", "valentines", "easter", "newyear", "generic"];

/** Super-admin configured events from app_config, cached briefly. */
export const listSeasons = cache(async (): Promise<Season[]> =>
  ttlMemo("seasons", 60_000, async () => {
    const config = await getAppConfig();
    const raw = config.seasonal_events;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
      .map((item, index) => ({
        id: String(item.id ?? `season-${index}`),
        name: String(item.name ?? "Event"),
        theme: (SEASON_THEMES.includes(item.theme as SeasonTheme) ? item.theme : "generic") as SeasonTheme,
        start: String(item.start ?? "01-01"),
        end: String(item.end ?? "01-01"),
        enabled: Boolean(item.enabled),
        title: String(item.title ?? ""),
        message: String(item.message ?? ""),
        ctaLabel: String(item.ctaLabel ?? "Explore deals"),
        ctaHref: String(item.ctaHref ?? "/"),
      }))
      .filter((item) => /^\d{2}-\d{2}$/.test(item.start) && /^\d{2}-\d{2}$/.test(item.end));
  }),
);

const ordinal = (md: string) => Number(md.slice(0, 2)) * 100 + Number(md.slice(3, 5));

/** Date-based activation — no cron needed. Handles ranges crossing New Year. */
export function seasonForDate(seasons: Season[], date = new Date()): Season | null {
  const today = (date.getMonth() + 1) * 100 + date.getDate();
  return seasons.find((season) => {
    if (!season.enabled) return false;
    const from = ordinal(season.start);
    const to = ordinal(season.end);
    return from <= to ? today >= from && today <= to : today >= from || today <= to;
  }) ?? null;
}

export async function getCurrentSeason(): Promise<Season | null> {
  return seasonForDate(await listSeasons());
}

export const SEASON_EMOJI: Record<SeasonTheme, string> = {
  christmas: "🎄",
  valentines: "💝",
  easter: "🐣",
  newyear: "🎉",
  generic: "✨",
};
