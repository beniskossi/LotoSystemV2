import { type NextRequest, NextResponse } from "next/server"

export const runtime = "edge"

/**
 * API Route to fetch lottery results from lotobonheur.ci
 * This replaces the Supabase Edge Function approach
 */
export async function POST(request: NextRequest) {
  try {
    const { month } = await request.json()

    console.log("[API] Fetching results for month:", month)

    // Call the official API
    const baseUrl = "https://lotobonheur.ci/api/results"
    const url = month ? `${baseUrl}?month=${encodeURIComponent(month)}` : baseUrl

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        Accept: "application/json",
        Referer: "https://lotobonheur.ci/resultats",
      },
    })

    if (!response.ok) {
      console.error("[API] External API error:", response.statusText)
      return NextResponse.json(
        { success: false, error: "Failed to fetch from external API" },
        { status: response.status },
      )
    }

    const data = await response.json()

    console.log("[API] Successfully fetched results")

    return NextResponse.json(data, {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    })
  } catch (error) {
    console.error("[API] Error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const month = searchParams.get("month")

  try {
    console.log("[API] GET request for month:", month)

    const baseUrl = "https://lotobonheur.ci/api/results"
    const url = month ? `${baseUrl}?month=${encodeURIComponent(month)}` : baseUrl

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        Accept: "application/json",
        Referer: "https://lotobonheur.ci/resultats",
      },
    })

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: "Failed to fetch from external API" },
        { status: response.status },
      )
    }

    const data = await response.json()

    return NextResponse.json(data, {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    })
  } catch (error) {
    console.error("[API] Error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
