import { supabase, isSupabaseConfigured } from "./supabaseClient"
import type { SyncLog } from "../types"

const QUEUE_KEY = "lotopro_sync_queue_v7"
const LOGS_KEY = "lotopro_sync_logs"
const MAX_RETRY = 5

interface SyncTask {
  id: string
  table: string
  payload: any
  type: "UPSERT" | "DELETE"
  timestamp: number
  retryCount: number
  options?: any
}

let isProcessing = false

export const SyncManager = {
  getQueue: (): SyncTask[] => {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]")
    } catch (e) {
      console.error("[v0] Failed to read sync queue:", e)
      return []
    }
  },

  getLogs: (): SyncLog[] => {
    try {
      return JSON.parse(localStorage.getItem(LOGS_KEY) || "[]")
    } catch (e) {
      return []
    }
  },

  getRecentLogs: (count: number = 50): SyncLog[] => {
    try {
      const logs = JSON.parse(localStorage.getItem(LOGS_KEY) || "[]")
      return logs.slice(0, count)
    } catch (e) {
      return []
    }
  },

  getQueueCount: (): number => {
    try {
      const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]")
      return queue.length
    } catch (e) {
      return 0
    }
  },

  saveQueue: (q: SyncTask[]) => {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(q))
      window.dispatchEvent(new CustomEvent("SYNC_QUEUE_UPDATE", { detail: { count: q.length } }))
    } catch (e) {
      console.error("[v0] Failed to save sync queue:", e)
    }
  },

  addLog: (action: string, status: SyncLog["status"], details: string) => {
    try {
      const logs = SyncManager.getLogs()
      const newLog: SyncLog = { id: crypto.randomUUID(), timestamp: Date.now(), action, status, details }
      localStorage.setItem(LOGS_KEY, JSON.stringify([newLog, ...logs].slice(0, 50)))
      window.dispatchEvent(new CustomEvent("SYNC_LOGS_UPDATE", { detail: { logs: [newLog, ...logs] } }))
      console.log(`[v0] Sync log: [${status.toUpperCase()}] ${action} - ${details}`)
    } catch (e) {
      console.error("[v0] Failed to add sync log:", e)
    }
  },

  scheduleUpsert: async (table: string, payload: any, options?: any) => {
    // Always save to local storage first (offline-first approach)
    const task: SyncTask = {
      id: crypto.randomUUID(),
      table,
      payload,
      type: "UPSERT",
      timestamp: Date.now(),
      retryCount: 0,
      options,
    }

    // If Supabase not configured, just log and return (data is saved locally)
    if (!isSupabaseConfigured()) {
      console.log("[v0] Supabase not configured - data saved locally only")
      SyncManager.addLog(`Local Save`, "info", `Données sauvegardées localement (mode hors-ligne).`)
      return
    }

    // Try immediate sync if online
    if (navigator.onLine && !isProcessing) {
      try {
        const { error } = await supabase.from(table).upsert(payload, options)
        if (error) {
          // Check if it's an offline mode error
          if (error.code === "OFFLINE") {
            console.log("[v0] Running in offline mode")
            SyncManager.addLog(`Offline Mode`, "info", `Mode hors-ligne activé.`)
            return
          }
          throw error
        }
        SyncManager.addLog(`Cloud Sync`, "success", `Données synchronisées vers ${table}.`)
        return
      } catch (e: any) {
        // Only queue if it's a real network error, not config error
        if (e.message?.includes("not configured") || e.code === "OFFLINE") {
          console.log("[v0] Offline mode - data saved locally")
          return
        }
        console.warn("[v0] Sync failed, queueing for retry:", e.message)
      }
    }

    const q = SyncManager.getQueue()

    // Deduplication for single objects
    if (!Array.isArray(payload) && payload.draw_name && payload.date) {
      const existingIdx = q.findIndex(
        (t) =>
          t.table === table &&
          !Array.isArray(t.payload) &&
          t.payload.draw_name === payload.draw_name &&
          t.payload.date === payload.date,
      )
      if (existingIdx !== -1) {
        console.log("[v0] Removing duplicate task from queue")
        q.splice(existingIdx, 1)
      }
    }

    q.push(task)
    SyncManager.saveQueue(q)
    SyncManager.addLog(`Local Queue`, "info", `Tâche planifiée pour ${table}.`)
  },

  scheduleDelete: async (table: string, id: string) => {
    if (!isSupabaseConfigured()) {
      console.warn("[v0] Supabase not configured, skipping delete task")
      return
    }

    const task: SyncTask = {
      id: crypto.randomUUID(),
      table,
      payload: { id },
      type: "DELETE",
      timestamp: Date.now(),
      retryCount: 0,
    }

    if (navigator.onLine && !isProcessing) {
      try {
        const { error } = await supabase.from(table).delete().eq("id", id)
        if (error) throw error
        SyncManager.addLog(`Cloud Sync`, "success", `Entrée supprimée.`)
        return
      } catch (e) {
        console.warn("[v0] Immediate delete failed, queueing")
      }
    }

    const q = SyncManager.getQueue()
    q.push(task)
    SyncManager.saveQueue(q)
  },

  processQueue: async () => {
    if (isProcessing) {
      console.log("[v0] Sync already in progress, skipping")
      return
    }

    if (!navigator.onLine) {
      console.log("[v0] Device is offline, sync postponed")
      return
    }

    if (!isSupabaseConfigured()) {
      console.log("[v0] Supabase not configured, clearing queue to prevent infinite retries")
      SyncManager.saveQueue([])
      return
    }

    const queue = SyncManager.getQueue()
    if (queue.length === 0) {
      console.log("[v0] Sync queue is empty")
      return
    }

    isProcessing = true
    console.log(`[v0] Processing ${queue.length} queued sync tasks...`)
    SyncManager.addLog(`Sync Engine`, "info", `Vidage de la file (${queue.length} tâches)...`)

    const remaining: SyncTask[] = []
    let processedCount = 0
    let errorCount = 0

    for (const task of queue) {
      try {
        console.log(`[v0] Processing task ${task.type} for table ${task.table}`, {
          payloadType: Array.isArray(task.payload) ? "array" : "object",
          payloadLength: Array.isArray(task.payload) ? task.payload.length : 1,
          retryCount: task.retryCount,
        })

        let error
        if (task.type === "UPSERT") {
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Request timeout after 15s")), 15000),
          )

          const upsertPromise = supabase.from(task.table).upsert(task.payload, task.options)

          const result = (await Promise.race([upsertPromise, timeoutPromise])) as any
          error = result.error

          if (error) {
            console.error("[v0] Supabase upsert error:", {
              code: error.code,
              message: error.message,
              details: error.details,
              hint: error.hint,
            })
          }
        } else {
          const result = await supabase.from(task.table).delete().eq("id", task.payload.id)
          error = result.error
        }

        if (error) {
          throw error
        }

        processedCount++
        console.log(`[v0] Task processed successfully (${processedCount}/${queue.length})`)
      } catch (e: any) {
        errorCount++
        console.error("[v0] Sync task error:", {
          message: e.message,
          name: e.name,
          taskType: task.type,
          table: task.table,
          retryCount: task.retryCount,
        })

        if (task.retryCount < MAX_RETRY) {
          task.retryCount++
          remaining.push(task)
          console.log(`[v0] Task will retry (attempt ${task.retryCount}/${MAX_RETRY})`)
        } else {
          console.error(`[v0] Task permanently failed after ${MAX_RETRY} attempts:`, task)
          SyncManager.addLog(
            `Critical Failure`,
            "failed",
            `Perte de donnée sur ${task.table} après ${MAX_RETRY} essais.`,
          )
        }
      }
    }

    SyncManager.saveQueue(remaining)
    isProcessing = false

    console.log(
      `[v0] Sync complete - Processed: ${processedCount}, Errors: ${errorCount}, Remaining: ${remaining.length}`,
    )

    if (remaining.length === 0) {
      SyncManager.addLog(`Sync Complete`, "success", `Toutes les données sont synchronisées.`)
      window.dispatchEvent(new CustomEvent("GLOBAL_DATA_SYNCED"))
    } else {
      SyncManager.addLog(`Sync Partial`, "info", `${processedCount} réussies, ${remaining.length} en attente.`)
    }
  },

  init: () => {
    console.log("[v0] Initializing SyncManager")
    window.addEventListener("online", () => {
      console.log("[v0] Network online - triggering sync")
      SyncManager.processQueue()
    })
    // Check queue every 3 minutes
    setInterval(() => {
      if (navigator.onLine && !isProcessing) {
        SyncManager.processQueue()
      }
    }, 180000)
  },
}
