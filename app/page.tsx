"use client"

import { useState, useEffect, Suspense, lazy } from "react"
import { checkAndSyncTodaysResults, subscribeToGlobalRealtime, runPrefetchingPipeline } from "@/services/lotteryService"
import { SyncManager } from "@/services/syncManager"
import type { Draw } from "@/types"
import { ToastProvider, useToast } from "@/components/ui/Toast"
import { GlobalErrorListener } from "@/components/GlobalErrorListener"
import { WatchlistMonitor } from "@/components/WatchlistMonitor"
import { ShieldCheck, Zap, Shield, Settings, CloudOff, FlaskConical } from "lucide-react"

const DrawSelector = lazy(() =>
  import("@/components/DrawSelector").then((module) => ({ default: module.DrawSelector })),
)
const DrawDetails = lazy(() => import("@/components/DrawDetails").then((module) => ({ default: module.DrawDetails })))
const GlobalDashboard = lazy(() =>
  import("@/components/GlobalDashboard").then((module) => ({ default: module.GlobalDashboard })),
)
const QuantumLab = lazy(() => import("@/components/QuantumLab").then((module) => ({ default: module.QuantumLab })))
const AdminPanel = lazy(() =>
  import("@/components/admin/AdminPanel").then((module) => ({ default: module.AdminPanel })),
)
const InstallPrompt = lazy(() =>
  import("@/components/InstallPrompt").then((module) => ({ default: module.InstallPrompt })),
)
const DarkModeToggle = lazy(() =>
  import("@/components/DarkModeToggle").then((module) => ({ default: module.DarkModeToggle })),
)

const AppLoader = () => (
  <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
    <div className="relative">
      <div className="w-16 h-16 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin"></div>
      <div className="absolute inset-0 flex items-center justify-center text-xl animate-pulse">✨</div>
    </div>
    <p className="text-slate-400 font-black text-[10px] uppercase tracking-[0.3em] animate-pulse text-center px-6">
      Nexus Engine v6.2...
    </p>
  </div>
)

function AppContent() {
  const { showToast } = useToast()
  const [selectedDraw, setSelectedDraw] = useState<Draw | null>(null)
  const [viewMode, setViewMode] = useState<"home" | "admin" | "lab">("home")
  const [theme, setTheme] = useState("system")
  const [isOnline, setIsOnline] = useState(true)
  const [pendingSync, setPendingSync] = useState(0)
  const [isComputing, setIsComputing] = useState(false)

  // Initialize theme from localStorage
  useEffect(() => {
    const savedTheme = localStorage.getItem("theme") || "system"
    setTheme(savedTheme)
  }, [])

  useEffect(() => {
    const root = window.document.documentElement
    const isDark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
    root.classList.toggle("dark", isDark)
    localStorage.setItem("theme", theme)
  }, [theme])

  useEffect(() => {
    setIsOnline(navigator.onLine)
    SyncManager.init()
    const syncOnStartup = async () => {
      if (navigator.onLine) {
        await checkAndSyncTodaysResults()
        await SyncManager.processQueue()
        runPrefetchingPipeline()
      }
    }
    syncOnStartup()
    const syncInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        checkAndSyncTodaysResults()
        runPrefetchingPipeline()
      }
    }, 300000)
    const unsubscribe = subscribeToGlobalRealtime()
    const handleOnline = () => {
      setIsOnline(true)
      showToast("Nexus Reconnecté.", "success")
      checkAndSyncTodaysResults(true)
      SyncManager.processQueue()
    }
    const handleOffline = () => {
      setIsOnline(false)
      showToast("Liaison Interrompue.", "info")
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        checkAndSyncTodaysResults()
        SyncManager.processQueue()
      }
    }
    const handleQueueUpdate = (e: any) => setPendingSync(e.detail?.count || 0)
    const handleComputeState = (e: any) => setIsComputing(e.detail?.state || false)

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)
    window.addEventListener("visibilitychange", handleVisibilityChange)
    window.addEventListener("SYNC_QUEUE_UPDATE", handleQueueUpdate)
    window.addEventListener("NEXUS_COMPUTING_STATE" as any, handleComputeState)

    return () => {
      clearInterval(syncInterval)
      unsubscribe()
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
      window.removeEventListener("visibilitychange", handleVisibilityChange)
      window.removeEventListener("SYNC_QUEUE_UPDATE", handleQueueUpdate)
      window.removeEventListener("NEXUS_COMPUTING_STATE" as any, handleComputeState)
    }
  }, [showToast])

  const handleDashboardSelect = (draw: Draw) => {
    setSelectedDraw(draw)
    setViewMode("home")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const renderMainContent = () => {
    if (viewMode === "admin") return <AdminPanel />
    if (viewMode === "lab") return <QuantumLab />
    if (selectedDraw)
      return (
        <div className="animate-slide-up w-full max-w-full overflow-hidden">
          <button
            onClick={() => setSelectedDraw(null)}
            className="mb-6 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all group px-4 py-3 rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-slate-100 dark:border-slate-700"
          >
            <span className="group-hover:-translate-x-1 transition-transform">←</span> Retour
          </button>
          <DrawDetails draw={selectedDraw} />
        </div>
      )
    return (
      <div className="mt-4 space-y-8 w-full max-w-full overflow-hidden">
        <WatchlistMonitor />
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-md rounded-[2rem] md:rounded-[2.5rem] shadow-sm border border-slate-200/60 dark:border-slate-700/60 p-4 md:p-6 animate-fade-in relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform duration-700"></div>
          <DrawSelector onDrawSelect={setSelectedDraw} />
        </div>
        <GlobalDashboard onSelectDraw={handleDashboardSelect} />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-sans transition-colors duration-500 relative overflow-x-hidden selection:bg-indigo-500/30">
      <GlobalErrorListener />
      <header className="fixed top-0 w-full z-50 backdrop-blur-xl bg-white/70 dark:bg-slate-900/80 border-b border-slate-200/60 dark:border-slate-800/60 transition-all duration-300 safe-top">
        {isComputing && (
          <div className="absolute bottom-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-indigo-500 to-transparent w-full animate-pulse"></div>
        )}
        <div className="container mx-auto px-4 h-16 md:h-[72px] flex justify-between items-center">
          <div
            onClick={() => {
              setSelectedDraw(null)
              setViewMode("home")
            }}
            className="flex items-center gap-3 cursor-pointer group select-none"
          >
            <div className="w-9 h-9 md:w-11 md:h-11 bg-gradient-to-br from-indigo-600 to-violet-700 text-white rounded-xl flex items-center justify-center text-lg md:text-xl shadow-lg ring-1 ring-white/20 group-hover:scale-105 transition-all">
              <span className="font-bold">8</span>
            </div>
            <div className="flex flex-col">
              <h1 className="text-sm md:text-2xl font-black tracking-tight text-slate-800 dark:text-white leading-none">
                Loto<span className="text-indigo-600 dark:text-indigo-400">Pro</span>
              </h1>
              <span className="hidden sm:block text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] mt-1">
                ENGINE V6.2
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
            {pendingSync > 0 && (
              <div className="flex items-center gap-1 text-[9px] font-black text-orange-500 bg-orange-100 dark:bg-orange-900/30 px-2 py-1.5 rounded-full border border-orange-200/50">
                <CloudOff className="w-3 h-3" />
                <span className="hidden sm:inline">{pendingSync}</span>
              </div>
            )}
            <div className="flex items-center bg-gray-100/50 dark:bg-white/5 p-1 rounded-2xl border border-gray-200/50 dark:border-white/5">
              <button
                onClick={() => setViewMode(viewMode === "lab" ? "home" : "lab")}
                className={`p-1.5 md:p-2 rounded-xl transition-all duration-300 ${viewMode === "lab" ? "bg-indigo-600 text-white shadow-lg" : "text-slate-400 hover:text-indigo-600"}`}
              >
                <FlaskConical className="w-4 h-4 md:w-5 md:h-5" />
              </button>
              <button
                onClick={() => setViewMode(viewMode === "admin" ? "home" : "admin")}
                className={`p-1.5 md:p-2 rounded-xl transition-all duration-300 ${viewMode === "admin" ? "bg-indigo-600 text-white shadow-lg" : "text-slate-400 hover:text-indigo-600"}`}
              >
                {viewMode === "admin" ? (
                  <span className="font-bold">Dashboard</span>
                ) : (
                  <Settings className="w-4 h-4 md:w-5 md:h-5" />
                )}
              </button>
            </div>
            <div className="h-6 w-px bg-slate-200 dark:bg-slate-700 mx-0.5"></div>
            <Suspense fallback={<div className="w-8 h-8"></div>}>
              <DarkModeToggle theme={theme} setTheme={setTheme} />
            </Suspense>
          </div>
        </div>
      </header>
      <main
        className={`container mx-auto px-3 md:px-4 pt-20 md:pt-28 pb-24 relative z-10 space-y-6 min-h-screen transition-all duration-500 ${viewMode === "admin" || viewMode === "lab" ? "max-w-7xl" : "max-w-6xl"}`}
      >
        <Suspense fallback={<AppLoader />}>{renderMainContent()}</Suspense>
      </main>
      <footer className="relative z-10 py-12 text-center text-slate-500 dark:text-slate-400 text-[9px] md:text-[10px] uppercase tracking-widest border-t border-slate-200/50 dark:border-slate-800/50 bg-white/30 dark:bg-slate-900/30 backdrop-blur-sm safe-bottom">
        <div className="flex justify-center items-center gap-6 mb-4 opacity-70 font-black">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3 h-3 text-green-500" /> SÉCURISÉ
          </span>
          <span className="flex items-center gap-1.5">
            <Zap className="w-3 h-3 text-yellow-500" /> TEMPS RÉEL
          </span>
        </div>
        <p className="opacity-40">&copy; {new Date().getFullYear()} SystemLoto Pro • Elite Engineering</p>
      </footer>
      {!isOnline && (
        <div className="fixed bottom-0 left-0 right-0 bg-red-600 text-white text-center text-[9px] font-black uppercase tracking-[0.2em] py-3 z-[60] shadow-2xl animate-slide-up safe-bottom">
          <span className="flex items-center justify-center gap-2">
            <Shield className="w-3 h-3 animate-pulse" /> Mode Local Uniquement
          </span>
        </div>
      )}
      <Suspense fallback={null}>
        <InstallPrompt />
      </Suspense>
    </div>
  )
}

export default function MainApp() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  )
}
