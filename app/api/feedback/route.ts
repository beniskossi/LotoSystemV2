import { NextRequest, NextResponse } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase-server"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { predictionId, drawName, predictedNumbers, actualNumbers, userRating, comment } = body

    if (!predictionId || !drawName || !predictedNumbers || !actualNumbers) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Calculate match statistics locally
    const matched = predictedNumbers.filter((n: number) => actualNumbers.includes(n))
    const matchRate = predictedNumbers.length > 0 ? matched.length / predictedNumbers.length : 0
    const proximityHits = predictedNumbers.filter((n: number) =>
      actualNumbers.some((a: number) => Math.abs(a - n) <= 2 && !matched.includes(n))
    )

    try {
      // Try Supabase Edge Function first
      const supabase = await getSupabaseServerClient()
      const { data, error } = await supabase.functions.invoke("process-rlhf", {
        body: {
          prediction_id: predictionId,
          draw_name: drawName,
          predicted_numbers: predictedNumbers,
          actual_numbers: actualNumbers,
          user_rating: userRating,
          comment,
        },
      })

      if (!error && data) {
        return NextResponse.json(data)
      }
    } catch {
      // Edge function not available, fall through to local processing
    }

    // Fallback: save directly to Supabase tables
    try {
      const supabase = await getSupabaseServerClient()
      
      const feedbackRecord = {
        id: crypto.randomUUID(),
        prediction_id: predictionId,
        draw_name: drawName,
        predicted_numbers: predictedNumbers,
        actual_numbers: actualNumbers,
        matched_numbers: matched,
        matched_count: matched.length,
        match_rate: matchRate,
        proximity_hits: proximityHits,
        user_rating: userRating || null,
        comment: comment || null,
        created_at: new Date().toISOString(),
      }

      await supabase.from("prediction_feedback").upsert(feedbackRecord)
    } catch {
      // Supabase not available
    }

    // Return local computation
    const summary = {
      matchedCount: matched.length,
      totalPredicted: predictedNumbers.length,
      matchRate: Math.round(matchRate * 100),
      proximityHits: proximityHits.length,
      confidenceCalibration: "local-only",
    }

    return NextResponse.json({ success: true, summary })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Server error" }, { status: 500 })
  }
}
