"use client"

import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase"

// Export the configured check
export { isSupabaseConfigured }

// Export the browser client singleton
export const supabase = (() => {
  if (!isSupabaseConfigured()) {
    console.warn("[v0] Supabase not configured, using mock client")
    // Return dummy client for development without Supabase
    return {
      from: () => ({
        select: async () => ({ data: [], error: new Error("Supabase not configured") }),
        insert: async () => ({ data: [], error: new Error("Supabase not configured") }),
        upsert: async () => ({ data: [], error: new Error("Supabase not configured") }),
        delete: async () => ({ data: [], error: new Error("Supabase not configured") }),
        update: async () => ({ data: [], error: new Error("Supabase not configured") }),
      }),
      auth: {
        signInWithPassword: async () => ({ data: null, error: new Error("Supabase not configured") }),
        signOut: async () => ({ error: new Error("Supabase not configured") }),
        getSession: async () => ({ data: { session: null }, error: null }),
        getUser: async () => ({ data: { user: null }, error: null }),
      },
      channel: () => ({ on: () => ({ subscribe: () => {} }), subscribe: () => {} }),
      removeChannel: () => {},
      functions: { invoke: async () => ({ data: null, error: new Error("Supabase not configured") }) },
    } as any
  }

  try {
    return getSupabaseBrowserClient()
  } catch (error) {
    console.error("[v0] Failed to create Supabase client:", error)
    throw error
  }
})()
