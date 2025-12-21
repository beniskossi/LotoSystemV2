"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { fetchResults } from "../../services/lotteryService"
import { calculateShannonEntropy } from "../../services/mathService"
import type { DrawResult } from "../../types"
import { CheckCircle, Database, CalendarX, RefreshCw, Activity } from "lucide-react"

interface DataIntegrityMonitorProps {
  drawName: string
  onFixRequest: () => void // Callback pour déclencher une synchro
}

interface IntegrityReport {
  totalDraws: number
  healthScore: number
  duplicates: DrawResult[]
  missingDates: string[] // Dates estimées manquantes
  lastGapDays: number
  status: "Excellent" | "Bon" | "Critique"
  entropyScore?: number
  entropyStatus?: "Normal" | "Anormal"
}

export const DataIntegrityMonitor: React.FC<DataIntegrityMonitorProps> = ({ drawName, onFixRequest }) => {
  const [report, setReport] = useState<IntegrityReport | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    analyzeIntegrity()
  }, [drawName])

  const analyzeIntegrity = async () => {
    setLoading(true)
    try {
      const { data } = await fetchResults(drawName)
      if (data.length === 0) {
        setReport({
          totalDraws: 0,
          healthScore: 0,
          duplicates: [],
          missingDates: [],
          lastGapDays: 0,
          status: "Critique",
        })
        return
      }

      // 1. Check Duplicates
      const dateMap = new Map<string, number>()
      const duplicates: DrawResult[] = []
      data.forEach((d) => {
        const count = dateMap.get(d.date) || 0
        dateMap.set(d.date, count + 1)
        if (count >= 1) duplicates.push(d)
      })

      // 2. Check Missing Dates (Heuristic: Average gap > 7 days is suspicious for weekly draws)
      const sorted = [...data].sort((a, b) => {
        const [da, ma, ya] = a.date.split("/").map(Number)
        const [db, mb, yb] = b.date.split("/").map(Number)
        return new Date(yb, mb - 1, db).getTime() - new Date(ya, ma - 1, da).getTime()
      })

      const missingDates: string[] = []

      // On analyse les 50 derniers tirages pour estimer la fréquence
      const limit = Math.min(sorted.length - 1, 50)
      for (let i = 0; i < limit; i++) {
        const current = getDateObject(sorted[i].date)
        const prev = getDateObject(sorted[i + 1].date)
        const diffTime = Math.abs(current.getTime() - prev.getTime())
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

        // Si l'écart est > 8 jours (pour un hebdo c'est 7, pour un quotidien c'est 1), c'est suspect.
        // On prend 8 comme seuil de tolérance "universel" pour détecter les gros trous.
        if (diffDays > 8) {
          missingDates.push(`Entre ${sorted[i + 1].date} et ${sorted[i].date} (${diffDays} jours)`)
        }
      }

      const lastDrawDate = getDateObject(sorted[0].date)
      const daysSinceLast = Math.floor((new Date().getTime() - lastDrawDate.getTime()) / (1000 * 60 * 60 * 24))

      let entropyScore = 0
      let entropyStatus: "Normal" | "Anormal" = "Normal"

      if (data.length >= 50) {
        const entropyMetric = calculateShannonEntropy(data)
        entropyScore = Math.round(entropyMetric.normalized * 100)

        // Entropy should be high (>70%) for truly random draws
        if (entropyScore < 60) {
          entropyStatus = "Anormal"
        }
      }

      // Scoring
      let score = 100
      score -= duplicates.length * 10
      score -= missingDates.length * 5
      if (daysSinceLast > 10) score -= 10
      if (entropyStatus === "Anormal") score -= 15
      score = Math.max(0, score)

      let status: IntegrityReport["status"] = "Excellent"
      if (score < 80) status = "Bon"
      if (score < 50) status = "Critique"

      setReport({
        totalDraws: data.length,
        healthScore: score,
        duplicates,
        missingDates,
        lastGapDays: daysSinceLast,
        status,
        entropyScore,
        entropyStatus,
      })
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const getDateObject = (dateStr: string) => {
    const [d, m, y] = dateStr.split("/").map(Number)
    return new Date(y, m - 1, d)
  }

  if (loading) return <div className="p-6 text-center text-gray-500 animate-pulse">Audit des données en cours...</div>
  if (!report) return null

  const getScoreColor = (score: number) => {
    if (score >= 90) return "text-green-500"
    if (score >= 60) return "text-yellow-500"
    return "text-red-500"
  }

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm animate-fade-in">
      <div className="flex justify-between items-center mb-6">
        <h3 className="font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Database className="w-5 h-5 text-indigo-500" /> Santé des Données
        </h3>
        <button
          onClick={analyzeIntegrity}
          className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition"
        >
          <RefreshCw className="w-4 h-4 text-slate-500" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        {/* Score Card */}
        <div className="flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-700">
          <div className="text-xs font-bold text-slate-400 uppercase mb-2">Score d'Intégrité</div>
          <div className={`text-4xl font-black ${getScoreColor(report.healthScore)}`}>{report.healthScore}%</div>
          <span
            className={`text-xs font-bold px-2 py-1 rounded-full mt-2 ${
              report.status === "Excellent"
                ? "bg-green-100 text-green-700"
                : report.status === "Bon"
                  ? "bg-yellow-100 text-yellow-700"
                  : "bg-red-100 text-red-700"
            }`}
          >
            {report.status}
          </span>
        </div>

        {/* Statut Sync */}
        <div className="flex flex-col justify-center p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-700 space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-600 dark:text-slate-400">Total Tirages</span>
            <span className="font-bold text-slate-800 dark:text-white">{report.totalDraws}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-600 dark:text-slate-400">Doublons</span>
            <span className={`font-bold ${report.duplicates.length > 0 ? "text-red-500" : "text-green-500"}`}>
              {report.duplicates.length}
            </span>
          </div>
          {report.entropyScore !== undefined && (
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1">
                <Activity size={12} /> Entropie
              </span>
              <span className={`font-bold ${report.entropyStatus === "Normal" ? "text-green-500" : "text-orange-500"}`}>
                {report.entropyScore}%
              </span>
            </div>
          )}
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-600 dark:text-slate-400">Dernière MAJ</span>
            <span className={`font-bold ${report.lastGapDays > 10 ? "text-orange-500" : "text-green-500"}`}>
              il y a {report.lastGapDays}j
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col justify-center p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl border border-indigo-100 dark:border-indigo-800">
          <h4 className="text-sm font-bold text-indigo-800 dark:text-indigo-300 mb-3">Actions Rapides</h4>
          <button
            onClick={onFixRequest}
            className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-md transition flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-3 h-3" /> Forcer Synchro API
          </button>
          {report.duplicates.length > 0 && (
            <p className="text-[10px] text-red-500 mt-2 text-center">
              Des doublons ont été détectés. Une resynchronisation complète est conseillée.
            </p>
          )}
          {report.entropyStatus === "Anormal" && (
            <p className="text-[10px] text-orange-500 mt-2 text-center">
              L'entropie est anormale. Vérifiez la qualité de la génération aléatoire.
            </p>
          )}
        </div>
      </div>

      {/* Missing Dates Log */}
      {report.missingDates.length > 0 && (
        <div className="bg-orange-50 dark:bg-orange-900/10 p-4 rounded-xl border border-orange-100 dark:border-orange-800">
          <h4 className="text-sm font-bold text-orange-800 dark:text-orange-300 mb-3 flex items-center gap-2">
            <CalendarX className="w-4 h-4" /> Discontinuités Détectées
          </h4>
          <div className="max-h-32 overflow-y-auto space-y-2">
            {report.missingDates.map((msg, idx) => (
              <div
                key={idx}
                className="text-xs text-orange-700 dark:text-orange-400 bg-white dark:bg-slate-800 p-2 rounded border border-orange-200 dark:border-orange-900"
              >
                ⚠️ {msg}
              </div>
            ))}
          </div>
        </div>
      )}

      {report.missingDates.length === 0 && report.duplicates.length === 0 && report.entropyStatus === "Normal" && (
        <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 p-3 rounded-xl border border-green-100 dark:border-green-800">
          <CheckCircle className="w-5 h-5" /> Base de données saine et continue.
        </div>
      )}
    </div>
  )
}
