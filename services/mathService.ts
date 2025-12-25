import type {
  DrawResult,
  SpectralMetric,
  RunsTestMetrics,
  EntropyMetric,
  ChiSquareMetric,
  DeviationMetric,
  NumberRegularity,
  FractalMetric,
  BrierCalibration,
  ShadowNumbers,
} from "../types"

/**
 * Moteur Mathématique Nexus v9.0 - Production Core
 */

let mathWorker: Worker | null = null

const getBaseUrl = () => {
  try {
    return import.meta.url
  } catch (e) {
    return window.location.href
  }
}

const initWorker = () => {
  if (typeof window === "undefined") return null
  if (!mathWorker) {
    mathWorker = new Worker(new URL("./workers/math.worker.ts", getBaseUrl()), { type: "module" })
  }
  return mathWorker
}

const setComputing = (state: boolean) => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("NEXUS_COMPUTING_STATE", { detail: { state } }))
  }
}

export const callWorker = (task: string, history: DrawResult[], drawName?: string): Promise<any> => {
  return new Promise((resolve, reject) => {
    const worker = initWorker()
    if (!worker) {
      reject(new Error("Worker not available in server environment"))
      return
    }

    setComputing(true)
    const handler = (e: MessageEvent) => {
      if (e.data.task === task) {
        worker.removeEventListener("message", handler)
        setComputing(false)
        resolve(e.data.result)
      }
    }
    worker.addEventListener("message", handler)
    worker.postMessage({ task, history, drawName })
  })
}

export const calculateCorrelationMatrixAsync = (history: DrawResult[], drawName?: string) =>
  callWorker("correlation_matrix", history, drawName)
export const calculateSpectralMetricsAsync = (history: DrawResult[], drawName?: string): Promise<SpectralMetric[]> =>
  callWorker("spectral_analysis", history, drawName)
export const calculateFractalMetricsAsync = (history: DrawResult[], drawName?: string): Promise<FractalMetric[]> =>
  callWorker("fractal_memory", history, drawName)
export const calculateSuccessionMatrixAsync = (history: DrawResult[], drawName?: string) =>
  callWorker("succession_matrix", history, drawName)

// --- Fonctions Synchrones Réelles ---

export const calculateCorrelationMatrix = (history: DrawResult[]) => {
  const matrix: Record<number, { affinities: Record<number, number> }> = {}
  for (let i = 1; i <= 90; i++) matrix[i] = { affinities: {} }
  const sample = history.slice(0, 200)
  sample.forEach((draw) => {
    const nums = draw.gagnants
    for (let i = 0; i < nums.length; i++) {
      for (let j = 0; j < nums.length; j++) {
        if (i === j) continue
        matrix[nums[i]].affinities[nums[j]] = (matrix[nums[i]].affinities[nums[j]] || 0) + 1
      }
    }
  })
  return matrix
}

export const calculateSpectralMetrics = (results: DrawResult[]): any => {
  const N = Math.min(128, results.length)
  if (N < 10) return []
  const data = []
  for (let num = 1; num <= 90; num++) {
    const signal = results.slice(0, N).map((d) => (d.gagnants.includes(num) ? 1 : 0) as number)
    const mean = signal.reduce((a: number, b: number) => a + b, 0) / N
    let maxPower = 0
    let dominantP = 0
    const components = []
    for (let k = 1; k < N / 2; k++) {
      let re = 0,
        im = 0
      for (let n = 0; n < N; n++) {
        const angle = (2 * Math.PI * k * n) / N
        re += (signal[n] - mean) * Math.cos(angle)
        im -= (signal[n] - mean) * Math.sin(angle)
      }
      const power = (re * re + im * im) / N
      if (power > maxPower) {
        maxPower = power
        dominantP = N / k
      }
      components.push({ k, amplitude: (2 * Math.sqrt(re * re + im * im)) / N, phase: Math.atan2(im, re) })
    }
    const projection: number[] = []
    const topHarmonics = components.sort((a, b) => b.amplitude - a.amplitude).slice(0, 4)
    for (let t = N; t < N + 5; t++) {
      let val = 0
      topHarmonics.forEach((h) => (val += h.amplitude * Math.cos((2 * Math.PI * h.k * t) / N - h.phase)))
      projection.push(Number.parseFloat((val + mean).toFixed(4)))
    }
    data.push({
      number: num,
      energy: Math.min(100, Math.round(maxPower * 350)),
      dominantPeriod: Number.parseFloat(dominantP.toFixed(1)),
      waveform: signal.slice(0, 24),
      lastPeakDistance: signal.indexOf(1),
      isResonating: maxPower > 0.38,
      projection,
    })
  }
  return data.sort((a, b) => b.energy - a.energy)
}

export const calculateSuccessionMatrix = (history: DrawResult[]) => {
  const matrix: Record<number, Record<number, number>> = {}
  for (let i = history.length - 2; i >= 0; i--) {
    const prev = history[i + 1].gagnants
    const current = history[i].gagnants
    prev.forEach((p) => {
      if (!matrix[p]) matrix[p] = {}
      current.forEach((c) => (matrix[p][c] = (matrix[p][c] || 0) + 1))
    })
  }
  return matrix
}

export const getSpectralScores = (history: DrawResult[]): Record<number, number> => {
  const metrics = calculateSpectralMetrics(history)
  const scores: Record<number, number> = {}
  metrics.forEach((m) => (scores[m.number] = m.energy))
  return scores
}

export const calculateMarkovProbabilities = (history: DrawResult[]): Map<number, number> => {
  const probs = new Map<number, number>()
  if (history.length < 2) return probs
  const matrix = calculateSuccessionMatrix(history)
  const lastWinners = history[0].gagnants
  const scores: Record<number, number> = {}
  lastWinners.forEach((w) => {
    const successors = matrix[w] || {}
    Object.entries(successors).forEach(([next, count]) => {
      const n = Number.parseInt(next)
      scores[n] = (scores[n] || 0) + (count as number)
    })
  })
  const total = Object.values(scores).reduce((a, b) => a + b, 0) || 1
  Object.entries(scores).forEach(([n, s]) => probs.set(Number.parseInt(n), s / total))
  return probs
}

export const getVelocityScores = (history: DrawResult[]): Record<number, number> => {
  const scores: Record<number, number> = {}
  for (let i = 1; i <= 90; i++) {
    const appearances = []
    for (let j = 0; j < Math.min(history.length, 100); j++) {
      if (history[j].gagnants.includes(i)) appearances.push(j)
    }
    if (appearances.length < 2) {
      scores[i] = 50
      continue
    }
    const gap1 = appearances[0]
    const gap2 = appearances[1] - appearances[0]
    const velocity = (gap2 - gap1) / (gap2 || 1)
    scores[i] = Math.min(100, Math.max(0, 50 + velocity * 65))
  }
  return scores
}

export const calculateBayesianProbability = (history: DrawResult[]): Record<number, number> => {
  const scores: Record<number, number> = {}
  const total = history.length
  if (total === 0) return scores
  for (let i = 1; i <= 90; i++) {
    const count = history.filter((d) => d.gagnants.includes(i)).length
    const prior = 5 / 90
    const likelihood = count / total
    const posterior = (likelihood * prior) / (prior || 0.001)
    scores[i] = Math.min(100, Math.round(posterior * 100))
  }
  return scores
}

export const calculateSequenceAttention = (history: DrawResult[]): Record<number, number> => {
  const scores: Record<number, number> = {}
  history.slice(0, 15).forEach((d, idx) => {
    const weight = Math.pow(0.85, idx) * 100
    d.gagnants.forEach((n) => (scores[n] = (scores[n] || 0) + weight))
  })
  const max = Math.max(...Object.values(scores), 1)
  for (let i = 1; i <= 90; i++) scores[i] = Math.round(((scores[i] || 0) / max) * 100)
  return scores
}

export const calculateEquilibriumScores = (history: DrawResult[]): Record<number, number> => {
  const scores: Record<number, number> = {}
  const stats = calculateRegularity(history)
  stats.forEach((r) => {
    const diff = r.currentGap - r.avgGap
    scores[r.number] = Math.min(100, Math.max(0, 50 + diff * 6))
  })
  return scores
}

export const calculateAssociativeScores = (anchors: number[], matrix: any): Record<number, number> => {
  const scores: Record<number, number> = {}
  anchors.forEach((a) => {
    const affs = matrix[a]?.affinities || {}
    Object.entries(affs).forEach(([n, s]) => {
      const num = Number.parseInt(n)
      scores[num] = (scores[num] || 0) + (s as number)
    })
  })
  const max = Math.max(...Object.values(scores), 1)
  Object.keys(scores).forEach((k) => {
    const n = Number.parseInt(k)
    scores[n] = Math.round((scores[n] / max) * 100)
  })
  return scores
}

export const calculateMachineLeakage = (history: DrawResult[]): Record<number, number> => {
  const scores: Record<number, number> = {}
  if (history.length < 2) return scores
  const lastMachine = history[0].machine || []
  lastMachine.forEach((m) => (scores[m] = 45))
  return scores
}

export const calculateVolatility = (history: DrawResult[]) => {
  if (history.length < 5) return { score: 50, status: "Stable", trend: "stable" }
  const sums = history.slice(0, 20).map((d) => d.gagnants.reduce((a, b) => a + b, 0))
  const mean = sums.reduce((a, b) => a + b, 0) / sums.length
  const stdDev = Math.sqrt(sums.reduce((a, v) => a + Math.pow(v - mean, 2), 0) / sums.length)
  const score = Math.min(100, Math.round((stdDev / 90) * 100))
  return {
    score,
    status: score > 75 ? "Chaos" : score > 45 ? "Volatile" : "Stable",
    trend: sums[0] > sums[1] ? "up" : "down",
  }
}

export const calculateACValue = (numbers: number[]): number => {
  const diffs = new Set<number>()
  const sorted = [...numbers].sort((a, b) => a - b)
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      diffs.add(Math.abs(sorted[j] - sorted[i]))
    }
  }
  return diffs.size - (numbers.length - 1)
}

export const calculateDigitalRoot = (n: number): number => ((n - 1) % 9) + 1

export const calculateShannonEntropy = (history: DrawResult[]): EntropyMetric => {
  const freq: Record<number, number> = {}
  const subset = history.slice(0, 150)
  const total = subset.length * 5
  if (total === 0) return { value: 0, normalized: 0.95, maxEntropy: 1, interpretation: "N/A" }
  subset.forEach((d) => d.gagnants.forEach((n) => (freq[n] = (freq[n] || 0) + 1)))
  let h = 0
  Object.values(freq).forEach((c) => {
    const p = (c as number) / total
    if (p > 0) h -= p * Math.log2(p)
  })
  const maxH = Math.log2(90)
  const norm = h / maxH
  return {
    value: h,
    normalized: isNaN(norm) ? 0.95 : norm,
    maxEntropy: maxH,
    interpretation: norm > 0.9 ? "Chaos" : norm < 0.7 ? "Structure Forte" : "Flux Standard",
  }
}

export const calculateRunsTest = (numbers: number[]): RunsTestMetrics => {
  if (numbers.length < 2)
    return {
      n1: 0,
      n2: 0,
      runs: 0,
      expectedRuns: 0,
      variance: 0,
      zScore: 0,
      pValue: 1,
      isRandom: true,
      interpretation: "Volume insuffisant",
    }
  const median = 45.5
  const binary = numbers.map((n) => n > median)
  let n1 = 0,
    n2 = 0,
    runs = 1
  binary.forEach((b, i) => {
    if (b) n1++
    else n2++
    if (i > 0 && binary[i] !== binary[i - 1]) runs++
  })
  const mu = (2 * n1 * n2) / (n1 + n2) + 1
  const s2 = (2 * n1 * n2 * (2 * n1 * n2 - n1 - n2)) / (Math.pow(n1 + n2, 2) * (n1 + n2 - 1)) || 0.0001
  const z = (runs - mu) / (Math.sqrt(s2) || 1)
  return {
    n1,
    n2,
    runs,
    expectedRuns: Number.parseFloat(mu.toFixed(2)),
    variance: Number.parseFloat(s2.toFixed(2)),
    zScore: Number.parseFloat(z.toFixed(2)),
    pValue: Math.abs(z) > 1.96 ? 0.01 : 0.5,
    isRandom: Math.abs(z) < 1.96,
    interpretation: Math.abs(z) < 1.96 ? "Succession nominale" : "Cycles atypiques",
  }
}

export const calculateRegularity = (history: DrawResult[]): NumberRegularity[] => {
  const results: NumberRegularity[] = []
  for (let i = 1; i <= 90; i++) {
    const appearances: number[] = []
    history.forEach((d, idx) => {
      if (d.gagnants.includes(i)) appearances.push(idx)
    })
    if (appearances.length < 2) {
      results.push({ number: i, avgGap: 18, stdDev: 5, lastGaps: [], currentGap: history.length, nextExpectedIn: 18 })
      continue
    }
    const gaps: number[] = []
    for (let j = 0; j < appearances.length - 1; j++) gaps.push(appearances[j + 1] - appearances[j])
    const avg = gaps.reduce<number>((a, b) => a + b, 0) / gaps.length
    const std = Math.sqrt(gaps.reduce<number>((s, g) => s + Math.pow(g - avg, 2), 0) / gaps.length)
    results.push({
      number: i,
      avgGap: Number.parseFloat(avg.toFixed(2)),
      stdDev: Number.parseFloat(std.toFixed(2)),
      lastGaps: gaps.slice(0, 5),
      currentGap: appearances[0],
      nextExpectedIn: Math.max(0, Math.round(avg - appearances[0])),
    })
  }
  return results
}

export const calculateBrierCalibration = (history: any[]): BrierCalibration => {
  let totalError = 0
  let count = 0
  history.forEach((h) => {
    if (h.prediction && h.feedback) {
      const prob = h.prediction.confidence / 100
      const actual = h.feedback.actualHits / 5
      totalError += Math.pow(prob - actual, 2)
      count++
    }
  })
  const score = count > 0 ? totalError / count : 0.25
  return {
    overallScore: score,
    reliability: Math.round(Math.max(0, 1 - score) * 100),
    bias: "NEUTRAL",
    sampleSize: count,
  }
}

export const calculateHurstForNumber = (num: number, history: DrawResult[]): FractalMetric => {
  const signal = history.slice(0, 150).map((d) => (d.gagnants.includes(num) ? 1 : 0))
  if (signal.length < 25) return { number: num, hurst: 0.5, regime: "RANDOM", strength: 0 }
  const mean = signal.reduce((a, b) => a + b, 0) / signal.length
  const deviations = signal.map((s) => s - mean)
  const cumulative: number[] = []
  let cur = 0
  deviations.forEach((d) => {
    cur += d
    cumulative.push(cur)
  })
  const R = Math.max(...cumulative) - Math.min(...cumulative)
  const S = Math.sqrt(deviations.reduce((a, v) => a + v * v, 0) / deviations.length) || 1
  const h = Math.log(R / S) / Math.log(signal.length)
  const val = isNaN(h) ? 0.5 : Number.parseFloat(h.toFixed(2))
  return {
    number: num,
    hurst: val,
    regime: val > 0.65 ? "PERSISTANT" : val < 0.4 ? "ANTI-PERSISTANT" : "RANDOM",
    strength: Math.abs(val - 0.5) * 220,
  }
}

export const calculateDistributionDivergence = (numbers: number[]) => {
  const sum = numbers.reduce((a, b) => a + b, 0)
  const diff = Math.abs(sum - 227.5)
  return {
    score: Math.min(100, Math.round((diff / 150) * 100)),
    verdict: diff > 85 ? "Divergence Forte" : "Structure Nominale",
  }
}

export const calculateSpatialCohesion = (numbers: number[]) => {
  const sorted = [...numbers].sort((a, b) => a - b)
  let totalDist = 0
  for (let i = 0; i < sorted.length - 1; i++) totalDist += sorted[i + 1] - sorted[i]
  return Math.round((1 - Math.min(1, totalDist / 4 / 22)) * 100)
}

export const predictBarycenterShift = (trajectory: any[]) => {
  if (trajectory.length < 2) return { x: 4.5, y: 4 }
  return {
    x: Math.max(0, Math.min(9, trajectory[0].x + (trajectory[0].x - trajectory[1].x))),
    y: Math.max(0, Math.min(8, trajectory[0].y + (trajectory[0].y - trajectory[1].y))),
  }
}

export const calculateKellyBet = (confidence: number, bankroll: number) => {
  const p = confidence / 100
  const b = 4 // Cotes moyennes Loto
  const q = 1 - p
  const f = Math.max(0, (b * p - q) / b)
  return {
    betAmount: Math.round(bankroll * f * 0.1),
    percentage: Math.round(f * 10),
    advice: f > 0.4 ? "Mise agressive" : "Mise de prudence",
  }
}

export const calculateShadowNumbers = (draw: DrawResult): ShadowNumbers => {
  const sum = draw.gagnants.reduce((a, b) => a + b, 0)
  const sorted = [...draw.gagnants].sort((a, b) => a - b)
  // Fix: correct property name to gapLink
  return {
    sumModulo: sum % 90 || 90,
    firstCompliment: 91 - sorted[0],
    lastCompliment: 91 - (sorted[4] || 90),
    gapLink: Math.abs(sorted[4] - sorted[0]),
    goldenNumber: Math.round(sum / 1.618) % 90 || 90,
  }
}

export const calculateGiniCoefficient = (counts: number[]): number => {
  if (counts.length === 0) return 0
  const sorted = [...counts].sort((a, b) => a - b)
  const n = sorted.length
  let sum = 0
  for (let i = 0; i < n; i++) sum += (i + 1) * sorted[i]
  const mean = sorted.reduce((a, b) => a + b, 0) / n
  return mean === 0 ? 0 : (2 * sum) / (n * n * mean) - (n + 1) / n
}

export const calculateBenfordCompliance = (numbers: number[]): { score: number; distribution: number[] } => {
  const counts = new Array(10).fill(0)
  numbers.forEach((n) => {
    const d = Number.parseInt(n.toString()[0])
    if (d >= 0 && d <= 9) counts[d]++
  })
  const dist = counts.map((c) => (c / numbers.length) * 100)
  const theory = [0, 30.1, 17.6, 12.5, 9.7, 7.9, 6.7, 5.8, 5.1, 4.6]
  let diff = 0
  for (let i = 1; i < 10; i++) diff += Math.abs(dist[i] - theory[i])
  return { score: Math.max(0, 100 - diff), distribution: dist }
}

export const performClustering = (history: DrawResult[], gaps: Record<number, number>) => {
  const stats = calculateRegularity(history)
  return stats.map((s) => {
    const x = gaps[s.number] || 0
    const y = s.avgGap
    let cluster: "Sprinter" | "Marathonien" | "Dormeur" | "Neutre" = "Neutre"
    if (x < 5 && y < 14) cluster = "Sprinter"
    else if (y > 26) cluster = "Dormeur"
    else if (y < 19) cluster = "Marathonien"
    return { number: s.number, x: Math.min(1, x / 55), y: Math.max(0, 1 - y / 55), cluster }
  })
}

export const runQuantumMonteCarlo = (history: DrawResult[]) => {
  const weights = getSpectralScores(history)
  const pool = Object.entries(weights).map(([n, s]) => ({ n: Number.parseInt(n), s }))
  const total = pool.reduce((a, b) => a + b.s, 0)
  const result: number[] = []
  while (result.length < 5) {
    let r = Math.random() * total
    for (const p of pool) {
      r -= p.s
      if (r <= 0 && !result.includes(p.n)) {
        result.push(p.n)
        break
      }
    }
  }
  return result.sort((a, b) => a - b)
}

export const getPoissonScores = (history: DrawResult[]): Record<number, number> => {
  const scores: Record<number, number> = {}
  const lambda = 5 / 90
  for (let i = 1; i <= 90; i++) {
    let gap = 0
    for (const draw of history) {
      if (draw.gagnants.includes(i)) break
      gap++
    }
    const p = 1 - Math.exp(-lambda * gap)
    scores[i] = Math.round(p * 100)
  }
  return scores
}

export const calculateProbabilisticDeviation = (history: DrawResult[]): DeviationMetric[] => {
  const freq: Record<number, number> = {}
  const total = history.length * 5
  const expected = total / 90
  history.forEach((d) => d.gagnants.forEach((n) => (freq[n] = (freq[n] || 0) + 1)))
  return Array.from({ length: 90 }, (_, i) => {
    const num = i + 1
    const count = freq[num] || 0
    const stdDev = Math.sqrt(total * (1 / 90) * (89 / 90))
    const z = (count - expected) / (stdDev || 1)
    return { number: num, deviation: Number.parseFloat(z.toFixed(2)) }
  })
}

// Fix: Add missing exported members

/**
 * calculateChiSquare implementation
 */
export const calculateChiSquare = (observed: Record<number, number>, totalEvents: number): ChiSquareMetric => {
  const expected = totalEvents / 90
  let chi = 0
  for (let i = 1; i <= 90; i++) {
    const obs = observed[i] || 0
    chi += Math.pow(obs - expected, 2) / expected
  }
  const critical = 113.145 // Approx for df=89, alpha=0.05
  return {
    score: chi,
    criticalValue: critical,
    degreesOfFreedom: 89,
    isBiased: chi > critical,
    pValue: chi > critical ? 0.01 : 0.5,
  }
}

/**
 * getDigitalRootScores implementation
 */
export const getDigitalRootScores = (history: DrawResult[]): Record<number, number> => {
  const roots: Record<number, number> = {}
  const winners = history.slice(0, 50).flatMap((d) => d.gagnants)
  const rootFreq: Record<number, number> = {}
  winners.forEach((n) => {
    const r = calculateDigitalRoot(n)
    rootFreq[r] = (rootFreq[r] || 0) + 1
  })
  for (let i = 1; i <= 90; i++) {
    const r = calculateDigitalRoot(i)
    roots[i] = Math.round(((rootFreq[r] || 0) / (winners.length / 9 || 1)) * 100)
  }
  return roots
}

/**
 * detectGameRegime implementation
 */
export const detectGameRegime = (
  history: DrawResult[],
): { regime: "PERSISTANT" | "ANTI-PERSISTANT" | "RANDOM"; hurst: number } => {
  if (history.length < 25) return { regime: "RANDOM", hurst: 0.5 }
  let sumH = 0
  const testCount = 10
  for (let i = 1; i <= testCount; i++) {
    sumH += calculateHurstForNumber(i, history).hurst
  }
  const avgH = sumH / testCount
  let regime: "PERSISTANT" | "ANTI-PERSISTANT" | "RANDOM" = "RANDOM"
  if (avgH > 0.6) regime = "PERSISTANT"
  else if (avgH < 0.4) regime = "ANTI-PERSISTANT"

  return { regime, hurst: Number.parseFloat(avgH.toFixed(2)) }
}

/**
 * calculateFractalIndex implementation
 */
export const calculateFractalIndex = (history: DrawResult[]): number => {
  return detectGameRegime(history).hurst
}

export const calculateFractal = (history: DrawResult[]): any[] => {
  const results = []
  for (let num = 1; num <= 90; num++) {
    const signal = history.slice(0, 150).map((d) => (d.gagnants.includes(num) ? 1 : 0) as number)
    if (signal.length < 25) {
      results.push({ number: num, hurst: 0.5, regime: "RANDOM", strength: 0 })
      continue
    }
    const mean = signal.reduce((a: number, b: number) => a + b, 0) / signal.length
    const deviations = signal.map((s) => s - mean)
    const cumulative: number[] = []
    let cur = 0
    deviations.forEach((d) => {
      cur += d
      cumulative.push(cur)
    })
    const R = Math.max(...cumulative) - Math.min(...cumulative)
    const S = Math.sqrt(deviations.reduce((a, v) => a + v * v, 0) / deviations.length) || 1
    const h = Math.log(R / S) / Math.log(signal.length)
    const val = isNaN(h) ? 0.5 : Number.parseFloat(h.toFixed(2))
    results.push({
      number: num,
      hurst: val,
      regime: val > 0.65 ? "PERSISTANT" : val < 0.4 ? "ANTI-PERSISTANT" : "RANDOM",
      strength: Math.abs(val - 0.5) * 220,
    })
  }
  return results
}
