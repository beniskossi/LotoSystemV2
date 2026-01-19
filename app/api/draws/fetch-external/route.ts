import { type NextRequest, NextResponse } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase-server"

export const runtime = "edge"

/**
 * API Route: Récupération automatique des résultats externes
 * POST /api/draws/fetch-external - Récupère les résultats depuis l'API officielle
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = await getSupabaseServerClient()
    const body = await req.json()
    const { drawName, month } = body

    if (!drawName) {
      return NextResponse.json({ error: "drawName is required" }, { status: 400 })
    }

    // Determine month parameter
    const now = new Date()
    const monthNames = [
      "Janvier",
      "Février",
      "Mars",
      "Avril",
      "Mai",
      "Juin",
      "Juillet",
      "Août",
      "Septembre",
      "Octobre",
      "Novembre",
      "Décembre",
    ]
    const currentMonthParam = month || `${monthNames[now.getMonth()]} ${now.getFullYear()}`

    console.log(`[v0] Fetching external results for ${drawName}, month: ${currentMonthParam}`)

    // Call Supabase Edge Function to fetch from external API
    const { data: resultsData, error: functionError } = await supabase.functions.invoke("proxy-results", {
      body: { month: currentMonthParam },
    })

    if (functionError) {
      console.error("[v0] Function invocation error:", functionError)
      return NextResponse.json({ error: "Failed to fetch external results", details: functionError }, { status: 500 })
    }

    if (!resultsData || !resultsData.success) {
      console.log("[v0] No results from external API")
      return NextResponse.json({ success: true, imported: 0, message: "No results found from external API" })
    }

    console.log("[v0] External API response received, processing...")

    const drawsResultsWeekly = resultsData.drawsResultsWeekly || []
    const importedResults = []
    const targetClean = drawName.trim().toUpperCase()

    for (const week of drawsResultsWeekly) {
      const year = week.startDate.split("/")[2] || now.getFullYear().toString()

      for (const dailyResult of week.drawResultsDaily) {
        const rawDateStr = dailyResult.date
        const dateMatch = rawDateStr.match(/(\d{2})\/(\d{2})/)
        if (!dateMatch) continue

        const isoDate = `${year}-${dateMatch[2]}-${dateMatch[1]}`

        for (const draw of dailyResult.drawResults.standardDraws) {
          const apiDrawName = (draw.drawName || "").trim().toUpperCase()

          // Match draw name
          const isMatch = apiDrawName === targetClean || apiDrawName.startsWith(targetClean)

          if (!isMatch || !draw.winningNumbers || draw.winningNumbers.includes("..")) {
            continue
          }

          const winningNumbers = (draw.winningNumbers.match(/\d+/g) || []).map(Number).slice(0, 5)
          const machineNumbers = (draw.machineNumbers?.match(/\d+/g) || []).map(Number).slice(0, 5)

          if (winningNumbers.length === 5) {
            console.log(`[v0] Found result for ${drawName} on ${isoDate}:`, winningNumbers)

            // Insert into database
            const { error: insertError } = await supabase.from("draw_results").upsert(
              {
                draw_name: drawName,
                date: isoDate,
                gagnants: winningNumbers,
                machine: machineNumbers.length === 5 ? machineNumbers : null,
                version: 1,
              },
              {
                onConflict: "draw_name, date",
              },
            )

            if (!insertError) {
              importedResults.push({
                date: isoDate,
                gagnants: winningNumbers,
                machine: machineNumbers.length === 5 ? machineNumbers : null,
              })
            } else {
              console.error(`[v0] Insert error for ${isoDate}:`, insertError)
            }
          }
        }
      }
    }

    console.log(`[v0] Successfully imported ${importedResults.length} results for ${drawName}`)

    return NextResponse.json({
      success: true,
      imported: importedResults.length,
      results: importedResults,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("[Fetch External API] Error:", error)
    return NextResponse.json({ error: "Internal server error", details: String(error) }, { status: 500 })
  }
}

/**
 * GET /api/draws/fetch-external - Test endpoint
 */
export async function GET() {
  return NextResponse.json({
    message: "POST to this endpoint with { drawName, month? } to fetch external results",
    example: {
      drawName: "Reveil",
      month: "Janvier 2025",
    },
  })
}
