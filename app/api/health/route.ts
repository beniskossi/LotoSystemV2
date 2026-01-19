import { type NextRequest, NextResponse } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase-server"
import { isSupabaseConfigured } from "@/lib/supabase"

export const runtime = "edge"

/**
 * API Route: Health check système
 * GET /api/health - Vérifie l'état du système et de Supabase
 */
export async function GET(req: NextRequest) {
  try {
    const status = {
      system: "online",
      database: "offline",
      supabase_configured: isSupabaseConfigured(),
      timestamp: new Date().toISOString(),
    }

    if (isSupabaseConfigured()) {
      try {
        const supabase = await getSupabaseServerClient()

        // Test simple de connexion
        const { data, error } = await supabase.from("draw_results").select("count").limit(1)

        if (!error) {
          status.database = "online"
        } else {
          status.database = "degraded"
        }
      } catch (error) {
        status.database = "degraded"
      }
    }

    return NextResponse.json(status)
  } catch (error) {
    console.error("[Health API] Error:", error)
    return NextResponse.json(
      {
        system: "online",
        database: "offline",
        error: "Health check failed",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    )
  }
}
