import { type NextRequest, NextResponse } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase-server"
import { NextRequest } from "next/server" // Declared the variable before using it

export const runtime = "edge"

interface DrawData {
  date: string
  gagnants: number[]
  machine?: number[]
}

interface AdvancedAnalytics {
  frequency: { number: number; count: number; percentage: number }[]
  gaps: { number: number; currentGap: number; maxGap: number; avgGap: number }[]
  pairs: { pair: [number, number]; count: number; probability: number }[]
  triplets: { triplet: [number, number, number]; count: number }[]
  sumDistribution: { range: string; count: number; percentage: number }[]
  parityAnalysis: { pattern: string; count: number; percentage: number }[]
  decadeDistribution: { decade: string; count: number; percentage: number }[]
  streaks: { number: number; currentStreak: number; maxStreak: number }[]
  entropy: number
  chiSquare: number
  hurstExponent: number
}

/**
 * API Route: Analyse statistique avancée
 * POST /api/analytics/advanced - Calcule des métriques avancées
 */
export async function POST(request: NextRequest) {
  try {
    const { drawName, history, limit = 100 } = await request.json()

    if (!drawName) {
      return NextResponse.json({ error: "Le nom du tirage est requis" }, { status: 400 })
    }

    let draws: DrawData[] = history

    // Si pas d'historique fourni, récupérer depuis Supabase
    if (!draws || draws.length === 0) {
      try {
        const supabase = await getSupabaseServerClient()
        const { data, error } = await supabase
          .from("draw_results")
          .select("date, gagnants, machine")
          .eq("draw_name", drawName)
          .order("date", { ascending: false })
          .limit(limit)

        if (error) throw error
        draws = data || []
      } catch {
        return NextResponse.json({ error: "Impossible de récupérer les données" }, { status: 500 })
      }
    }

    if (draws.length < 10) {
      return NextResponse.json({ error: "Données insuffisantes (min 10 tirages)" }, { status: 400 })
    }

    const analytics = calculateAdvancedAnalytics(draws.slice(0, limit))

    return NextResponse.json({
      success: true,
      drawName,
      analyzedDraws: draws.length,
      analytics,
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    console.error("[Analytics API] Error:", error)
    return NextResponse.json({ error: "Erreur lors de l'analyse", details: error.message }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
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

/**
 * Calcule toutes les métriques statistiques avancées
 */
function calculateAdvancedAnalytics(draws: DrawData[]): AdvancedAnalytics {
  const allNumbers = draws.flatMap((d) => d.gagnants)
  const totalDraws = draws.length

  // 1. Fréquences
  const freqMap: Record<number, number> = {}
  allNumbers.forEach((n) => (freqMap[n] = (freqMap[n] || 0) + 1))
  const frequency = Array.from({ length: 90 }, (_, i) => ({
    number: i + 1,
    count: freqMap[i + 1] || 0,
    percentage: Math.round(((freqMap[i + 1] || 0) / allNumbers.length) * 10000) / 100,
  })).sort((a, b) => b.count - a.count)

  // 2. Gaps (retards)
  const gaps = calculateGaps(draws)

  // 3. Paires fréquentes
  const pairs = calculatePairs(draws)

  // 4. Triplets fréquents
  const triplets = calculateTriplets(draws)

  // 5. Distribution des sommes
  const sumDistribution = calculateSumDistribution(draws)

  // 6. Analyse de parité
  const parityAnalysis = calculateParityAnalysis(draws)

  // 7. Distribution par dizaine
  const decadeDistribution = calculateDecadeDistribution(draws)

  // 8. Séries (streaks)
  const streaks = calculateStreaks(draws)

  // 9. Entropie de Shannon
  const entropy = calculateEntropy(freqMap, allNumbers.length)

  // 10. Test du Chi-carré
  const chiSquare = calculateChiSquare(freqMap, totalDraws)

  // 11. Exposant de Hurst
  const hurstExponent = calculateHurst(draws)

  return {
    frequency: frequency.slice(0, 20),
    gaps: gaps.slice(0, 20),
    pairs: pairs.slice(0, 15),
    triplets: triplets.slice(0, 10),
    sumDistribution,
    parityAnalysis,
    decadeDistribution,
    streaks: streaks.slice(0, 10),
    entropy,
    chiSquare,
    hurstExponent,
  }
}

function calculateGaps(draws: DrawData[]) {
  const gaps: { number: number; currentGap: number; maxGap: number; avgGap: number }[] = []

  for (let num = 1; num <= 90; num++) {
    let currentGap = 0
    let maxGap = 0
    const gapList: number[] = []
    let lastSeen = -1

    draws.forEach((d, idx) => {
      if (d.gagnants.includes(num)) {
        if (lastSeen !== -1) gapList.push(idx - lastSeen)
        lastSeen = idx
      }
    })

    // Gap actuel
    for (const d of draws) {
      if (d.gagnants.includes(num)) break
      currentGap++
    }

    maxGap = gapList.length > 0 ? Math.max(...gapList) : currentGap
    const avgGap = gapList.length > 0 ? gapList.reduce((a, b) => a + b, 0) / gapList.length : 0

    gaps.push({ number: num, currentGap, maxGap, avgGap: Math.round(avgGap * 10) / 10 })
  }

  return gaps.sort((a, b) => b.currentGap - a.currentGap)
}

function calculatePairs(draws: DrawData[]) {
  const pairCount: Record<string, number> = {}

  draws.forEach((d) => {
    const nums = d.gagnants.sort((a, b) => a - b)
    for (let i = 0; i < nums.length; i++) {
      for (let j = i + 1; j < nums.length; j++) {
        const key = `${nums[i]}-${nums[j]}`
        pairCount[key] = (pairCount[key] || 0) + 1
      }
    }
  })

  return Object.entries(pairCount)
    .map(([key, count]) => {
      const [a, b] = key.split("-").map(Number)
      return {
        pair: [a, b] as [number, number],
        count,
        probability: Math.round((count / draws.length) * 10000) / 100,
      }
    })
    .sort((a, b) => b.count - a.count)
}

function calculateTriplets(draws: DrawData[]) {
  const tripletCount: Record<string, number> = {}

  draws.forEach((d) => {
    const nums = d.gagnants.sort((a, b) => a - b)
    for (let i = 0; i < nums.length; i++) {
      for (let j = i + 1; j < nums.length; j++) {
        for (let k = j + 1; k < nums.length; k++) {
          const key = `${nums[i]}-${nums[j]}-${nums[k]}`
          tripletCount[key] = (tripletCount[key] || 0) + 1
        }
      }
    }
  })

  return Object.entries(tripletCount)
    .map(([key, count]) => {
      const [a, b, c] = key.split("-").map(Number)
      return { triplet: [a, b, c] as [number, number, number], count }
    })
    .sort((a, b) => b.count - a.count)
}

function calculateSumDistribution(draws: DrawData[]) {
  const ranges = [
    { min: 0, max: 150, label: "< 150" },
    { min: 150, max: 200, label: "150-200" },
    { min: 200, max: 250, label: "200-250" },
    { min: 250, max: 300, label: "250-300" },
    { min: 300, max: 450, label: "> 300" },
  ]

  const counts: Record<string, number> = {}
  ranges.forEach((r) => (counts[r.label] = 0))

  draws.forEach((d) => {
    const sum = d.gagnants.reduce((a, b) => a + b, 0)
    for (const r of ranges) {
      if (sum >= r.min && sum < r.max) {
        counts[r.label]++
        break
      }
    }
  })

  return ranges.map((r) => ({
    range: r.label,
    count: counts[r.label],
    percentage: Math.round((counts[r.label] / draws.length) * 100),
  }))
}

function calculateParityAnalysis(draws: DrawData[]) {
  const patterns: Record<string, number> = {}

  draws.forEach((d) => {
    const odds = d.gagnants.filter((n) => n % 2 !== 0).length
    const evens = 5 - odds
    const pattern = `${odds}I/${evens}P`
    patterns[pattern] = (patterns[pattern] || 0) + 1
  })

  return Object.entries(patterns)
    .map(([pattern, count]) => ({
      pattern,
      count,
      percentage: Math.round((count / draws.length) * 100),
    }))
    .sort((a, b) => b.count - a.count)
}

function calculateDecadeDistribution(draws: DrawData[]) {
  const decades = ["1-10", "11-20", "21-30", "31-40", "41-50", "51-60", "61-70", "71-80", "81-90"]
  const counts: number[] = new Array(9).fill(0)

  draws.forEach((d) => {
    d.gagnants.forEach((n) => {
      const decadeIdx = Math.min(Math.floor((n - 1) / 10), 8)
      counts[decadeIdx]++
    })
  })

  const total = counts.reduce((a, b) => a + b, 0)
  return decades.map((decade, i) => ({
    decade,
    count: counts[i],
    percentage: Math.round((counts[i] / total) * 100),
  }))
}

function calculateStreaks(draws: DrawData[]) {
  const streaks: { number: number; currentStreak: number; maxStreak: number }[] = []

  for (let num = 1; num <= 90; num++) {
    let currentStreak = 0
    let maxStreak = 0
    let streak = 0

    draws.forEach((d) => {
      if (d.gagnants.includes(num)) {
        streak++
        maxStreak = Math.max(maxStreak, streak)
      } else {
        streak = 0
      }
    })

    // Current streak
    for (const d of draws) {
      if (d.gagnants.includes(num)) currentStreak++
      else break
    }

    if (maxStreak > 1) {
      streaks.push({ number: num, currentStreak, maxStreak })
    }
  }

  return streaks.sort((a, b) => b.maxStreak - a.maxStreak)
}

function calculateEntropy(freqMap: Record<number, number>, total: number): number {
  let entropy = 0
  for (let i = 1; i <= 90; i++) {
    const p = (freqMap[i] || 0) / total
    if (p > 0) {
      entropy -= p * Math.log2(p)
    }
  }
  const maxEntropy = Math.log2(90)
  return Math.round((entropy / maxEntropy) * 100) / 100
}

function calculateChiSquare(freqMap: Record<number, number>, totalDraws: number): number {
  const expected = (totalDraws * 5) / 90
  let chiSq = 0

  for (let i = 1; i <= 90; i++) {
    const observed = freqMap[i] || 0
    chiSq += Math.pow(observed - expected, 2) / expected
  }

  return Math.round(chiSq * 100) / 100
}

function calculateHurst(draws: DrawData[]): number {
  // Simplified Hurst exponent using R/S analysis
  if (draws.length < 20) return 0.5

  const series = draws.map((d) => d.gagnants.reduce((a, b) => a + b, 0))
  const n = series.length
  const mean = series.reduce((a, b) => a + b, 0) / n

  // Calculate cumulative deviations
  let cumDev = 0
  let maxDev = -Infinity
  let minDev = Infinity
  const deviations: number[] = []

  series.forEach((val) => {
    cumDev += val - mean
    deviations.push(cumDev)
    maxDev = Math.max(maxDev, cumDev)
    minDev = Math.min(minDev, cumDev)
  })

  const range = maxDev - minDev
  const stdDev = Math.sqrt(series.map((x) => Math.pow(x - mean, 2)).reduce((a, b) => a + b, 0) / n)

  if (stdDev === 0) return 0.5

  const rs = range / stdDev
  const hurst = Math.log(rs) / Math.log(n)

  return Math.round(Math.max(0, Math.min(1, hurst)) * 100) / 100
}
