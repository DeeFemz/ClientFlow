"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./config";

let supabaseClient: SupabaseClient | null = null;

export function createSupabaseBrowserClient() {
  const config = getSupabaseConfig();
  if (!config) return null;

  supabaseClient ??= createBrowserClient(config.url, config.publishableKey, {
    cookieOptions: { secure: process.env.NODE_ENV === "production" }
  });
  return supabaseClient;
}
