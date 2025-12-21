"use client"

import { createBrowserClient } from "@supabase/ssr"

const getEnvVar = (key: string): string => {
  if (typeof window !== "undefined") {
    // Client-side Next.js environment variables
    return (window as any).ENV?.[key] || process.env[key] || ""
  }
  return process.env[key] || ""
}

const supabaseUrl = getEnvVar("NEXT_PUBLIC_SUPABASE_URL")
const supabaseAnonKey = getEnvVar("NEXT_PUBLIC_SUPABASE_ANON_KEY")

export const isSupabaseConfigured = () => {
  return !!supabaseUrl && !!supabaseAnonKey && supabaseUrl !== "placeholder" && !supabaseUrl.includes("placeholder")
}

// Singleton pattern for browser client
let browserClientInstance: ReturnType<typeof createBrowserClient> | null = null

export const supabase = (() => {
  if (browserClientInstance) return browserClientInstance

  if (!isSupabaseConfigured()) {
    // Return dummy client for development without Supabase
    return {
      from: () => ({
        select: async () => ({ data: [], error: null }),
        insert: async () => ({ data: [], error: null }),
        upsert: async () => ({ data: [], error: null }),
        delete: async () => ({ data: [], error: null }),
      }),
      auth: {
        signInWithPassword: async () => ({ data: null, error: null }),
        signOut: async () => ({ error: null }),
        getSession: async () => ({ data: { session: null }, error: null }),
        getUser: async () => ({ data: { user: null }, error: null }),
      },
      channel: () => ({ on: () => ({ subscribe: () => {} }), subscribe: () => {} }),
      removeChannel: () => {},
      functions: { invoke: async () => ({ data: null, error: null }) },
    } as any
  }

  browserClientInstance = createBrowserClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  })

  return browserClientInstance
})()
