import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

interface FeedbackPayload {
  prediction_id: string
  draw_name: string
  predicted_numbers: number[]
  actual_numbers: number[]
  user_rating?: number
  comment?: string
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    const supabase = createClient(supabaseUrl, supabaseKey)

    const payload: FeedbackPayload = await req.json()
    const { prediction_id, draw_name, predicted_numbers, actual_numbers, user_rating, comment } = payload

    if (!prediction_id || !draw_name || !predicted_numbers || !actual_numbers) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Calculate match statistics
    const matched = predicted_numbers.filter(n => actual_numbers.includes(n))
    const matchRate = predicted_numbers.length > 0 ? matched.length / predicted_numbers.length : 0

    // Determine proximity scores (numbers within +/- 1 or 2 of actual)
    const proximityHits = predicted_numbers.filter(n =>
      actual_numbers.some(a => Math.abs(a - n) <= 2 && !matched.includes(n))
    )

    // Calculate algo-level performance from prediction breakdown
    const { data: predData } = await supabase
      .from("predictions")
      .select("breakdown, confidence")
      .eq("id", prediction_id)
      .single()

    const algoScores: Record<string, number> = {}
    if (predData?.breakdown) {
      for (const [algo, nums] of Object.entries(predData.breakdown as Record<string, number[]>)) {
        if (Array.isArray(nums)) {
          const algoMatches = nums.filter(n => actual_numbers.includes(n))
          algoScores[algo] = nums.length > 0 ? algoMatches.length / nums.length : 0
        }
      }
    }

    // Save feedback
    const feedbackRecord = {
      id: crypto.randomUUID(),
      prediction_id,
      draw_name,
      predicted_numbers,
      actual_numbers,
      matched_numbers: matched,
      matched_count: matched.length,
      match_rate: matchRate,
      proximity_hits: proximityHits,
      algo_scores: algoScores,
      user_rating: user_rating || null,
      comment: comment || null,
      confidence_was: predData?.confidence || null,
      created_at: new Date().toISOString(),
    }

    const { error: insertError } = await supabase
      .from("prediction_feedback")
      .upsert(feedbackRecord)

    if (insertError) throw insertError

    // Update algo performance tracking
    for (const [algo, score] of Object.entries(algoScores)) {
      const { data: existing } = await supabase
        .from("algo_weights_history")
        .select("*")
        .eq("draw_name", draw_name)
        .eq("algo_name", algo)
        .order("created_at", { ascending: false })
        .limit(1)
        .single()

      const prevWeight = existing?.weight || 1.0
      // RLHF adjustment: increase weight for good performers, decrease for bad
      const adjustment = score > 0.3 ? 0.05 : score > 0 ? 0.02 : -0.03
      const newWeight = Math.max(0.1, Math.min(3.0, prevWeight + adjustment))

      await supabase.from("algo_weights_history").insert({
        id: crypto.randomUUID(),
        draw_name,
        algo_name: algo,
        weight: newWeight,
        previous_weight: prevWeight,
        match_rate: score,
        feedback_id: feedbackRecord.id,
        created_at: new Date().toISOString(),
      })
    }

    // Generate learning summary
    const summary = {
      matchedCount: matched.length,
      totalPredicted: predicted_numbers.length,
      matchRate: Math.round(matchRate * 100),
      proximityHits: proximityHits.length,
      bestAlgo: Object.entries(algoScores).sort(([, a], [, b]) => b - a)[0]?.[0] || "none",
      worstAlgo: Object.entries(algoScores).sort(([, a], [, b]) => a - b)[0]?.[0] || "none",
      algoAdjustments: Object.fromEntries(
        Object.entries(algoScores).map(([algo, score]) => [algo, score > 0.3 ? "boosted" : score > 0 ? "stable" : "reduced"])
      ),
      confidenceCalibration: predData?.confidence
        ? Math.abs(predData.confidence / 100 - matchRate) < 0.2
          ? "well-calibrated"
          : predData.confidence / 100 > matchRate
            ? "overconfident"
            : "underconfident"
        : "unknown",
    }

    return new Response(
      JSON.stringify({ success: true, feedback: feedbackRecord, summary }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message || "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
