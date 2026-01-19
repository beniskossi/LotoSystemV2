import { type NextRequest, NextResponse } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase-server"

export const runtime = "edge"

/**
 * API Route: Synchronisation manuelle des données
 * POST /api/sync - Force une synchronisation complète
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = await getSupabaseServerClient()
    const body = await req.json()

    const { table, data, operation = "upsert" } = body

    if (!table || !data) {
      return NextResponse.json({ error: "Missing required fields: table, data" }, { status: 400 })
    }

    let result

    if (operation === "upsert") {
      result = await supabase.from(table).upsert(data)
    } else if (operation === "delete") {
      result = await supabase.from(table).delete().eq("id", data.id)
    } else if (operation === "insert") {
      result = await supabase.from(table).insert(data)
    } else {
      return NextResponse.json({ error: "Invalid operation. Use: upsert, delete, or insert" }, { status: 400 })
    }

    if (result.error) {
      console.error("[Sync API] Database error:", result.error)
      return NextResponse.json({ error: result.error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      data: result.data,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("[Sync API] Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

/**
 * GET /api/sync - Récupère le statut de synchronisation
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = await getSupabaseServerClient()

    // Récupère les derniers logs de synchronisation
    const { data: logs, error } = await supabase
      .from("sync_logs")
      .select("*")
      .order("timestamp", { ascending: false })
      .limit(10)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      logs,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("[Sync API] Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
