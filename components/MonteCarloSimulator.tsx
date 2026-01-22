"use client"

import React, { useState, useRef, useEffect } from "react"
import { fetchResults } from "@/services/lotteryService"
import { NumberBall } from "@/components/NumberBall"
import { useToast } from "@/components/ui/Toast"
import { Atom, Play, Pause, RotateCcw, Zap, Target, TrendingUp, BarChart3 } from "lucide-react"

interface SimulationResult {
  iteration: number
  numbers: number[]
  score: number
  hits?: number
}

interface MonteCarloSimulatorProps {
  drawName: string
  suggestedNumbers: number[]
  candidates: number[]
}

export const MonteCarloSimulator: React.FC<MonteCarloSimulatorProps> = ({
  drawName,
  suggestedNumbers,
  candidates,
}) => {
  const { showToast } = useToast()
  const [isRunning, setIsRunning] = useState(false)
  const [iterations, setIterations] = useState(1000)
  const [progress, setProgress] = useState(0)
  const [results, setResults] = useState<SimulationResult[]>([])
  const [convergenceData, setConvergenceData] = useState<number[]>([])
  const [bestResult, setBestResult] = useState<SimulationResult | null>(null)
  const [frequencyMap, setFrequencyMap] = useState<Record<number, number>>({})

  const cancelRef = useRef(false)
  const workerRef = useRef<Worker | null>(null)

  useEffect(() => {
    return () => {
      cancelRef.current = true
      workerRef.current?.terminate()
    }
  }, [])

  const runSimulation = async () => {
    cancelRef.current = false
    setIsRunning(true)
    setProgress(0)
    setResults([])
    setConvergenceData([])
    setBestResult(null)
    setFrequencyMap({})

    const { data: history } = await fetchResults(drawName)
    if (history.length < 20) {
      showToast("Données historiques insuffisantes", "error")
      setIsRunning(false)
      return
    }

    // Calculer les probabilités de base
    const baseFreq: Record<number, number> = {}
    history.slice(0, 100).forEach((d) => {
      d.gagnants.forEach((n) => (baseFreq[n] = (baseFreq[n] || 0) + 1))
    })

    const maxFreq = Math.max(...Object.values(baseFreq))
    const probabilities: Record<number, number> = {}
    for (let i = 1; i <= 90; i++) {
      probabilities[i] = ((baseFreq[i] || 0) / maxFreq) * 0.6 + 0.4 // Normaliser entre 0.4 et 1
    }

    // Boost pour les candidats et suggestions
    candidates.forEach((n) => (probabilities[n] = Math.min(1, (probabilities[n] || 0.5) + 0.2)))
    suggestedNumbers.forEach((n) => (probabilities[n] = Math.min(1, (probabilities[n] || 0.5) + 0.3)))

    const simResults: SimulationResult[] = []
    const freqMap: Record<number, number> = {}
    const convergence: number[] = []
    let best: SimulationResult = { iteration: 0, numbers: [], score: 0 }

    const batchSize = 50
    const totalBatches = Math.ceil(iterations / batchSize)

    for (let batch = 0; batch < totalBatches; batch++) {
      if (cancelRef.current) break

      const batchStart = batch * batchSize
      const batchEnd = Math.min(batchStart + batchSize, iterations)

      for (let i = batchStart; i < batchEnd; i++) {
        // Générer une combinaison pondérée
        const selected: number[] = []
        const pool = Array.from({ length: 90 }, (_, i) => i + 1)

        while (selected.length < 5 && pool.length > 0) {
          // Sélection pondérée
          const weights = pool.map((n) => probabilities[n] || 0.5)
          const totalWeight = weights.reduce((a, b) => a + b, 0)
          let random = Math.random() * totalWeight

          for (let j = 0; j < pool.length; j++) {
            random -= weights[j]
            if (random <= 0) {
              selected.push(pool[j])
              pool.splice(j, 1)
              break
            }
          }
        }

        selected.sort((a, b) => a - b)

        // Calculer le score
        let score = 0
        selected.forEach((n) => {
          score += (baseFreq[n] || 0) * 2
          if (suggestedNumbers.includes(n)) score += 50
          if (candidates.includes(n)) score += 25
        })

        // Bonus pour la diversité (AC value simplifié)
        const differences = new Set<number>()
        for (let j = 0; j < selected.length; j++) {
          for (let k = j + 1; k < selected.length; k++) {
            differences.add(Math.abs(selected[j] - selected[k]))
          }
        }
        score += differences.size * 5

        const result: SimulationResult = {
          iteration: i + 1,
          numbers: selected,
          score,
        }

        simResults.push(result)

        // Mettre à jour les fréquences
        selected.forEach((n) => (freqMap[n] = (freqMap[n] || 0) + 1))

        // Mettre à jour le meilleur
        if (score > best.score) {
          best = result
        }

        // Données de convergence (moyenne glissante)
        if ((i + 1) % 10 === 0) {
          const recentScores = simResults.slice(-100).map((r) => r.score)
          const avgScore = recentScores.reduce((a, b) => a + b, 0) / recentScores.length
          convergence.push(avgScore)
        }
      }

      setProgress(Math.round((batchEnd / iterations) * 100))
      setConvergenceData([...convergence])
      setBestResult({ ...best })

      // Pause pour permettre le rendu UI
      await new Promise((r) => setTimeout(r, 10))
    }

    setResults(simResults.slice(-100))
    setFrequencyMap(freqMap)
    setIsRunning(false)

    if (!cancelRef.current) {
      showToast(`Simulation terminée : ${simResults.length} itérations`, "success")
    }
  }

  const stopSimulation = () => {
    cancelRef.current = true
    setIsRunning(false)
  }

  const resetSimulation = () => {
    cancelRef.current = true
    setIsRunning(false)
    setProgress(0)
    setResults([])
    setConvergenceData([])
    setBestResult(null)
    setFrequencyMap({})
  }

  // Top 10 numéros les plus fréquents dans la simulation
  const topFrequent = Object.entries(frequencyMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([n, count]) => ({ number: Number(n), count }))

  return (
    <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 border border-indigo-500/20 shadow-2xl space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-500/30">
            <Atom className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-xl font-black text-white">Simulateur Monte Carlo</h3>
            <p className="text-[10px] text-indigo-300/70 font-bold uppercase tracking-widest mt-1">
              Exploration stochastique de l'espace des solutions
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={iterations}
            onChange={(e) => setIterations(Number(e.target.value))}
            disabled={isRunning}
            className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-2 text-white font-bold text-sm focus:ring-2 focus:ring-indigo-500"
          >
            <option value={500}>500 itérations</option>
            <option value={1000}>1 000 itérations</option>
            <option value={5000}>5 000 itérations</option>
            <option value={10000}>10 000 itérations</option>
          </select>

          {!isRunning ? (
            <button
              onClick={runSimulation}
              className="flex items-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl transition-all shadow-lg shadow-indigo-500/25"
            >
              <Play className="w-4 h-4" />
              Lancer
            </button>
          ) : (
            <button
              onClick={stopSimulation}
              className="flex items-center gap-2 px-5 py-2 bg-red-600 hover:bg-red-700 text-white font-black rounded-xl transition-all"
            >
              <Pause className="w-4 h-4" />
              Stop
            </button>
          )}

          <button
            onClick={resetSimulation}
            disabled={isRunning}
            className="p-2 text-slate-400 hover:text-white transition-colors disabled:opacity-50"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      {(isRunning || progress > 0) && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-bold">
            <span className="text-indigo-400">Progression</span>
            <span className="text-white">{progress}%</span>
          </div>
          <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-600 to-purple-600 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Best Result */}
      {bestResult && (
        <div className="bg-indigo-900/30 border border-indigo-500/30 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-5 h-5 text-yellow-400" />
            <span className="text-sm font-black text-white">Meilleure Combinaison</span>
            <span className="text-xs text-indigo-400 ml-auto">Score: {bestResult.score}</span>
          </div>
          <div className="flex gap-3 justify-center">
            {bestResult.numbers.map((n) => (
              <NumberBall
                key={n}
                number={n}
                size="lg"
                selected={suggestedNumbers.includes(n)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Stats Grid */}
      {topFrequent.length > 0 && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Top Fréquences */}
          <div className="bg-slate-800/50 rounded-2xl p-5 border border-slate-700/50">
            <div className="flex items-center gap-2 mb-4">
              <Target className="w-4 h-4 text-emerald-400" />
              <span className="text-sm font-black text-white">Top Convergence</span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {topFrequent.map(({ number, count }) => (
                <div key={number} className="flex flex-col items-center">
                  <NumberBall number={number} size="sm" selected={suggestedNumbers.includes(number)} />
                  <span className="text-[10px] text-slate-400 mt-1 font-bold">{count}x</span>
                </div>
              ))}
            </div>
          </div>

          {/* Convergence Chart (simplifié) */}
          <div className="bg-slate-800/50 rounded-2xl p-5 border border-slate-700/50">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              <span className="text-sm font-black text-white">Courbe de Convergence</span>
            </div>
            <div className="h-24 flex items-end gap-0.5">
              {convergenceData.slice(-50).map((val, idx) => {
                const maxVal = Math.max(...convergenceData)
                const minVal = Math.min(...convergenceData)
                const range = maxVal - minVal || 1
                const height = ((val - minVal) / range) * 100

                return (
                  <div
                    key={idx}
                    className="flex-1 bg-indigo-500/60 rounded-t transition-all"
                    style={{ height: `${Math.max(height, 5)}%` }}
                  />
                )
              })}
            </div>
            {convergenceData.length > 0 && (
              <div className="flex justify-between text-[10px] text-slate-500 mt-2">
                <span>Min: {Math.round(Math.min(...convergenceData))}</span>
                <span>Max: {Math.round(Math.max(...convergenceData))}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isRunning && progress === 0 && (
        <div className="text-center py-12 border-2 border-dashed border-slate-700 rounded-2xl">
          <Atom className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-500 text-sm">
            Lancez la simulation pour explorer l'espace des combinaisons possibles
          </p>
        </div>
      )}
    </div>
  )
}
