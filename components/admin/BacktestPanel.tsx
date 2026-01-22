"use client"

import React, { useState } from "react"
import { fetchResults } from "@/services/lotteryService"
import { getAlgoWeights } from "@/services/predictionEngine"
import { useToast } from "@/components/ui/Toast"
import { NumberBall } from "@/components/NumberBall"
import {
  FlaskConical,
  Play,
  TrendingUp,
  TrendingDown,
  Target,
  BarChart3,
  AlertTriangle,
  CheckCircle2,
  Loader2,
} from "lucide-react"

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

interface BacktestPanelProps {
  drawName: string
}

export const BacktestPanel: React.FC<BacktestPanelProps> = ({ drawName }) => {
  const { showToast } = useToast()
  const [loading, setLoading] = useState(false)
  const [testDepth, setTestDepth] = useState(30)
  const [summary, setSummary] = useState<BacktestSummary | null>(null)
  const [recentResults, setRecentResults] = useState<BacktestResult[]>([])

  const runBacktest = async () => {
    setLoading(true)
    setSummary(null)
    setRecentResults([])

    try {
      const { data: history } = await fetchResults(drawName)

      if (history.length < testDepth + 10) {
        showToast(`Données insuffisantes. ${history.length} tirages disponibles, ${testDepth + 10} requis.`, "error")
        setLoading(false)
        return
      }

      const weights = getAlgoWeights(drawName)

      const response = await fetch("/api/analytics/backtest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          drawName,
          history,
          weights,
          testDepth,
        }),
      })

      if (!response.ok) {
        throw new Error("Erreur lors du backtesting")
      }

      const data = await response.json()

      if (data.success) {
        setSummary(data.summary)
        setRecentResults(data.results || [])
        showToast(`Backtest terminé : ${data.summary.totalTests} simulations`, "success")
      } else {
        throw new Error(data.error || "Erreur inconnue")
      }
    } catch (error) {
      console.error("[Backtest] Error:", error)
      showToast("Erreur lors du backtesting", "error")
    } finally {
      setLoading(false)
    }
  }

  const getReliabilityColor = (reliability: number) => {
    if (reliability >= 60) return "text-emerald-500"
    if (reliability >= 40) return "text-yellow-500"
    return "text-red-500"
  }

  const getHitColor = (hits: number) => {
    if (hits >= 3) return "bg-emerald-500/20 border-emerald-500/50 text-emerald-400"
    if (hits >= 2) return "bg-yellow-500/20 border-yellow-500/50 text-yellow-400"
    return "bg-slate-700/50 border-slate-600 text-slate-400"
  }

  return (
    <div className="space-y-8">
      {/* Header et contrôles */}
      <div className="bg-slate-800/50 backdrop-blur-xl rounded-3xl p-6 border border-slate-700/50">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-600 rounded-2xl">
              <FlaskConical className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-black text-white">Backtesting Engine</h3>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">
                Validation historique des algorithmes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex flex-col">
              <label className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-1">
                Profondeur
              </label>
              <select
                value={testDepth}
                onChange={(e) => setTestDepth(Number(e.target.value))}
                className="bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-white font-bold text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                <option value={20}>20 tirages</option>
                <option value={30}>30 tirages</option>
                <option value={50}>50 tirages</option>
                <option value={100}>100 tirages</option>
              </select>
            </div>

            <button
              onClick={runBacktest}
              disabled={loading}
              className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 text-white font-black rounded-2xl transition-all shadow-lg shadow-indigo-500/25 disabled:shadow-none"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Simulation...
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  Lancer
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Résumé */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-5 border border-slate-700/50">
            <div className="flex items-center gap-2 mb-3">
              <Target className="w-4 h-4 text-indigo-400" />
              <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">
                Moyenne Hits
              </span>
            </div>
            <div className="text-3xl font-black text-white">{summary.avgHits}</div>
            <div className="text-xs text-slate-400 mt-1">sur 5 numéros</div>
          </div>

          <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-5 border border-slate-700/50">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">Max Hits</span>
            </div>
            <div className="text-3xl font-black text-emerald-400">{summary.maxHits}</div>
            <div className="text-xs text-slate-400 mt-1">meilleure performance</div>
          </div>

          <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-5 border border-slate-700/50">
            <div className="flex items-center gap-2 mb-3">
              <BarChart3 className="w-4 h-4 text-yellow-400" />
              <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">Fiabilité</span>
            </div>
            <div className={`text-3xl font-black ${getReliabilityColor(summary.reliability)}`}>
              {summary.reliability}%
            </div>
            <div className="text-xs text-slate-400 mt-1">tirages avec 2+ hits</div>
          </div>

          <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-5 border border-slate-700/50">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-orange-400" />
              <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">Brier Score</span>
            </div>
            <div className="text-3xl font-black text-white">{summary.brierScore}</div>
            <div className="text-xs text-slate-400 mt-1">calibration</div>
          </div>
        </div>
      )}

      {/* Distribution des hits */}
      {summary && (
        <div className="bg-slate-800/50 backdrop-blur-xl rounded-3xl p-6 border border-slate-700/50">
          <h4 className="text-sm font-black text-white mb-6 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-400" />
            Distribution des Hits
          </h4>
          <div className="flex items-end justify-around h-32 gap-2">
            {[0, 1, 2, 3, 4, 5].map((hits) => {
              const count = summary.hitDistribution[hits] || 0
              const maxCount = Math.max(...Object.values(summary.hitDistribution))
              const height = maxCount > 0 ? (count / maxCount) * 100 : 0

              return (
                <div key={hits} className="flex flex-col items-center gap-2 flex-1">
                  <div className="w-full flex flex-col items-center">
                    <span className="text-xs font-black text-white mb-1">{count}</span>
                    <div
                      className={`w-full rounded-t-lg transition-all ${hits >= 3 ? "bg-emerald-500" : hits >= 2 ? "bg-yellow-500" : "bg-slate-600"}`}
                      style={{ height: `${Math.max(height, 4)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-black text-slate-500">{hits} hits</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Détails des résultats récents */}
      {recentResults.length > 0 && (
        <div className="bg-slate-800/50 backdrop-blur-xl rounded-3xl p-6 border border-slate-700/50">
          <h4 className="text-sm font-black text-white mb-6 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-indigo-400" />
            Détails des Simulations
          </h4>
          <div className="space-y-4 max-h-[400px] overflow-y-auto custom-scrollbar">
            {recentResults.map((result, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-2xl border ${getHitColor(result.hits)} transition-all`}
              >
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                  <div className="flex items-center gap-4">
                    <div className="text-center">
                      <div className="text-2xl font-black">{result.hits}</div>
                      <div className="text-[8px] font-bold uppercase tracking-widest opacity-70">hits</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-300">{result.date}</div>
                      <div className="flex gap-1 mt-2">
                        {result.predicted.map((n) => (
                          <div
                            key={n}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-black border ${
                              result.hitNumbers.includes(n)
                                ? "bg-emerald-600 border-emerald-400 text-white"
                                : "bg-slate-700 border-slate-600 text-slate-400"
                            }`}
                          >
                            {n}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-slate-500">Tirage:</span>
                    <div className="flex gap-1">
                      {result.actual.map((n) => (
                        <NumberBall key={n} number={n} size="sm" selected={result.hitNumbers.includes(n)} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Message si aucun résultat */}
      {!loading && !summary && (
        <div className="bg-slate-800/30 rounded-3xl p-12 border-2 border-dashed border-slate-700 text-center">
          <FlaskConical className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <h4 className="text-lg font-black text-slate-400 mb-2">Aucun backtest exécuté</h4>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Lancez un backtest pour valider la performance des algorithmes sur les données historiques de {drawName}.
          </p>
        </div>
      )}
    </div>
  )
}
