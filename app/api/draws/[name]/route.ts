import { type NextRequest, NextResponse } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase-server"

export const runtime = "edge"

/**
 * API Route: Récupération des résultats de tirage
 * GET /api/draws/[name] - Récupère les résultats pour un tirage spécifique
 */
export async function GET(req: NextRequest, { params }: { params: { name: string } }) {
  try {
    const supabase = await getSupabaseServerClient()
    const { name } = params
    const { searchParams } = new URL(req.url)
    const limit = Number.parseInt(searchParams.get("limit") || "500")
    const format = searchParams.get("format") || "display" // "display" (DD/MM/YYYY) ou "iso" (YYYY-MM-DD)

    const { data, error } = await supabase
      .from("draw_results")
      .select("*")
      .eq("draw_name", name)
      .order("date", { ascending: false })
      .limit(limit)

    if (error) {
      console.error("[Draws API] Database error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const formattedData = data.map((row) => {
      const date = format === "iso" ? row.date : formatIsoToDisplay(row.date)
      return { ...row, date }
    })

    return NextResponse.json({
      success: true,
      data: formattedData,
      count: formattedData.length,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("[Draws API] Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

/**
 * POST /api/draws/[name] - Ajoute un nouveau résultat de tirage
 */
export async function POST(req: NextRequest, { params }: { params: { name: string } }) {
  try {
    const supabase = await getSupabaseServerClient()
    const { name } = params
    const body = await req.json()

    const { date, gagnants, machine = [] } = body

    if (!date || !gagnants || gagnants.length !== 5) {
      return NextResponse.json({ error: "Invalid data: date and 5 winning numbers required" }, { status: 400 })
    }

    const isoDate = date.includes("/") ? date.split("/").reverse().join("-") : date

    const { data, error } = await supabase
      .from("draw_results")
      .upsert(
        {
          draw_name: name,
          date: isoDate,
          gagnants,
          machine,
          version: 1,
        },
        {
          onConflict: "draw_name, date",
        },
      )
      .select()

    if (error) {
      console.error("[Draws API] Insert error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      data,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("[Draws API] Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

/**
 * DELETE /api/draws/[name] - Supprime un résultat de tirage
 */
export async function DELETE(req: NextRequest, { params }: { params: { name: string } }) {
  try {
    const supabase = await getSupabaseServerClient()
    const { searchParams } = new URL(req.url)
    const id = searchParams.get("id")
    const date = searchParams.get("date")

    if (!id && !date) {
      return NextResponse.json({ error: "Either 'id' or 'date' parameter is required" }, { status: 400 })
    }

    let query = supabase.from("draw_results").delete()

    if (id) {
      query = query.eq("id", id)
    } else if (date) {
      const { name } = params
      const isoDate = date.includes("/") ? date.split("/").reverse().join("-") : date
      query = query.eq("draw_name", name).eq("date", isoDate)
    }

    const { error } = await query

    if (error) {
      console.error("[Draws API] Delete error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: "Draw result deleted successfully",
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("[Draws API] Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

function formatIsoToDisplay(isoDate: string): string {
  const parts = isoDate.split("-")
  if (parts.length !== 3) return isoDate
  const [y, m, d] = parts
  return `${d}/${m}/${y}`
}
