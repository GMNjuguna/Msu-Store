import type { SeasonTheme } from "@/lib/seasons";

/** CSS-only seasonal effects. No images or scripts, so it adds no page weight. */
export function SeasonDecor({ theme }: { theme?: SeasonTheme }) {
  if (!theme) return null;
  return <div className={`season-decor season-decor-${theme}`} aria-hidden />;
}
