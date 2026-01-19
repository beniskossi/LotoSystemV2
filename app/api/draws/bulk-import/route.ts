import { type NextRequest, NextResponse } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase-server"

export const runtime = "edge"

/**
 * API Route: Import en masse de résultats
 * POST /api/draws/bulk-import - Importe plusieurs résultats en une fois
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = await getSupabaseServerClient()
    const body = await req.json()
    const { drawName, results } = body

    if (!drawName || !results || !Array.isArray(results)) {
      return NextResponse.json({ error: "drawName and results array are required" }, { status: 400 })
    }

    console.log(`[v0] Starting bulk import for ${drawName}, ${results.length} results`)

    const importedResults = []
    const errors = []

    // Process in chunks of 50 for stability
    const chunkSize = 50
    for (let i = 0; i < results.length; i += chunkSize) {
      const chunk = results.slice(i, i + chunkSize)

      const recordsToInsert = chunk.map((result) => {
        // Convert date to ISO format if needed
        const isoDate = result.date.includes("/") ? result.date.split("/").reverse().join("-") : result.date

        return {
          draw_name: drawName,
          date: isoDate,
          gagnants: result.gagnants,
          machine: result.machine || null,
          version: 1,
        }
      })

      const { data, error } = await supabase.from("draw_results").upsert(recordsToInsert, {
        onConflict: "draw_name, date",
      })

      if (error) {
        console.error(`[v0] Bulk import error for chunk ${i / chunkSize}:`, error)
        errors.push({ chunk: i / chunkSize, error: error.message })
      } else {
        importedResults.push(...recordsToInsert)
        console.log(`[v0] Imported chunk ${i / chunkSize + 1}/${Math.ceil(results.length / chunkSize)}`)
      }
    }

    return NextResponse.json({
      success: true,
      imported: importedResults.length,
      total: results.length,
      errors: errors.length > 0 ? errors : undefined,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("[Bulk Import API] Error:", error)
    return NextResponse.json({ error: "Internal server error", details: String(error) }, { status: 500 })
  }
}
