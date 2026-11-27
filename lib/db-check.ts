import "server-only";
import { createClient } from "@/lib/supabase/server";

const REQUIRED_TABLES = [
  "profiles", "products", "product_images", "conversations", "messages",
  "blocks", "reports", "otp_codes", "offers", "meetups", "meetup_spots",
  "deals", "reviews", "conversation_settings", "notifications",
  "campus_verifications", "app_config",
];

/** True only for errors that actually mean a table/relation is absent. */
function isMissingTable(message: string): boolean {
  return /does not exist|could not find the (table|schema)|PGRST205|schema cache/i.test(message);
}

/** Development-only helper: lists required tables the API cannot see.
 *  Network failures and permission errors are NOT reported as missing tables. */
export async function missingTables(): Promise<string[]> {
  const supabase = await createClient();
  const results = await Promise.all(
    REQUIRED_TABLES.map(async (table) => {
      try {
        const { error } = await supabase.from(table).select("*").limit(0);
        if (!error) return null;
        if (isMissingTable(error.message)) return table;
        return null;
      } catch {
        return null;
      }
    }),
  );
  return results.filter((value): value is string => Boolean(value));
}

/** True when the failure was a connectivity issue rather than a database error. */
export function isConnectivityError(message: string): boolean {
  return /fetch failed|network|timeout|timed out|ECONN|ENOTFOUND|EAI_AGAIN|AuthRetryableFetchError|status 0/i.test(message);
}
