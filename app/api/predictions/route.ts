import { type NextRequest, NextResponse } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase-server"

export const runtime = "edge"

/**
 * API Route: Gestion des prédictions
 * POST /api/predictions - Sauvegarde une nouvelle prédiction
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = await getSupabaseServerClient()
    const body = await req.json()

    const { draw_name, suggested_numbers, confidence, analysis, breakdown, brier_score, reliability_metric } = body

    if (!draw_name || !suggested_numbers || !confidence) {
      return NextResponse.json(
        { error: "Missing required fields: draw_name, suggested_numbers, confidence" },
        { status: 400 },
      )
    }

    const { data, error } = await supabase
      .from("predictions")
      .insert({
        draw_name,
        suggested_numbers,
        confidence,
        analysis,
        breakdown,
        brier_score,
        reliability_metric,
        timestamp: new Date().toISOString(),
      })
      .select()

    if (error) {
      console.error("[Predictions API] Insert error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      data,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("[Predictions API] Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

/**
 * GET /api/predictions - Récupère les prédictions récentes
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = await getSupabaseServerClient()
    const { searchParams } = new URL(req.url)
    const drawName = searchParams.get("draw_name")
    const limit = Number.parseInt(searchParams.get("limit") || "10")

    let query = supabase.from("predictions").select("*").order("timestamp", { ascending: false }).limit(limit)

    if (drawName) {
      query = query.eq("draw_name", drawName)
    }

    const { data, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      data,
      count: data.length,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("[Predictions API] Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
