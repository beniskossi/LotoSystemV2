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
  const [importProgress, setImportProgress] = useState(0)
  const [parsedPreview, setParsedPreview] = useState<Array<{ row: any; valid: boolean; error?: string }>>([])
  const [importStats, setImportStats] = useState<{ imported: number; errors: number } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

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

  const parseAndValidate = (raw: string): Array<{ row: any; valid: boolean; error?: string }> => {
    let rows: any[] = []
    try {
      const json = JSON.parse(raw)
      rows = Array.isArray(json) ? json : [json]
    } catch {
      // CSV: date,g1,g2,g3,g4,g5[,m1,m2,m3,m4,m5]
      rows = raw
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#") && !line.toLowerCase().startsWith("date"))
        .map((line) => {
          const parts = line.split(/[,;]/).map((p) => p.trim())
          if (parts.length < 6) return null
          return {
            date: parts[0],
            gagnants: parts.slice(1, 6).map(Number),
            machine: parts.length >= 11 ? parts.slice(6, 11).map(Number) : undefined,
          }
        })
        .filter(Boolean)
    }

    return rows.map((row) => {
      if (!row) return { row, valid: false, error: "Ligne vide ou invalide" }
      const g = row.gagnants
      if (!Array.isArray(g) || g.length !== 5) return { row, valid: false, error: "5 numeros gagnants requis" }
      if (g.some((n: number) => isNaN(n) || n < 1 || n > 90)) return { row, valid: false, error: "Numeros hors intervalle 1-90" }
      if (new Set(g).size !== 5) return { row, valid: false, error: "Numeros dupliques" }
      if (!row.date) return { row, valid: false, error: "Date manquante" }
      return { row, valid: true }
    })
  }

  const handleTextChange = (val: string) => {
    setBulkData(val)
    setImportStats(null)
    if (val.trim().length > 10) {
      try { setParsedPreview(parseAndValidate(val)) } catch { setParsedPreview([]) }
    } else {
      setParsedPreview([])
    }
  }

  const handleFileUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target?.result as string
      setBulkData(content)
      setImportStats(null)
      try { setParsedPreview(parseAndValidate(content)) } catch { setParsedPreview([]) }
    }
    reader.readAsText(file)
  }

  const handleBulkImport = async () => {
    const validated = parseAndValidate(bulkData)
    const valid = validated.filter((v) => v.valid).map((v) => v.row)
    if (valid.length === 0) {
      showToast("Aucune ligne valide a importer.", "error")
      return
    }
    setIsImporting(true)
    setImportProgress(0)
    setImportStats(null)
    try {
      const chunkSize = 50
      let imported = 0
      for (let i = 0; i < valid.length; i += chunkSize) {
        const chunk = valid.slice(i, i + chunkSize)
        await bulkAddResults(drawName, chunk)
        imported += chunk.length
        setImportProgress(Math.round((imported / valid.length) * 100))
      }
      setImportStats({ imported, errors: validated.length - valid.length })
      showToast(`${imported} resultats importes avec succes !`, "success")
      setBulkData("")
      setParsedPreview([])
      loadData()
    } catch (e: any) {
      showToast(`Echec import : ${e.message}`, "error")
    } finally {
      setIsImporting(false)
      setImportProgress(0)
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
        <div className="space-y-6 animate-slide-up">
          {/* Header card */}
          <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-xl">
            <h3 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3 tracking-tighter mb-2">
              <Upload className="text-indigo-600" /> Importation de Masse
            </h3>
            <p className="text-xs text-slate-500 font-medium leading-relaxed">
              Formats acceptes: <span className="font-black text-indigo-500">JSON</span> (tableau d'objets) ou <span className="font-black text-indigo-500">CSV</span> (Date,G1,G2,G3,G4,G5,M1,M2,M3,M4,M5). La validation est effectuee ligne par ligne avant l'import.
            </p>
          </div>

          {/* Upload zone */}
          <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-xl">
            <div className="grid md:grid-cols-2 gap-6 mb-6">
              {/* File upload */}
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFileUpload(f) }}
                className="flex flex-col items-center justify-center gap-3 p-8 border-2 border-dashed border-indigo-200 dark:border-indigo-900 rounded-3xl cursor-pointer hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-all group"
              >
                <div className="p-4 bg-indigo-100 dark:bg-indigo-900/40 rounded-2xl group-hover:bg-indigo-200 transition">
                  <Upload size={28} className="text-indigo-600" />
                </div>
                <div className="text-center">
                  <p className="font-black text-slate-700 dark:text-white text-sm">Glisser un fichier ici</p>
                  <p className="text-xs text-slate-400 mt-1">ou cliquer pour parcourir (.json, .csv, .txt)</p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.csv,.txt"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); e.target.value = "" }}
                />
              </div>

              {/* Format examples */}
              <div className="space-y-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Exemples de format</p>
                <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-700">
                  <p className="text-[9px] font-black uppercase text-emerald-500 mb-2">CSV</p>
                  <code className="text-[10px] text-slate-600 dark:text-slate-300 font-mono leading-relaxed block">
                    12/12/2024,5,14,27,43,68,3,11,22,55,77<br />
                    13/12/2024,8,19,30,51,72
                  </code>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-700">
                  <p className="text-[9px] font-black uppercase text-indigo-500 mb-2">JSON</p>
                  <code className="text-[10px] text-slate-600 dark:text-slate-300 font-mono leading-relaxed block">
                    {`[{"date":"12/12/2024","gagnants":[5,14,27,43,68]}]`}
                  </code>
                </div>
              </div>
            </div>

            {/* Textarea */}
            <textarea
              value={bulkData}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder="Ou collez directement vos donnees ici..."
              className="w-full h-40 p-5 bg-slate-50 dark:bg-slate-950 rounded-2xl border-2 border-slate-200 dark:border-slate-800 font-mono text-xs outline-none focus:border-indigo-500 transition-all resize-none"
            />
          </div>

          {/* Preview table */}
          {parsedPreview.length > 0 && (
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
              <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
                <div>
                  <h4 className="font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <LayoutGrid size={16} className="text-indigo-500" /> Apercu des donnees ({parsedPreview.length} lignes)
                  </h4>
                  <div className="flex gap-4 mt-1">
                    <span className="text-[10px] font-black text-emerald-500">{parsedPreview.filter(r => r.valid).length} valides</span>
                    <span className="text-[10px] font-black text-red-400">{parsedPreview.filter(r => !r.valid).length} erreurs</span>
                  </div>
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-50 dark:divide-slate-700/50">
                {parsedPreview.slice(0, 50).map((item, i) => (
                  <div key={i} className={`px-6 py-3 flex items-center gap-4 text-xs ${item.valid ? "hover:bg-slate-50 dark:hover:bg-slate-900/30" : "bg-red-50 dark:bg-red-900/10"}`}>
                    <span className="w-6 text-slate-400 font-mono text-[10px]">{i + 1}</span>
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${item.valid ? "bg-emerald-400" : "bg-red-400"}`} />
                    {item.valid ? (
                      <>
                        <span className="font-black text-slate-600 dark:text-slate-300 w-24 flex-shrink-0">{item.row.date}</span>
                        <div className="flex gap-1">
                          {item.row.gagnants?.map((n: number, j: number) => (
                            <span key={j} className="w-7 h-7 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 rounded-lg flex items-center justify-center font-black text-[10px]">{n}</span>
                          ))}
                        </div>
                        {item.row.machine?.length === 5 && (
                          <div className="flex gap-1 opacity-60">
                            {item.row.machine.map((n: number, j: number) => (
                              <span key={j} className="w-6 h-6 bg-slate-100 dark:bg-slate-700 rounded-md flex items-center justify-center font-bold text-[9px] text-slate-500">{n}</span>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="text-red-500 font-bold">{item.error} — {JSON.stringify(item.row).slice(0, 60)}</span>
                    )}
                  </div>
                ))}
                {parsedPreview.length > 50 && (
                  <div className="px-6 py-3 text-center text-[10px] text-slate-400 font-bold">
                    + {parsedPreview.length - 50} lignes supplementaires non affichees
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Progress bar */}
          {isImporting && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700">
              <div className="flex justify-between mb-2">
                <span className="text-xs font-black text-slate-600 dark:text-slate-300">Import en cours...</span>
                <span className="text-xs font-black text-indigo-600">{importProgress}%</span>
              </div>
              <div className="w-full h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                  style={{ width: `${importProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Success stats */}
          {importStats && (
            <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 p-6 rounded-3xl flex items-center gap-4">
              <div className="p-3 bg-emerald-500 text-white rounded-2xl"><Save size={20} /></div>
              <div>
                <p className="font-black text-emerald-700 dark:text-emerald-300">{importStats.imported} resultats importes avec succes</p>
                {importStats.errors > 0 && <p className="text-xs text-red-500 font-bold mt-0.5">{importStats.errors} lignes ignorees (erreurs de validation)</p>}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-4">
            <button
              onClick={() => { setBulkData(""); setParsedPreview([]); setImportStats(null) }}
              className="px-6 py-3 text-slate-400 font-bold uppercase text-[10px] tracking-widest hover:text-slate-600 transition"
            >
              Vider
            </button>
            <button
              onClick={handleBulkImport}
              disabled={isImporting || parsedPreview.filter(r => r.valid).length === 0}
              className="px-10 py-4 bg-indigo-600 text-white font-black rounded-3xl shadow-xl transition transform active:scale-95 disabled:opacity-50 flex items-center gap-3 uppercase text-[10px] tracking-widest"
            >
              {isImporting ? <RotateCcw className="animate-spin" size={14} /> : <Save size={14} />}
              Importer {parsedPreview.filter(r => r.valid).length > 0 ? `${parsedPreview.filter(r => r.valid).length} resultats` : ""}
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
