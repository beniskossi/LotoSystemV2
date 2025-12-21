import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })

  try {
    const { month } = await req.json()
    if (!month) throw new Error("Paramètre 'month' requis.")

    console.log(`[Proxy] Fetching results for month: ${month}`)

    const targetUrl = `https://lotobonheur.ci/api/results?month=${encodeURIComponent(month)}`

    const response = await fetch(targetUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
    })

    if (!response.ok) {
      console.error(`[Proxy] API error: ${response.status} ${response.statusText}`)
      throw new Error(`Erreur API distante: ${response.status}`)
    }

    const data = await response.json()

    const drawsResultsWeekly = data.drawsResultsWeekly || []
    console.log(`[Proxy] Successfully fetched ${drawsResultsWeekly.length} weeks of results`)

    return new Response(
      JSON.stringify({
        success: true,
        drawsResultsWeekly,
        timestamp: new Date().toISOString(),
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    )
  } catch (error: any) {
    console.error(`[Proxy] Error:`, error.message)
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200, // On retourne 200 pour que le client gère l'objet success: false
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    )
  }
})
