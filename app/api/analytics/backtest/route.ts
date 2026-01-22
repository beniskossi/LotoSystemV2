import { type NextRequest, NextResponse } from "next/server"

export const runtime = "edge"

interface BacktestResult {
  date: string
  predicted: number[]
  actual: number[]
  hits: number
  hitNumbers: number[]
}

interface BacktestSummary {
  totalTests: number
  avgHits: number
  maxHits: number
  minHits: number
  hitDistribution: Record<number, number>
  brierScore: number
  reliability: number
  bestPerformance: BacktestResult
  worstPerformance: BacktestResult
}

/**
 * API Route: Backtesting des algorithmes de prédiction
 * POST /api/analytics/backtest - Exécute un backtest complet
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { drawName, history, weights, testDepth = 30 } = body

    if (!drawName || !history || history.length < testDepth + 10) {
      return NextResponse.json(
        { error: `Données insuffisantes : au moins ${testDepth + 10} tirages requis` },
        { status: 400 },
      )
    }

    const results: BacktestResult[] = []
    const hitDistribution: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }

    // Simuler les prédictions pour chaque tirage historique
    for (let i = 0; i < testDepth; i++) {
      const testDate = history[i]
      const trainingData = history.slice(i + 1, i + 51) // 50 tirages pour l'entraînement

      if (trainingData.length < 20) continue

      // Algorithme de prédiction simplifié (réplique la logique du frontend)
      const predicted = simulatePrediction(trainingData, weights)
      const actual = testDate.gagnants
      const hitNumbers = predicted.filter((n: number) => actual.includes(n))
      const hits = hitNumbers.length

      results.push({
        date: testDate.date,
        predicted,
        actual,
        hits,
        hitNumbers,
      })

      hitDistribution[hits] = (hitDistribution[hits] || 0) + 1
    }

    if (results.length === 0) {
      return NextResponse.json({ error: "Aucun résultat de backtest généré" }, { status: 400 })
    }

    // Calculer les métriques
    const totalHits = results.reduce((sum, r) => sum + r.hits, 0)
    const avgHits = totalHits / results.length
    const maxHits = Math.max(...results.map((r) => r.hits))
    const minHits = Math.min(...results.map((r) => r.hits))

    // Score de Brier (mesure de calibration)
    const brierScore = calculateBrierScore(results)

    // Fiabilité (% de prédictions avec >= 2 hits)
    const reliableCount = results.filter((r) => r.hits >= 2).length
    const reliability = (reliableCount / results.length) * 100

    const bestPerformance = results.reduce((best, r) => (r.hits > best.hits ? r : best), results[0])
    const worstPerformance = results.reduce((worst, r) => (r.hits < worst.hits ? r : worst), results[0])

    const summary: BacktestSummary = {
      totalTests: results.length,
      avgHits: Math.round(avgHits * 100) / 100,
      maxHits,
      minHits,
      hitDistribution,
      brierScore: Math.round(brierScore * 1000) / 1000,
      reliability: Math.round(reliability * 10) / 10,
      bestPerformance,
      worstPerformance,
    }

    return NextResponse.json({
      success: true,
      summary,
      results: results.slice(0, 10), // Retourner les 10 premiers pour inspection
      metadata: {
        drawName,
        testDepth,
        weightsUsed: weights,
        generatedAt: new Date().toISOString(),
      },
    })
  } catch (error) {
    console.error("[Backtest API] Error:", error)
    return NextResponse.json({ error: "Erreur lors du backtesting" }, { status: 500 })
  }
}

/**
 * Simule une prédiction basée sur les données d'entraînement
 */
function simulatePrediction(
  trainingData: Array<{ gagnants: number[]; machine?: number[] }>,
  weights: Record<string, number> = {},
): number[] {
  const scores: Record<number, number> = {}

  // Initialiser les scores
  for (let i = 1; i <= 90; i++) {
    scores[i] = 0
  }

  const freqWeight = weights.frequency || 0.25
  const momentumWeight = weights.momentum || 0.2
  const gapWeight = weights.gap_velocity || 0.2
  const markovWeight = weights.markov || 0.15

  // Fréquence (50 derniers tirages)
  trainingData.slice(0, 50).forEach((d, idx) => {
    const recency = 1 - idx * 0.02
    d.gagnants.forEach((n) => {
      scores[n] += freqWeight * 10 * recency
    })
  })

  // Momentum (10 derniers tirages)
  trainingData.slice(0, 10).forEach((d, idx) => {
    const weight = (10 - idx) * momentumWeight
    d.gagnants.forEach((n) => {
      scores[n] += weight
    })
  })

  // Gap velocity (numéros en retard)
  const gaps: Record<number, number> = {}
  for (let i = 1; i <= 90; i++) {
    let gap = 0
    for (const draw of trainingData) {
      if (draw.gagnants.includes(i)) break
      gap++
    }
    gaps[i] = gap
    // Boost pour les numéros en zone critique (gap 10-20)
    if (gap >= 10 && gap <= 20) {
      scores[i] += gapWeight * gap * 0.5
    }
  }

  // Markov simplifié (transitions depuis le dernier tirage)
  const lastDraw = trainingData[0].gagnants
  lastDraw.forEach((leader) => {
    // Chercher les suiveurs fréquents
    const followers: Record<number, number> = {}
    trainingData.slice(1).forEach((d, idx) => {
      if (d.gagnants.includes(leader) && idx < trainingData.length - 1) {
        const nextDraw = trainingData[idx]
        nextDraw.gagnants.forEach((f) => {
          if (f !== leader) followers[f] = (followers[f] || 0) + 1
        })
      }
    })
    // Appliquer le boost Markov
    Object.entries(followers).forEach(([n, count]) => {
      scores[Number(n)] += markovWeight * count * 2
    })
  })

  // Sélectionner les 5 meilleurs
  const sorted = Object.entries(scores)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([n]) => Number(n))
    .sort((a, b) => a - b)

  return sorted
}

/**
 * Calcule le score de Brier pour évaluer la calibration
 */
function calculateBrierScore(results: BacktestResult[]): number {
  let totalError = 0

  results.forEach((r) => {
    // Probabilité implicite : si on prédit 5 numéros sur 90
    const expectedHitRate = 5 / 90
    const actualHitRate = r.hits / 5
    const error = Math.pow(actualHitRate - expectedHitRate, 2)
    totalError += error
  })

  return totalError / results.length
}
