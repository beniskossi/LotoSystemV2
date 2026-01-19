"use client"

import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase"

// Export the configured check
export { isSupabaseConfigured }

// Export the browser client singleton - always returns a client (real or mock)
export const supabase = getSupabaseBrowserClient()
