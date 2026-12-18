"use client";

import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { PUBLIC_CONFIG, isSupabasePublicConfigured } from "./config";

let cachedClient: SupabaseClient | null = null;

/**
 * Browser-safe Supabase client (uses ONLY the public Anon Key + RLS).
 * Returns null if the user has not configured Supabase keys yet.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabasePublicConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(
      PUBLIC_CONFIG.supabaseUrl,
      PUBLIC_CONFIG.supabaseAnonKey
    );
  }
  return cachedClient;
}
