"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser Supabase client. Session tokens live in cookies (not localStorage),
 * so middleware can refresh them on the next navigation. Single instance:
 * Supabase's browser client already dedupes auth listeners.
 */
let browserClient: ReturnType<typeof createBrowserClient> | null = null;

export function getSupabaseBrowserClient() {
  if (!browserClient) {
    browserClient = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
  }
  return browserClient;
}
