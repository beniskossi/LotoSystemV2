"use client"

import type React from "react"
import { useState, useEffect, useRef } from "react"
import { fetchResults, addResult, updateResult, deleteResult, bulkAddResults } from "../../services/lotteryService"
import { parseResultFromImage } from "../../services/geminiService"
import { ExternalProviderService } from "../../services/lotobonheurService"
import type { DrawResult } from "../../types"
import { NumberBall } from "../NumberBall"
import { useToast } from "../ui/Toast"
import {
  Pencil,
  Trash2,
  Plus,
  Save,
  X,
  RotateCcw,
  Upload,
  FileJson,
  Camera,
  Sparkles,
  Binary,
  History,
  LayoutGrid,
  Calendar,
  Download,
  CloudDownload,
} from "lucide-react"

interface DrawManagementProps {
  drawName: string
}

export const DrawManagement: React.FC<DrawManagementProps> = ({ drawName }) => {
  const { showToast } = useToast()
  const [results, setResults] = useState<DrawResult[]>([])
  const [loading, setLoading] = useState(true)
  const [activeSubTab, setActiveSubTab] = useState<"manual" | "bulk">("manual")
  const [isFetchingExternal, setIsFetchingExternal] = useState(false)

  const [isScanning, setIsScanning] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const [isEditing, setIsEditing] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [formDate, setFormDate] = useState(new Date().toISOString().split("T")[0])
  const [formWin, setFormWin] = useState<string[]>(Array(5).fill(""))
  const [formMac, setFormMac] = useState<string[]>(Array(5).fill(""))
  const [isSaving, setIsSaving] = useState(false)

  const [bulkData, setBulkData] = useState<string>("")
  const [isImporting, setIsImporting] = useState(false)

  useEffect(() => {
    resetForm()
    loadData()
  }, [drawName])

  const loadData = async () => {
    setLoading(true)
    try {
      const { data } = await fetchResults(drawName, true)
      setResults(data)
    } catch (e) {
      showToast("Erreur de chargement", "error")
    } finally {
      setLoading(false)
    }
  }

  const startCamera = async () => {
    setIsScanning(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
      }
    } catch (err) {
      showToast("Caméra inaccessible", "error")
      setIsScanning(false)
    }
  }

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks()
      tracks.forEach((t) => t.stop())
    }
    setIsScanning(false)
  }

  const captureAndParse = async () => {
    if (!videoRef.current || !canvasRef.current) return
    const canvas = canvasRef.current
    const video = videoRef.current
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const base64 = canvas.toDataURL("image/jpeg", 0.8).split(",")[1]

    showToast("Analyse visuelle en cours...", "info")
    stopCamera()

    try {
      const parsed = await parseResultFromImage(base64)
      if (parsed && parsed.gagnants) {
        setFormWin(parsed.gagnants.map(String))
        if (parsed.machine) setFormMac(parsed.machine.map(String))
        if (parsed.date) {
          const [d, m, y] = parsed.date.split("/")
          setFormDate(`${y}-${m}-${d}`)
        }
        showToast("Données extraites avec succès !", "success")
      } else {
        showToast("Impossible de lire l'image.", "error")
      }
    } catch (e) {
      showToast("Erreur Vision IA.", "error")
    }
  }

  const validateNumbers = (nums: number[]) => {
    if (nums.length !== 5) return "Veuillez saisir 5 numéros."
    if (new Set(nums).size !== 5) return "Les numéros doivent être uniques."
    if (nums.some((n) => n < 1 || n > 90)) return "Les numéros doivent être entre 1 et 90."
    return null
  }

  const handleSave = async () => {
    const winNums = formWin.map(Number).filter((val) => !isNaN(val) && val > 0)
    const macNums = formMac.map(Number).filter((val) => !isNaN(val) && val > 0)
    const error = validateNumbers(winNums)
    if (error) {
      showToast(error, "error")
      return
    }
    setIsSaving(true)
    const [y, m, d] = formDate.split("-")
    const formattedDate = `${d}/${m}/${y}`

    try {
      if (editId) {
        await updateResult(drawName, {
          id: editId,
          date: formattedDate,
          gagnants: winNums,
          machine: macNums.length === 5 ? macNums : undefined,
        })
        showToast(`Registre mis à jour.`, "success")
      } else {
        await addResult(drawName, {
          date: formattedDate,
          gagnants: winNums,
          machine: macNums.length === 5 ? macNums : undefined,
        })
        showToast(`Ajouté à ${drawName}.`, "success")
      }
      resetForm()
      loadData()
    } catch (e: any) {
      showToast(e.message, "error")
    } finally {
      setIsSaving(false)
    }
  }

  const handleBulkImport = async () => {
    if (!bulkData.trim()) return
    setIsImporting(true)
    try {
      // Tentative parsing JSON
      let parsedData
      try {
        parsedData = JSON.parse(bulkData)
        if (!Array.isArray(parsedData)) parsedData = [parsedData]
      } catch (e) {
        // Tentative parsing CSV simple: date,n1,n2,n3,n4,n5,m1,m2,m3,m4,m5
        const rows = bulkData.split("\n")
        parsedData = rows
          .map((r) => {
            const parts = r.split(",")
            if (parts.length < 6) return null
            return {
              date: parts[0],
              gagnants: parts.slice(1, 6).map(Number),
              machine: parts.slice(6, 11).map(Number),
            }
          })
          .filter((x) => x !== null)
      }

      if (parsedData.length === 0) throw new Error("Format d'importation non reconnu.")

      await bulkAddResults(drawName, parsedData)
      showToast(`${parsedData.length} résultats importés !`, "success")
      setBulkData("")
      loadData()
    } catch (e: any) {
      showToast(`Échec Import : ${e.message}`, "error")
    } finally {
      setIsImporting(false)
    }
  }

  const handleFetchExternal = async () => {
    setIsFetchingExternal(true)
    try {
      showToast("Récupération depuis lotobonheur.ci...", "info")
      const externalResults = await ExternalProviderService.fetchLatestResults(drawName)

      if (externalResults.length === 0) {
        showToast("Aucune donnée externe trouvée", "info")
        return
      }

      // Auto-import into system
      await bulkAddResults(drawName, externalResults)
      showToast(`${externalResults.length} résultats synchronisés depuis l'API externe`, "success")
      loadData()
    } catch (error: any) {
      showToast(`Erreur externe: ${error.message}`, "error")
    } finally {
      setIsFetchingExternal(false)
    }
  }

  const resetForm = () => {
    setIsEditing(false)
    setEditId(null)
    setFormWin(Array(5).fill(""))
    setFormMac(Array(5).fill(""))
    setFormDate(new Date().toISOString().split("T")[0])
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-slate-900 text-white p-5 rounded-[2rem] flex items-center justify-between shadow-2xl border border-slate-800">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg">
            <History size={24} className="text-indigo-100" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-400">Registre Master</span>
            <h4 className="text-xl font-black leading-none">{drawName}</h4>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleFetchExternal}
            disabled={isFetchingExternal}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-all text-[10px] font-black uppercase flex items-center gap-2 disabled:opacity-50"
          >
            <CloudDownload size={14} className={isFetchingExternal ? "animate-pulse" : ""} />
            {isFetchingExternal ? "Syncing..." : "Sync Externe"}
          </button>
          <button
            onClick={() => setActiveSubTab(activeSubTab === "manual" ? "bulk" : "manual")}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl transition-all border border-white/5 text-[10px] font-black uppercase flex items-center gap-2"
          >
            {activeSubTab === "manual" ? <FileJson size={14} /> : <Plus size={14} />}
            {activeSubTab === "manual" ? "Bulk Import" : "Saisie Manuelle"}
          </button>
          <button
            onClick={loadData}
            className={`p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all border border-white/5 ${loading ? "animate-spin" : ""}`}
          >
            <RotateCcw size={20} />
          </button>
        </div>
      </div>

      {activeSubTab === "manual" ? (
        <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-xl relative group animate-slide-up">
          <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-700">
            <Plus size={80} />
          </div>

          <div className="flex justify-between items-center mb-10 relative z-10">
            <h3 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3 tracking-tighter">
              {isEditing ? <Pencil className="text-indigo-500" /> : <Plus className="text-emerald-500" />}
              {isEditing ? "Correction du Registre" : "Nouveau Point de Donnée"}
            </h3>
            <div className="flex gap-2">
              <button
                onClick={startCamera}
                className="px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black flex items-center gap-2 hover:bg-indigo-100 transition shadow-sm border border-indigo-100 dark:border-indigo-800"
              >
                <Camera size={14} /> SAISIE VISION
              </button>
              {isEditing && (
                <button
                  onClick={resetForm}
                  className="p-2 bg-slate-100 dark:bg-slate-700 hover:bg-red-50 text-slate-500 rounded-full transition"
                >
                  <X size={20} />
                </button>
              )}
            </div>
          </div>

          {isScanning && (
            <div className="fixed inset-0 z-[100] bg-slate-950 flex flex-col items-center justify-center p-6 animate-fade-in">
              <div className="relative w-full max-w-lg aspect-video rounded-3xl overflow-hidden border-4 border-indigo-500 shadow-2xl">
                <video ref={videoRef} className="w-full h-full object-cover" playsInline />
                <div className="absolute inset-0 border-2 border-white/20 pointer-events-none flex items-center justify-center">
                  <div className="w-64 h-32 border-2 border-indigo-400 animate-pulse rounded-xl"></div>
                </div>
              </div>
              <canvas ref={canvasRef} className="hidden" />
              <div className="flex gap-4 mt-8">
                <button onClick={stopCamera} className="px-8 py-3 bg-white/10 text-white rounded-2xl font-bold">
                  ANNULER
                </button>
                <button
                  onClick={captureAndParse}
                  className="px-10 py-3 bg-indigo-600 text-white rounded-2xl font-black flex items-center gap-2 shadow-xl"
                >
                  <Sparkles size={18} /> CAPTURER & ANALYSER
                </button>
              </div>
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-8 items-end relative z-10">
            <div className="lg:col-span-3 space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                <Calendar size={12} /> Horodatage
              </label>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full p-4 rounded-3xl border-2 border-slate-100 dark:bg-slate-950 dark:border-slate-700 font-black text-slate-700 dark:text-white focus:border-indigo-500 outline-none transition-all shadow-sm"
              />
            </div>
            <div className="lg:col-span-9 grid md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.2em]">
                  Vecteur Gagnants (5)
                </label>
                <div className="flex gap-2">
                  {formWin.map((v, i) => (
                    <input
                      key={i}
                      type="number"
                      value={v}
                      onChange={(e) => {
                        const n = [...formWin]
                        n[i] = e.target.value
                        setFormWin(n)
                      }}
                      className="w-full h-14 text-center rounded-2xl border-2 border-emerald-100 dark:bg-slate-950 dark:border-emerald-900/20 font-black text-xl text-emerald-600 focus:border-emerald-500 outline-none shadow-sm"
                      placeholder="?"
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em]">
                  Vecteur Machine (Optionnel)
                </label>
                <div className="flex gap-2">
                  {formMac.map((v, i) => (
                    <input
                      key={i}
                      type="number"
                      value={v}
                      onChange={(e) => {
                        const n = [...formMac]
                        n[i] = e.target.value
                        setFormMac(n)
                      }}
                      className="w-full h-14 text-center rounded-2xl border-2 border-slate-100 dark:bg-slate-950 dark:border-slate-700 font-black text-xl text-slate-400 focus:border-indigo-400 outline-none shadow-sm"
                      placeholder="?"
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-12 flex justify-end gap-4 relative z-10 border-t border-slate-50 dark:border-slate-700 pt-8">
            <button
              onClick={handleSave}
              disabled={isSaving}
              className={`px-10 py-4 bg-slate-900 text-white font-black rounded-3xl shadow-2xl transition transform active:scale-95 flex items-center gap-3 hover:bg-indigo-600 ${isSaving ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              {isSaving ? <RotateCcw className="animate-spin" size={18} /> : <Save size={18} />}
              {isEditing ? "MISE À JOUR REGISTRE" : "VALIDER L'ENREGISTREMENT"}
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-xl animate-slide-up">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3 tracking-tighter">
              <Upload className="text-indigo-600" /> Importation de Masse
            </h3>
          </div>
          <p className="text-sm text-slate-500 mb-6 font-medium italic leading-relaxed">
            Collez vos données au format JSON (tableau d'objets) ou CSV (Date,G1,G2,G3,G4,G5,M1,M2,M3,M4,M5). Nexus
            validera chaque ligne avant synchronisation.
          </p>
          <textarea
            value={bulkData}
            onChange={(e) => setBulkData(e.target.value)}
            placeholder='[{"date":"12/12/2024","gagnants":[1,2,3,4,5],"machine":[6,7,8,9,10]}]'
            className="w-full h-64 p-6 bg-slate-50 dark:bg-slate-950 rounded-[2rem] border-2 border-dashed border-slate-200 dark:border-slate-800 font-mono text-xs outline-none focus:border-indigo-500 transition-all mb-8"
          />
          <div className="flex justify-end gap-4">
            <button
              onClick={() => setBulkData("")}
              className="px-6 py-3 text-slate-400 font-bold uppercase text-[10px] tracking-widest hover:text-slate-600"
            >
              Vider
            </button>
            <button
              onClick={handleBulkImport}
              disabled={isImporting || !bulkData.trim()}
              className="px-10 py-4 bg-indigo-600 text-white font-black rounded-3xl shadow-xl transition transform active:scale-95 disabled:opacity-50 flex items-center gap-3 uppercase text-[10px] tracking-widest"
            >
              {isImporting ? <RotateCcw className="animate-spin" size={14} /> : <Save size={14} />}
              Lancer l'injection Master
            </button>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-800 rounded-[3rem] border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-slate-50 bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center">
          <div>
            <h4 className="text-lg font-black flex items-center gap-2 tracking-tighter">
              <LayoutGrid size={20} className="text-indigo-500" /> Flux d'Historique : {drawName}
            </h4>
            <p className="text-[10px] text-slate-400 font-black uppercase">{results.length} signatures enregistrées</p>
          </div>
          <button
            onClick={() => {
              const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(results))
              const downloadAnchorNode = document.createElement("a")
              downloadAnchorNode.setAttribute("href", dataStr)
              downloadAnchorNode.setAttribute("download", `nexus_export_${drawName}.json`)
              document.body.appendChild(downloadAnchorNode)
              downloadAnchorNode.click()
              downloadAnchorNode.remove()
            }}
            className="p-2.5 text-indigo-500 hover:bg-indigo-50 rounded-xl transition"
            title="Tout Exporter"
          >
            <Download size={20} />
          </button>
        </div>
        <div className="divide-y divide-slate-50 dark:divide-slate-700">
          {results.slice(0, 15).map((res) => (
            <div
              key={res.id}
              className="p-6 flex flex-col xl:flex-row items-center justify-between gap-8 hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-all group"
            >
              <div className="flex items-center gap-6">
                <div className="p-3.5 bg-white dark:bg-slate-800 border border-slate-100 rounded-2xl group-hover:bg-indigo-600 transition-colors">
                  <Calendar size={18} className="text-slate-400 group-hover:text-white" />
                </div>
                <div className="text-base font-black text-slate-800 dark:text-white">{res.date}</div>
              </div>

              <div className="flex flex-col gap-2 items-center">
                <div className="flex gap-2">
                  {res.gagnants.map((n) => (
                    <NumberBall key={n} number={n} size="sm" />
                  ))}
                </div>
                {res.machine && res.machine.length === 5 && (
                  <div className="flex items-center gap-2">
                    <Binary size={10} className="text-slate-400" />
                    <div className="flex gap-1">
                      {res.machine.map((n) => (
                        <div
                          key={n}
                          className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-[8px] font-black text-slate-500 border border-slate-200 dark:border-slate-600"
                        >
                          {n}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-all">
                <button
                  onClick={() => {
                    setFormDate(res.date.split("/").reverse().join("-"))
                    setFormWin(res.gagnants.map(String))
                    setFormMac(res.machine?.map(String) || Array(5).fill(""))
                    setEditId(res.id)
                    setIsEditing(true)
                    window.scrollTo({ top: 0, behavior: "smooth" })
                  }}
                  className="p-3 bg-white dark:bg-slate-800 border text-indigo-500 rounded-2xl hover:bg-indigo-600 hover:text-white transition"
                >
                  <Pencil size={18} />
                </button>
                <button
                  onClick={() => {
                    if (confirm("Archiver définitivement ?")) deleteResult(drawName, res.id).then(loadData)
                  }}
                  className="p-3 bg-white dark:bg-slate-800 border text-red-500 rounded-2xl hover:bg-red-500 hover:text-white transition"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
