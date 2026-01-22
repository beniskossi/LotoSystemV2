"use client"

import type React from "react"
import { useState, useEffect, useMemo } from "react"
import { AlgoRadar } from "../AlgoRadar"
import {
  getAlgoWeights,
  saveAlgoWeights,
  getDefaultWeights,
  getAdaptiveRules,
  saveAdaptiveRules,
  getDefaultRules,
} from "../../services/predictionEngine"
import type { AlgoWeights, AdaptiveRules } from "../../types"
import { useToast } from "../ui/Toast"
import { Sliders, Save, Scale, Activity, Gauge, AlertCircle, Cloud, CloudOff, Dna, Loader2 } from "lucide-react"
import { fetchResults } from "../../services/lotteryService"
import { SyncManager } from "../../services/syncManager"
import { isSupabaseConfigured } from "../../services/supabaseClient"

interface ExpertTuningPanelProps {
  selectedDrawName: string
}

export const ExpertTuningPanel: React.FC<ExpertTuningPanelProps> = ({ selectedDrawName }) => {
  const { showToast } = useToast()
  const [weights, setWeights] = useState<AlgoWeights>(getDefaultWeights())
  const [rules, setRules] = useState<AdaptiveRules>(getDefaultRules())
  const [isDirty, setIsDirty] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(null)
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [optimizationResult, setOptimizationResult] = useState<{
    bestFitness: number
    generations: number
    diversity: number
  } | null>(null)

  useEffect(() => {
    const loadedWeights = getAlgoWeights(selectedDrawName)
    const loadedRules = getAdaptiveRules(selectedDrawName)
    setWeights(loadedWeights)
    setRules(loadedRules)
    setIsDirty(false)
  }, [selectedDrawName])

  const totalWeight = useMemo(() => {
    const vals = Object.values(weights) as number[]
    return vals.reduce((a, b) => a + b, 0)
  }, [weights])

  const handleWeightChange = (key: keyof AlgoWeights, value: string) => {
    const numValue = Number.parseFloat(value)
    setWeights((prev) => ({ ...prev, [key]: numValue }))
    setIsDirty(true)
  }

  const handleAutoNormalize = () => {
    if (totalWeight === 0) return
    const normalized = { ...weights }
    const keys = Object.keys(normalized) as Array<keyof AlgoWeights>
    keys.forEach((k) => {
      normalized[k] = Number.parseFloat((normalized[k] / totalWeight).toFixed(4))
    })
    setWeights(normalized)
    setIsDirty(true)
    showToast("Poids normalisés à 1.0", "info")
  }

  const handleSave = async () => {
    if (Math.abs(totalWeight - 1.0) > 0.05) {
      if (!window.confirm("La masse totale s'écarte de 1.0. Voulez-vous normaliser avant de sauvegarder ?")) {
        saveAlgoWeights(selectedDrawName, weights)
      } else {
        handleAutoNormalize()
        saveAlgoWeights(selectedDrawName, weights)
      }
    } else {
      saveAlgoWeights(selectedDrawName, weights)
    }
    saveAdaptiveRules(selectedDrawName, rules)

    if (isSupabaseConfigured()) {
      setIsSyncing(true)
      try {
        await SyncManager.scheduleUpsert("algo_weights", {
          draw_name: selectedDrawName,
          weights: { ...weights, ...rules },
          updated_at: new Date().toISOString(),
        })
        setLastSyncTime(Date.now())
        showToast(`Configuration synchronisée avec Supabase`, "success")
      } catch (error) {
        showToast(`Erreur de sync: ${error}`, "error")
      } finally {
        setIsSyncing(false)
      }
    }

    setIsDirty(false)
    showToast(`Configuration pour ${selectedDrawName} enregistrée.`, "success")
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Action Bar */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xl flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg">
            <Sliders size={24} />
          </div>
          <div>
            <h3 className="text-xl font-black text-slate-800 dark:text-white">Expert Tuning</h3>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">
              Ajustement du modèle pour {selectedDrawName}
            </p>
            {lastSyncTime && (
              <p className="text-[9px] text-emerald-500 flex items-center gap-1 mt-1">
                <Cloud size={10} /> Sync: {new Date(lastSyncTime).toLocaleTimeString()}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 w-full md:w-auto">
          <button
            onClick={handleAutoNormalize}
            className="flex-1 md:flex-none px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-black flex items-center justify-center gap-2 hover:bg-slate-200 transition"
          >
            <Scale size={14} /> AUTO-EQUILIBRE
          </button>
          <button
            onClick={handleSave}
            disabled={!isDirty || isSyncing}
            className={`flex-1 md:flex-none px-6 py-2 rounded-xl text-xs font-black shadow-lg transition transform active:scale-95 flex items-center justify-center gap-2 ${isDirty && !isSyncing ? "bg-indigo-600 text-white hover:bg-indigo-700" : "bg-slate-200 text-slate-400 dark:bg-slate-700 cursor-not-allowed"}`}
          >
            {isSyncing ? <CloudOff className="animate-spin" size={14} /> : <Save size={14} />}
            {isSyncing ? "SYNC..." : isDirty ? "ENREGISTRER" : "A JOUR"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Visualisation DNA */}
        <div className="xl:col-span-4 space-y-6">
          <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden border border-slate-800 group">
            <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/10 rounded-full blur-[80px] group-hover:bg-indigo-500/20 transition-colors"></div>
            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-indigo-400 mb-8 flex items-center gap-2">
              Signature Algorithmique
            </h4>

            <div className="h-64 mb-8">
              <AlgoRadar weights={weights} height={250} />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-end">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Masse Totale</span>
                <span
                  className={`text-2xl font-black ${Math.abs(totalWeight - 1.0) < 0.01 ? "text-emerald-400" : "text-orange-400"}`}
                >
                  {totalWeight.toFixed(3)}
                </span>
              </div>
              <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${Math.abs(totalWeight - 1.0) < 0.01 ? "bg-emerald-500" : "bg-orange-500"}`}
                  style={{ width: `${Math.min(100, totalWeight * 100)}%` }}
                ></div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-700 shadow-sm">
            <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase mb-4 flex items-center gap-2">
              <Gauge size={16} className="text-pink-500" /> Paramètres de Plasticité
            </h4>
            <div className="space-y-6">
              {(["lambdaDecay", "echoDecay", "machineBoost", "mirrorBoost"] as Array<keyof AdaptiveRules>).map((k) => (
                <div key={k} className="space-y-2">
                  <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
                    <span>{k}</span>
                    <span className="text-pink-500 font-mono">{(rules as any)[k]}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max={k.includes("Boost") ? "100" : "0.5"}
                    step={k.includes("Boost") ? "1" : "0.01"}
                    value={(rules as any)[k]}
                    onChange={(e) => {
                      setRules({ ...rules, [k]: Number.parseFloat(e.target.value) })
                      setIsDirty(true)
                    }}
                    className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full appearance-none cursor-pointer accent-pink-500"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Weights Grid */}
        <div className="xl:col-span-8 bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h4 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
              <Activity size={20} className="text-indigo-500" /> Réseau de Neurones (16)
            </h4>
            <div className="flex items-center gap-2 px-3 py-1 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-full text-[10px] font-black border border-emerald-100 dark:border-emerald-800">
              TEMPS RÉEL ACTIVÉ
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-x-12 gap-y-6">
            {(Object.keys(weights) as Array<keyof AlgoWeights>).map((key) => (
              <div key={key} className="group">
                <div className="flex justify-between mb-2">
                  <label className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 tracking-tighter group-hover:text-indigo-500 transition-colors">
                    {key}
                  </label>
                  <span className="text-xs font-black font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/50 px-2 py-0.5 rounded-lg border border-indigo-100 dark:border-indigo-800">
                    {(weights[key] * 100).toFixed(1)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.001"
                  value={weights[key]}
                  onChange={(e) => handleWeightChange(key, e.target.value)}
                  className="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full appearance-none cursor-pointer accent-indigo-600"
                />
              </div>
            ))}
          </div>

          <div className="mt-12 p-6 bg-slate-50 dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 flex items-start gap-4">
            <AlertCircle className="text-indigo-500 flex-shrink-0 mt-1" />
            <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              <strong className="text-slate-700 dark:text-slate-200">Stratégie d'optimisation :</strong> Favorisez les
              algos <span className="font-bold">Spectral</span> et <span className="font-bold">Orchestration</span> pour
              les jeux à faible entropie. Augmentez <span className="font-bold">Momentum</span> et{" "}
              <span className="font-bold">Gap Velocity</span> en cas de régime chaotique.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
