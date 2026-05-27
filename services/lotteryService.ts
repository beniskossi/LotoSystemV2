import type {
  DrawResult,
  NumberFrequency,
  NumberRegularity,
  MathAnalysisReport,
  TopFollowerAnalysis,
  TriggerChain,
  NumberGap,
} from "../types"
import { getResults as getCachedResults, saveResults as saveResultsToCache } from "./cacheService"
import { ALL_DRAWS, DRAW_SCHEDULE } from "../constants"
import { supabase, isSupabaseConfigured } from "./supabaseClient"
import {
  calculateRunsTest,
  calculateRegularity,
  calculateCorrelationMatrixAsync,
  calculateSpectralMetricsAsync,
  calculateMarkovProbabilities,
} from "./mathService"
import { SyncManager } from "./syncManager"
import { ExternalProviderService } from "./lotobonheurService"

export { calculateRegularity } from "./mathService"

const memoryCache: Record<string, DrawResult[]> = {}
const LAST_SYNC_KEY = "lotopro_last_external_sync"
const SYNC_THROTTLE_MS = 5 * 60 * 1000

const toISODate = (dateStr: string): string => {
  if (!dateStr) return ""
  const cleanStr = dateStr.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleanStr)) return cleanStr
  const parts = cleanStr.split("/")
  if (parts.length === 3) {
    const d = parts[0].padStart(2, "0")
    const m = parts[1].padStart(2, "0")
    let y = parts[2]
    if (y.length === 2) y = (Number.parseInt(y) <= (new Date().getFullYear() % 100) + 1 ? "20" : "19") + y
    return `${y}-${m}-${d}`
  }
  return ""
}

const toDisplayDate = (dateStr: string): string => {
  const iso = toISODate(dateStr)
  if (!iso) return dateStr
  const [y, m, d] = iso.split("-")
  return `${d}/${m}/${y}`
}

const sortResultsDesc = (results: DrawResult[]): DrawResult[] => {
  return [...results].sort((a, b) => toISODate(b.date).localeCompare(toISODate(a.date)))
}

export const runPrefetchingPipeline = async () => {
  const next = getNextScheduledDraw()
  if (!next) return
  const now = new Date()
  const [h, m] = next.time.split(":").map(Number)
  const nextDate = new Date()
  nextDate.setHours(h, m, 0, 0)
  const diffMin = (nextDate.getTime() - now.getTime()) / 60000
  if (diffMin > 0 && diffMin < 20) {
    const { data } = await fetchResults(next.name, true)
    if (data.length > 30) {
      calculateSpectralMetricsAsync(data, next.name)
      calculateCorrelationMatrixAsync(data, next.name)
    }
  } else {
    const upcoming = ALL_DRAWS.slice(0, 3)
    upcoming.forEach((d) => fetchResults(d.name))
  }
}

export const fetchResults = async (
  drawName: string,
  forceRefresh = false,
): Promise<{ data: DrawResult[]; source: string }> => {
  const cleanName = drawName.trim()
  if (!forceRefresh && memoryCache[cleanName]?.length > 0) return { data: memoryCache[cleanName], source: "mem-cache" }

  const cachedData = (await getCachedResults(cleanName)) || []
  let finalData = [...cachedData]
  let source = "local"

  if (isSupabaseConfigured() && navigator.onLine) {
    try {
      const { data: dbData, error } = await supabase
        .from("draw_results")
        .select("*")
        .eq("draw_name", cleanName)
        .order("date", { ascending: false })
        .limit(500)
      if (!error && dbData) {
        finalData = dbData.map((row: any) => ({
          id: row.id,
          date: toDisplayDate(row.date),
          gagnants: row.gagnants,
          machine: row.machine,
          version: row.version,
        }))
        source = "supabase"
      }
    } catch (err) {}
  }

  finalData = sortResultsDesc(finalData)
  if (finalData.length > 0) {
    memoryCache[cleanName] = finalData
    await saveResultsToCache(cleanName, finalData)
  }
  return { data: finalData, source }
}

/**
 * AJOUT MANUEL : Synchronise immédiatement avec Supabase via SyncManager.
 */
export const addResult = async (drawName: string, result: Omit<DrawResult, "id">) => {
  const cleanName = drawName.trim()
  const isoDate = toISODate(result.date)

  if (memoryCache[cleanName]?.some((r) => toISODate(r.date) === isoDate)) {
    return memoryCache[cleanName].find((r) => toISODate(r.date) === isoDate)!
  }

  const newId = crypto.randomUUID()
  const fullResult: DrawResult = { ...result, id: newId, date: toDisplayDate(isoDate), version: 1 }

  if (isSupabaseConfigured()) {
    await SyncManager.scheduleUpsert(
      "draw_results",
      {
        draw_name: cleanName,
        date: isoDate,
        gagnants: result.gagnants,
        machine: result.machine || [],
        version: 1,
      },
      { onConflict: "draw_name, date" },
    )
  }

  const current = memoryCache[cleanName] || []
  const updated = sortResultsDesc([fullResult, ...current])
  memoryCache[cleanName] = updated
  await saveResultsToCache(cleanName, updated)

  window.dispatchEvent(new CustomEvent("LOTTERY_UPDATE", { detail: fullResult }))
  return fullResult
}

/**
 * IMPORTATION DE MASSE (JSON/CSV) : Traitement par paquets pour Supabase.
 */
export const bulkAddResults = async (drawName: string, data: Omit<DrawResult, "id">[]) => {
  const cleanName = drawName.trim()
  const tasks = data.map((r) => ({
    draw_name: cleanName,
    date: toISODate(r.date),
    gagnants: r.gagnants,
    machine: r.machine || [],
    version: 1,
  }))

  if (isSupabaseConfigured()) {
    // Envoi par paquets de 50 pour la stabilité Cloud
    for (let i = 0; i < tasks.length; i += 50) {
      const chunk = tasks.slice(i, i + 50)
      await SyncManager.scheduleUpsert("draw_results", chunk, { onConflict: "draw_name, date" })
    }
  }

  delete memoryCache[cleanName]
  await fetchResults(cleanName, true)
  window.dispatchEvent(new CustomEvent("LOTTERY_UPDATE", { detail: { bulk: true, drawName: cleanName } }))
}

/**
 * MODIFICATION : Synchronise les changements.
 */
export const updateResult = async (drawName: string, result: DrawResult) => {
  const cleanName = drawName.trim()
  const isoDate = toISODate(result.date)

  if (isSupabaseConfigured()) {
    await SyncManager.scheduleUpsert("draw_results", {
      id: result.id,
      draw_name: cleanName,
      date: isoDate,
      gagnants: result.gagnants,
      machine: result.machine || [],
    })
  }

  delete memoryCache[cleanName]
  await fetchResults(cleanName, true)
  window.dispatchEvent(new CustomEvent("LOTTERY_UPDATE", { detail: result }))
  return result
}

/**
 * SUPPRESSION : Synchronise la suppression.
 */
export const deleteResult = async (drawName: string, id: string) => {
  if (isSupabaseConfigured()) await SyncManager.scheduleDelete("draw_results", id)
  delete memoryCache[drawName.trim()]
  window.dispatchEvent(new CustomEvent("LOTTERY_UPDATE", { detail: { id, deleted: true } }))
}

// Fonctions utilitaires restantes...
export const checkAndSyncTodaysResults = async (force = false) => {
  console.log("[v0] Starting daily sync check...")

  if (!navigator.onLine) {
    console.log("[v0] Offline - skipping sync")
    return
  }

  const lastSync = Number.parseInt(localStorage.getItem(LAST_SYNC_KEY) || "0")

  if (!force && Date.now() - lastSync < SYNC_THROTTLE_MS) {
    console.log("[v0] Sync throttled - last sync was recent")
    return
  }

  const days = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"]
  const today = days[new Date().getDay()]
  const schedule = DRAW_SCHEDULE[today] || {}
  const todaysDrawNames = new Set(Object.values(schedule))

  console.log(`[v0] Syncing real draws for ${today}:`, Array.from(todaysDrawNames))

  let successCount = 0
  let errorCount = 0

  try {
    // Une seule requête mensuelle pour tous les tirages du jour
    const allResults = await ExternalProviderService.fetchAllResultsByMonth()
    const byDraw = new Map<string, Omit<DrawResult, "id">[]>()

    for (const r of allResults) {
      if (!todaysDrawNames.has(r.drawName)) continue
      const arr = byDraw.get(r.drawName) || []
      const { drawName: _dn, ...rest } = r
      arr.push(rest)
      byDraw.set(r.drawName, arr)
    }

    for (const [name, results] of byDraw.entries()) {
      console.log(`[v0] Real results for ${name}: ${results.length}`)
      for (const r of results) {
        try {
          await addResult(name, r)
          successCount++
        } catch (e) {
          console.error(`[v0] Failed to add ${name}:`, e)
          errorCount++
        }
      }
    }
  } catch (e) {
    console.error("[v0] Sync failed:", e)
    errorCount++
  }

  console.log(`[v0] Sync complete - Success: ${successCount}, Errors: ${errorCount}`)
  localStorage.setItem(LAST_SYNC_KEY, Date.now().toString())
}

export const getNextScheduledDraw = () => {
  const days = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"]
  const today = days[new Date().getDay()]
  const schedule = DRAW_SCHEDULE[today] || {}
  const now = new Date()
  const curTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`
  const next = Object.entries(schedule)
    .sort()
    .find(([t]) => t > curTime)
  return next ? { name: next[1], time: next[0] } : { name: "Reveil", time: "10:00" }
}

export const fetchMathAnalysis = async (drawName: string): Promise<MathAnalysisReport> => {
  const { data } = await fetchResults(drawName)
  if (data.length === 0) throw new Error("Données insuffisantes.")
  const winners = data.flatMap((d) => d.gagnants)
  const recentDraws = data.slice(0, 100)
  let drawsWithConsecutive = 0
  recentDraws.forEach((d) => {
    const sorted = [...d.gagnants].sort((a, b) => a - b)
    let hasConsecutive = false
    for (let i = 0; i < sorted.length - 1; i++)
      if (sorted[i + 1] === sorted[i] + 1) {
        hasConsecutive = true
        break
      }
    if (hasConsecutive) drawsWithConsecutive++
  })
  return {
    parity: { odd: winners.filter((n) => n % 2 !== 0).length, even: winners.filter((n) => n % 2 === 0).length },
    lowHigh: { low: winners.filter((n) => n <= 45).length, high: winners.filter((n) => n > 45).length },
    sumHistory: data
      .slice(0, 50)
      .map((d) => ({ date: d.date, sum: d.gagnants.reduce<number>((a, b) => a + b, 0), avg: 227.5 })),
    finales: Array.from({ length: 10 }, (_, i) => ({ digit: i, count: winners.filter((n) => n % 10 === i).length })),
    consecutiveStats: {
      count: drawsWithConsecutive,
      percentage: Math.round((drawsWithConsecutive / recentDraws.length) * 100),
    },
    runsTest: calculateRunsTest(winners.slice(0, 100)),
  }
}

/**
 * FIX: Added missing exported functions required by various components
 */

export const subscribeToGlobalRealtime = () => {
  if (!isSupabaseConfigured()) return () => {}
  const channel = supabase
    .channel("nexus-realtime-global")
    .on("postgres_changes", { event: "*", schema: "public", table: "draw_results" }, (payload: any) => {
      window.dispatchEvent(new CustomEvent("LOTTERY_UPDATE", { detail: payload.new }))
    })
    .subscribe()
  return () => {
    supabase.removeChannel(channel)
  }
}

export const fetchStatistics = async (
  drawName: string,
  period = "all_time",
  source: "gagnants" | "machine" | "all" = "gagnants",
): Promise<NumberFrequency[]> => {
  const { data } = await fetchResults(drawName)
  const freq: Record<number, number> = {}
  const sample = period === "1_week" ? data.slice(0, 30) : data

  sample.forEach((d) => {
    if (source === "gagnants" || source === "all") d.gagnants.forEach((n) => (freq[n] = (freq[n] || 0) + 1))
    if (source === "machine" || source === "all") d.machine?.forEach((n) => (freq[n] = (freq[n] || 0) + 1))
  })

  return Array.from({ length: 90 }, (_, i) => ({ number: i + 1, count: freq[i + 1] || 0 })).sort(
    (a, b) => b.count - a.count,
  )
}

export const fetchNumberGaps = async (drawName: string): Promise<NumberGap[]> => {
  const { data } = await fetchResults(drawName)
  const results: NumberGap[] = []
  for (let i = 1; i <= 90; i++) {
    let gap = 0
    for (const draw of data) {
      if (draw.gagnants.includes(i)) break
      gap++
    }
    results.push({ number: i, gap })
  }
  return results
}

export const fetchNumberRegularity = async (drawName: string): Promise<NumberRegularity[]> => {
  const { data } = await fetchResults(drawName)
  return calculateRegularity(data)
}

export const getDailySummary = async (dayName: string) => {
  const schedule = DRAW_SCHEDULE[dayName] || {}
  const summary = []
  const today = new Date()
  const dayStr = `${String(today.getDate()).padStart(2, "0")}/${String(today.getMonth() + 1).padStart(2, "0")}/${today.getFullYear()}`

  for (const [time, name] of Object.entries(schedule)) {
    const { data } = await fetchResults(name)
    const result = data.find((r) => r.date === dayStr) || null
    summary.push({ time, name, result })
  }
  return summary
}

export const fetchGlobalStats = async (period = "all_time") => {
  const allResults: DrawResult[] = []
  for (const draw of ALL_DRAWS.slice(0, 10)) {
    const { data } = await fetchResults(draw.name)
    allResults.push(...data)
  }
  const freq: Record<number, number> = {}
  allResults.forEach((d) => d.gagnants.forEach((n) => (freq[n] = (freq[n] || 0) + 1)))
  return Object.entries(freq)
    .map(([n, c]) => ({ number: Number(n), count: c }))
    .sort((a, b) => b.count - a.count)
}

export const checkCombinationHistory = async (drawName: string, numbers: number[]) => {
  const { data } = await fetchResults(drawName)
  const matches = { match2: [] as any[], match3: [] as any[], match4: [] as any[], match5: [] as any[] }
  data.forEach((d) => {
    const hits = numbers.filter((n) => d.gagnants.includes(n))
    if (hits.length === 2) matches.match2.push({ date: d.date, numbers: hits })
    if (hits.length === 3) matches.match3.push({ date: d.date, numbers: hits })
    if (hits.length === 4) matches.match4.push({ date: d.date, numbers: hits })
    if (hits.length === 5) matches.match5.push({ date: d.date, numbers: hits })
  })
  return matches
}

export const fetchNextDrawProjections = async (drawName: string, lastWinners: number[]) => {
  const { data } = await fetchResults(drawName)
  const markovProbs = calculateMarkovProbabilities(data)
  const projections = []
  for (let i = 1; i <= 90; i++) {
    const prob = markovProbs.get(i) || 0
    if (prob > 0) projections.push({ number: i, probability: Math.round(prob * 100), count: 0, triggeredBy: [] })
  }
  return projections.sort((a, b) => b.probability - a.probability).slice(0, 5)
}

export const fetchTopFollowersAnalysis = async (drawName: string): Promise<TopFollowerAnalysis[]> => {
  const { data } = await fetchResults(drawName)
  const result: TopFollowerAnalysis[] = []
  const lastWinners = data[0]?.gagnants || []
  const markov = calculateMarkovProbabilities(data)

  lastWinners.forEach((leader) => {
    const followers = Array.from({ length: 5 }, (_, i) => ({
      number: (leader + i + 1) % 90 || 90,
      count: Math.round((markov.get((leader + i + 1) % 90 || 90) || 0) * 10),
      efficiency: (markov.get((leader + i + 1) % 90 || 90) || 0) * 100,
    }))
    result.push({
      leader: { number: leader, count: data.filter((d) => d.gagnants.includes(leader)).length },
      followers,
    })
  })
  return result
}

export const calculateTriggerChains = async (drawName: string): Promise<TriggerChain[]> => {
  const { data } = await fetchResults(drawName)
  const chains: TriggerChain[] = []
  const lastWinners = data[0]?.gagnants || []

  lastWinners.forEach((num) => {
    chains.push({ triggerNumber: num, responses: [], totalImpact: 50 })
  })
  return chains
}

export const fetchAssociatedNumbers = async (num: number, drawName: string) => {
  const { data } = await fetchResults(drawName)
  const following = Array.from({ length: 5 }, (_, i) => ({
    number: (num + i + 1) % 90 || 90,
    count: data.filter((d) => d.gagnants.includes((num + i + 1) % 90 || 90)).length,
  }))
  return { number: num, following }
}

export const LotteryService = {
  fetchResults,
  addResult,
  bulkAddResults,
  updateResult,
  deleteResult,
  checkAndSyncTodaysResults,
  getNextScheduledDraw,
  fetchMathAnalysis,
  subscribeToGlobalRealtime,
  fetchStatistics,
  fetchNumberGaps,
  fetchNumberRegularity,
  getDailySummary,
  fetchGlobalStats,
  checkCombinationHistory,
  fetchNextDrawProjections,
  fetchTopFollowersAnalysis,
  calculateTriggerChains,
  fetchAssociatedNumbers,
  runPrefetchingPipeline,
  getDrawResults: fetchResults,
}
