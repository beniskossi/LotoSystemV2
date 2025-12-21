import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase"
import { exec } from "child_process"
import { promisify } from "util"

const execPromise = promisify(exec)

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  try {
    const { drawName, limit = 100 } = await request.json()

    if (!drawName) {
      return NextResponse.json({ error: "Le nom du tirage est requis" }, { status: 400 })
    }

    console.log("[v0] Fetching draw data for advanced analytics:", drawName)

    // Récupération des données depuis Supabase
    const supabase = createClient()
    const { data: draws, error } = await supabase
      .from("draw_results")
      .select("*")
      .eq("draw_name", drawName)
      .order("draw_date", { ascending: false })
      .limit(limit)

    if (error) {
      console.error("[v0] Supabase error:", error)
      return NextResponse.json({ error: "Erreur lors de la récupération des données" }, { status: 500 })
    }

    if (!draws || draws.length === 0) {
      return NextResponse.json({ error: "Aucune donnée disponible pour ce tirage" }, { status: 404 })
    }

    console.log("[v0] Processing", draws.length, "draws")

    // Préparation des données au format Python
    const pythonData = draws.map((draw) => ({
      date: draw.draw_date,
      gagnants: draw.numbers,
    }))

    const jsonData = JSON.stringify(pythonData)

    console.log("[v0] Executing Python analyzer...")

    // Exécution du script Python
    const { stdout, stderr } = await execPromise(`python3 scripts/loto_analyzer.py '${jsonData.replace(/'/g, "\\'")}'`)

    if (stderr) {
      console.error("[v0] Python stderr:", stderr)
    }

    console.log("[v0] Python analysis completed")

    const result = JSON.parse(stdout)

    return NextResponse.json({
      success: true,
      drawName,
      analyzedDraws: draws.length,
      analytics: result,
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    console.error("[v0] Advanced analytics error:", error)
    return NextResponse.json(
      {
        error: "Erreur lors de l'analyse avancée",
        details: error.message,
      },
      { status: 500 },
    )
  }
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const drawName = searchParams.get("drawName")
  const limit = Number.parseInt(searchParams.get("limit") || "100")

  if (!drawName) {
    return NextResponse.json({ error: "Le paramètre drawName est requis" }, { status: 400 })
  }

  return POST(
    new NextRequest(request.url, {
      method: "POST",
      body: JSON.stringify({ drawName, limit }),
    }),
  )
}
