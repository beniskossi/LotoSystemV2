import { type NextRequest, NextResponse } from "next/server"
import { ExternalProviderService } from "@/services/lotobonheurService"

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

    const results = await ExternalProviderService.fetchResultsByMonth(month || undefined)

    console.log("[v0] Successfully fetched results:", results.length)

    return NextResponse.json({
      success: true,
      data: results,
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
