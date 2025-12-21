import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase"

/**
 * API Route pour récupérer tous les résultats via l'API officielle
 * GET /api/lottery/fetch-all?month=Janvier%202025
 */
export async function GET(request: NextRequest) {
  console.log("[v0] /api/lottery/fetch-all called")

  try {
    const searchParams = request.nextUrl.searchParams
    const month = searchParams.get("month")

    console.log("[v0] Month parameter:", month)

    const supabase = createClient()

    const { data, error } = await supabase.functions.invoke("proxy-results", {
      body: { month: month || undefined },
    })

    if (error) {
      console.error("[v0] Supabase function error:", error)
      return NextResponse.json(
        { success: false, error: "Failed to fetch from external API", details: error },
        { status: 500 },
      )
    }

    if (!data || !data.success) {
      console.error("[v0] External API returned unsuccessful response")
      return NextResponse.json({ success: false, error: "External API returned no data" }, { status: 502 })
    }

    console.log("[v0] Successfully fetched results, weeks:", data.drawsResultsWeekly?.length)

    return NextResponse.json({
      success: true,
      data: data.drawsResultsWeekly,
      month: month || "current",
    })
  } catch (error) {
    console.error("[v0] Error in fetch-all route:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}
