import { type NextRequest, NextResponse } from "next/server"
import { generateText } from "ai"

export const runtime = "edge"

/**
 * API Route: Oracle AI Analysis
 * POST /api/oracle/analyze - Génère une analyse IA approfondie
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { drawName, history, contextType = "prediction" } = body

    if (!drawName || !history || history.length < 10) {
      return NextResponse.json(
        { error: "Données insuffisantes : drawName et au moins 10 tirages requis" },
        { status: 400 },
      )
    }

    // Préparer le contexte pour l'IA
    const historyContext = history
      .slice(0, 25)
      .map(
        (h: any, idx: number) =>
          `T-${idx}: Gagnants[${h.gagnants.join(",")}] Machine[${h.machine?.join(",") || "N/A"}] (${h.date})`,
      )
      .join("\n")

    // Calculs statistiques de base pour enrichir le prompt
    const allNumbers = history.slice(0, 50).flatMap((h: any) => h.gagnants)
    const frequency: Record<number, number> = {}
    allNumbers.forEach((n: number) => (frequency[n] = (frequency[n] || 0) + 1))
    const sortedFreq = Object.entries(frequency)
      .sort((a, b) => Number(b[1]) - Number(a[1]))
      .slice(0, 10)
    const hotNumbers = sortedFreq.map(([n]) => Number(n))

    // Calcul des gaps
    const gaps: Record<number, number> = {}
    for (let i = 1; i <= 90; i++) {
      let gap = 0
      for (const draw of history) {
        if (draw.gagnants.includes(i)) break
        gap++
      }
      gaps[i] = gap
    }
    const criticalGaps = Object.entries(gaps)
      .filter(([, g]) => g >= 15)
      .sort((a, b) => Number(b[1]) - Number(a[1]))
      .slice(0, 5)
      .map(([n, g]) => `${n}(gap:${g})`)

    const systemPrompt = `Tu es l'Oracle Nexus, un expert en analyse stochastique de loteries africaines. 
Tu analyses le tirage "${drawName}" avec une approche scientifique rigoureuse basée sur :
- L'analyse spectrale des séquences
- Les chaînes de Markov pour les transitions
- La détection de patterns (miroirs, voisins, suites)
- L'analyse de corrélation machine/gagnants

IMPORTANT: Réponds UNIQUEMENT en JSON valide. Pas de texte avant ou après le JSON.`

    const userPrompt = `Analyse ce flux de données pour ${drawName}:

HISTORIQUE (25 derniers tirages):
${historyContext}

STATISTIQUES CALCULÉES:
- Numéros chauds (top 10): ${hotNumbers.join(", ")}
- Numéros en zone critique (gap >= 15): ${criticalGaps.join(", ") || "Aucun"}

TYPE D'ANALYSE: ${contextType}

Génère une analyse JSON avec cette structure exacte:
{
  "logicalAnalysis": "Analyse détaillée du comportement du flux",
  "patternType": "Type de pattern dominant détecté",
  "detectedPatterns": ["liste des patterns identifiés"],
  "anomalies": ["anomalies statistiques détectées"],
  "strategicAdvice": "Conseil stratégique personnalisé",
  "suggestedFocus": [5 numéros recommandés entre 1 et 90],
  "confidenceFactors": {
    "spectralStability": score 0-100,
    "markovCoherence": score 0-100,
    "patternStrength": score 0-100
  },
  "riskAssessment": "LOW|MEDIUM|HIGH",
  "intuitionScore": score global 0-100
}`

    const { text } = await generateText({
      model: "anthropic/claude-sonnet-4-20250514",
      system: systemPrompt,
      prompt: userPrompt,
      temperature: 0.7,
      maxTokens: 1500,
    })

    // Parser la réponse JSON
    let analysis
    try {
      // Nettoyer la réponse si elle contient du texte autour du JSON
      const jsonMatch = text.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        analysis = JSON.parse(jsonMatch[0])
      } else {
        throw new Error("No JSON found in response")
      }
    } catch {
      // Fallback si le parsing échoue
      analysis = {
        logicalAnalysis: text,
        patternType: "Analyse Textuelle",
        detectedPatterns: [],
        anomalies: [],
        strategicAdvice: "Analyse en mode dégradé - Consultez les statistiques locales.",
        suggestedFocus: hotNumbers.slice(0, 5),
        confidenceFactors: { spectralStability: 50, markovCoherence: 50, patternStrength: 50 },
        riskAssessment: "MEDIUM",
        intuitionScore: 55,
      }
    }

    return NextResponse.json({
      success: true,
      analysis,
      metadata: {
        drawName,
        historyDepth: history.length,
        generatedAt: new Date().toISOString(),
        model: "claude-sonnet-4",
      },
    })
  } catch (error) {
    console.error("[Oracle API] Error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Analyse Oracle indisponible",
        fallback: {
          logicalAnalysis: "Service Oracle temporairement indisponible. Utilisez l'analyse locale.",
          suggestedFocus: [],
          intuitionScore: 0,
        },
      },
      { status: 500 },
    )
  }
}
