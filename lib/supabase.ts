import { createBrowserClient } from "@supabase/ssr"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

// Singleton pattern for browser client
let browserClient: ReturnType<typeof createBrowserClient> | null = null
let configChecked = false
let isConfigured = false

// Check configuration once and cache result
function checkConfig(): boolean {
  if (configChecked) return isConfigured
  
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  
  isConfigured = !!(
    supabaseUrl && 
    supabaseKey && 
    supabaseUrl.startsWith('https://') && 
    supabaseKey.length > 20
  )
  configChecked = true
  
  if (!isConfigured) {
    console.warn("[v0] Supabase not configured - app will work in offline mode only")
  }
  
  return isConfigured
}

export function isSupabaseConfigured(): boolean {
  return checkConfig()
}

export function getSupabaseBrowserClient() {
  if (browserClient) return browserClient

  if (!checkConfig()) {
    // Return a mock client that fails gracefully
    return createMockClient()
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  try {
    browserClient = createBrowserClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
    return browserClient
  } catch (error) {
    console.error("[v0] Failed to create Supabase client:", error)
    return createMockClient()
  }
}

export async function getSupabaseServerClient() {
  if (!checkConfig()) {
    throw new Error("Supabase not configured")
  }
  
  const cookieStore = await cookies()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Server component context
        }
      },
    },
  })
}

export const createClient = getSupabaseServerClient

// Mock client for when Supabase is not configured
function createMockClient(): any {
  const mockError = { message: "Supabase not configured - offline mode", code: "OFFLINE" }
  
  return {
    from: () => ({
      select: async () => ({ data: [], error: mockError }),
      insert: async () => ({ data: null, error: mockError }),
      upsert: async () => ({ data: null, error: mockError }),
      delete: async () => ({ data: null, error: mockError }),
      update: async () => ({ data: null, error: mockError }),
      eq: () => ({ data: null, error: mockError }),
    }),
    auth: {
      signInWithPassword: async () => ({ data: null, error: mockError }),
      signOut: async () => ({ error: null }),
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: null }, error: null }),
    },
    channel: () => ({ on: () => ({ subscribe: () => {} }), subscribe: () => {} }),
    removeChannel: () => {},
    functions: { invoke: async () => ({ data: null, error: mockError }) },
  }
}
