"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";

/** Browser client. Uses the anon key only — RLS is the security boundary. */
export function createClient() {
  return createBrowserClient(supabaseUrl(), supabaseAnonKey());
}
