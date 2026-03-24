"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import type { Draw, DrawResult, AlgoWeights, AdaptiveRules, SyncLog } from "@/types"
import { ALL_DRAWS } from "@/constants"
import { LotteryService } from "@/services/lotteryService"
import { SyncManager } from "@/services/syncManager"
import { UserPreferencesService } from "@/services/userPreferencesService"
import { syncPredictionsFromCloud } from "@/services/predictionHistoryService"

interface AppState {
  // Draw selection
  selectedDraw: Draw | null
  setSelectedDraw: (draw: Draw | null) => void

  // View mode
  viewMode: "home" | "admin" | "lab"
  setViewMode: (mode: "home" | "admin" | "lab") => void

  // Theme
  theme: string
  setTheme: (theme: string) => void

  // Connection status
  isOnline: boolean
  pendingSync: number

  // Draw results (shared across all tabs)
  drawResults: Map<string, DrawResult[]>
  refreshDrawResults: (drawName: string) => Promise<void>

  // Algorithm weights (shared)
  algoWeights: AlgoWeights
  updateAlgoWeights: (weights: AlgoWeights) => Promise<void>

  // Adaptive rules (shared)
  adaptiveRules: AdaptiveRules
  updateAdaptiveRules: (rules: AdaptiveRules) => Promise<void>

  // Sync logs
  syncLogs: SyncLog[]

  // Computing state
  isComputing: boolean
  setIsComputing: (computing: boolean) => void
}

const AppStateContext = createContext<AppState | undefined>(undefined)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [selectedDraw, setSelectedDrawState] = useState<Draw | null>(null)
  const [viewMode, setViewModeState] = useState<"home" | "admin" | "lab">("home")
  const [theme, setThemeState] = useState("system")
  const [isOnline, setIsOnline] = useState(true)
  const [pendingSync, setPendingSync] = useState(0)
  const [drawResults, setDrawResults] = useState<Map<string, DrawResult[]>>(new Map())
  const [algoWeights, setAlgoWeights] = useState<AlgoWeights>(() => UserPreferencesService.getAlgoWeights())
  const [adaptiveRules, setAdaptiveRules] = useState<AdaptiveRules>(() => UserPreferencesService.getAdaptiveRules())
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([])
  const [isComputing, setIsComputing] = useState(false)

  // Initialize from localStorage on mount + sync from cloud
  useEffect(() => {
    const initializeApp = async () => {
      // Load local state
      const savedTheme = localStorage.getItem("theme") || "system"
      setThemeState(savedTheme)

      const savedViewMode = localStorage.getItem("viewMode") as "home" | "admin" | "lab" | null
      if (savedViewMode) {
        setViewModeState(savedViewMode)
      }

      const savedDrawName = localStorage.getItem("selectedDraw")
      if (savedDrawName) {
        const draw = ALL_DRAWS.find((d) => d.name === savedDrawName)
        if (draw) {
          setSelectedDrawState(draw)
        }
      } else {
        setSelectedDrawState(ALL_DRAWS[0])
      }

      // Sync from cloud (non-blocking)
      try {
        await Promise.all([
          UserPreferencesService.syncWatchlistFromCloud(),
          syncPredictionsFromCloud(),
        ])
      } catch (e) {
        // Silent - offline mode is fine
      }
    }

    initializeApp()
  }, [])

  // Persist theme changes
  useEffect(() => {
    localStorage.setItem("theme", theme)

    if (theme === "dark") {
      document.documentElement.classList.add("dark")
    } else if (theme === "light") {
      document.documentElement.classList.remove("dark")
    } else {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
      document.documentElement.classList.toggle("dark", prefersDark)
    }
  }, [theme])

  // Persist view mode changes
  useEffect(() => {
    localStorage.setItem("viewMode", viewMode)
  }, [viewMode])

  // Persist selected draw changes
  useEffect(() => {
    if (selectedDraw) {
      localStorage.setItem("selectedDraw", selectedDraw.name)
    }
  }, [selectedDraw])

  // Monitor online status
  useEffect(() => {
    const handleOnline = () => {
      console.log("[v0] AppStateContext: Connection restored")
      setIsOnline(true)
    }
    const handleOffline = () => {
      console.log("[v0] AppStateContext: Connection lost")
      setIsOnline(false)
    }

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)
    setIsOnline(navigator.onLine)

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  // Monitor sync queue
  useEffect(() => {
    const interval = setInterval(() => {
      const count = SyncManager.getQueueCount()
      setPendingSync(count)
    }, 2000)

    return () => clearInterval(interval)
  }, [])

  // Load sync logs
  useEffect(() => {
    const logs = SyncManager.getRecentLogs(50)
    setSyncLogs(logs)

    const interval = setInterval(() => {
      const updatedLogs = SyncManager.getRecentLogs(50)
      setSyncLogs(updatedLogs)
    }, 5000)

    return () => clearInterval(interval)
  }, [])

  // Functions to update state
  const setSelectedDraw = (draw: Draw | null) => {
    console.log("[v0] AppStateContext: Selected draw changed to", draw?.name)
    setSelectedDrawState(draw)
  }

  const setViewMode = (mode: "home" | "admin" | "lab") => {
    console.log("[v0] AppStateContext: View mode changed to", mode)
    setViewModeState(mode)
  }

  const setTheme = (newTheme: string) => {
    console.log("[v0] AppStateContext: Theme changed to", newTheme)
    setThemeState(newTheme)
  }

  const refreshDrawResults = async (drawName: string) => {
    console.log("[v0] AppStateContext: Refreshing results for", drawName)
    try {
      const results = await LotteryService.getDrawResults(drawName)
      setDrawResults((prev) => {
        const newMap = new Map(prev)
        newMap.set(drawName, results)
        return newMap
      })
      console.log("[v0] AppStateContext: Loaded", results.length, "results for", drawName)
    } catch (error) {
      console.error("[v0] AppStateContext: Failed to refresh results", error)
    }
  }

  const updateAlgoWeights = async (weights: AlgoWeights) => {
    console.log("[v0] AppStateContext: Updating algorithm weights")
    setAlgoWeights(weights)
    await UserPreferencesService.saveAlgoWeights(weights)
  }

  const updateAdaptiveRules = async (rules: AdaptiveRules) => {
    console.log("[v0] AppStateContext: Updating adaptive rules")
    setAdaptiveRules(rules)
    await UserPreferencesService.saveAdaptiveRules(rules)
  }

  const value: AppState = {
    selectedDraw,
    setSelectedDraw,
    viewMode,
    setViewMode,
    theme,
    setTheme,
    isOnline,
    pendingSync,
    drawResults,
    refreshDrawResults,
    algoWeights,
    updateAlgoWeights,
    adaptiveRules,
    updateAdaptiveRules,
    syncLogs,
    isComputing,
    setIsComputing,
  }

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState() {
  const context = useContext(AppStateContext)
  if (context === undefined) {
    throw new Error("useAppState must be used within AppStateProvider")
  }
  return context
}
