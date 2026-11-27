import "server-only";
import { cache } from "react";
import { ttlMemo } from "@/lib/memo";
import { createClient } from "@/lib/supabase/server";

export type Advert = {
  id: string;
  title: string;
  subtitle: string;
  buttonLabel: string;
  href: string;
  imageUrl: string | null;
  gradient: string;
  position: number;
};

/** Public, active adverts only. Short TTL keeps repeat loads instant. */
export const listActiveAdverts = cache(async (): Promise<Advert[]> =>
  ttlMemo("adverts", 20_000, async () => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("adverts")
      .select("id,title,subtitle,button_label,href,image_url,gradient,position")
      .eq("active", true)
      .order("position", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(12);
    if (error) return [];
    return (data ?? []).map((row) => ({
      id: row.id as string,
      title: row.title as string,
      subtitle: (row.subtitle as string) || "",
      buttonLabel: (row.button_label as string) || "View more",
      href: (row.href as string) || "/",
      imageUrl: (row.image_url as string | null) || null,
      gradient: (row.gradient as string) || "blue",
      position: (row.position as number) || 0,
    }));
  }),
);
