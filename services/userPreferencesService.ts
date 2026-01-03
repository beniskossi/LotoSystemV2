import { supabase, isSupabaseConfigured } from "./supabaseClient"

const WATCHLIST_KEY = "lotopro_user_watchlist"
const ALGO_WEIGHTS_KEY = "lotopro_algo_weights"
const ADAPTIVE_RULES_KEY = "lotopro_adaptive_rules"

export const getWatchlist = (): number[] => {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY)
    return raw ? JSON.parse(raw) : []
  } catch (e) {
    return []
  }
}

/**
 * Synchronise la Watchlist entre le stockage local et le Cloud Supabase.
 */
export const syncWatchlist = async () => {
  if (!isSupabaseConfigured()) return
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (session) {
      const { data, error }: { data: any; error: any } = await supabase
        .from("user_preferences")
        .select("watchlist")
        .eq("user_id", session.user.id)
        .single()

      if (!error && data && data.watchlist) {
        const cloudList = data.watchlist as number[]
        const localList = getWatchlist()

        // Union des deux listes pour ne rien perdre
        const merged = [...new Set([...cloudList, ...localList])].sort((a, b) => a - b).slice(0, 10)
        localStorage.setItem(WATCHLIST_KEY, JSON.stringify(merged))

        if (merged.length !== cloudList.length) {
          await supabase.from("user_preferences").upsert({
            user_id: session.user.id,
            watchlist: merged,
            updated_at: new Date().toISOString(),
          })
        }
      } else if (error && error.code === "PGRST116") {
        // Pas encore de profil distant, on pousse le local
        const local = getWatchlist()
        if (local.length > 0) {
          await supabase.from("user_preferences").upsert({ user_id: session.user.id, watchlist: local })
        }
      }
    }
  } catch (e) {
    console.warn("Erreur de synchronisation Cloud Watchlist", e)
  }
}

export const addToWatchlist = (number: number): boolean => {
  const list = getWatchlist()
  if (list.includes(number) || list.length >= 10) return false

  const updated = [...list, number].sort((a, b) => a - b)
  localStorage.setItem(WATCHLIST_KEY, JSON.stringify(updated))

  if (isSupabaseConfigured()) {
    supabase.auth.getSession().then(({ data }: { data: any }) => {
      if (data.session) {
        supabase.from("user_preferences").upsert({
          user_id: data.session.user.id,
          watchlist: updated,
          updated_at: new Date().toISOString(),
        })
      }
    })
  }
  return true
}

export const removeFromWatchlist = (number: number): void => {
  const list = getWatchlist()
  const updated = list.filter((n) => n !== number)
  localStorage.setItem(WATCHLIST_KEY, JSON.stringify(updated))

  if (isSupabaseConfigured()) {
    supabase.auth.getSession().then(({ data }: { data: any }) => {
      if (data.session) {
        supabase.from("user_preferences").upsert({
          user_id: data.session.user.id,
          watchlist: updated,
          updated_at: new Date().toISOString(),
        })
      }
    })
  }
}

export const isInWatchlist = (number: number): boolean => {
  const list = getWatchlist()
  return list.includes(number)
}

export const getAlgoWeights = (): any => {
  try {
    const raw = localStorage.getItem(ALGO_WEIGHTS_KEY)
    return raw ? JSON.parse(raw) : getDefaultWeights()
  } catch (e) {
    return getDefaultWeights()
  }
}

export const saveAlgoWeights = async (weights: any): Promise<void> => {
  localStorage.setItem(ALGO_WEIGHTS_KEY, JSON.stringify(weights))
  if (isSupabaseConfigured()) {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (session) {
        await supabase.from("algo_weights").upsert({
          user_id: session.user.id,
          weights: weights,
          updated_at: new Date().toISOString(),
        })
      }
    } catch (e) {
      console.warn("Error saving algo weights to Supabase", e)
    }
  }
}

export const getAdaptiveRules = (): any => {
  try {
    const raw = localStorage.getItem(ADAPTIVE_RULES_KEY)
    return raw ? JSON.parse(raw) : getDefaultRules()
  } catch (e) {
    return getDefaultRules()
  }
}

export const saveAdaptiveRules = async (rules: any): Promise<void> => {
  localStorage.setItem(ADAPTIVE_RULES_KEY, JSON.stringify(rules))
  if (isSupabaseConfigured()) {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (session) {
        await supabase.from("adaptive_rules").upsert({
          user_id: session.user.id,
          rules: rules,
          updated_at: new Date().toISOString(),
        })
      }
    } catch (e) {
      console.warn("Error saving adaptive rules to Supabase", e)
    }
  }
}

const getDefaultWeights = () => ({
  frequency: 0.25,
  markov: 0.2,
  pattern: 0.15,
  regularity: 0.15,
  correlation: 0.15,
  hurst: 0.1,
})

const getDefaultRules = () => ({
  enableDynamicAdjustment: true,
  minConfidence: 0.6,
  maxRetries: 3,
})

export const UserPreferencesService = {
  getWatchlist,
  syncWatchlist,
  addToWatchlist,
  removeFromWatchlist,
  isInWatchlist,
  getAlgoWeights,
  saveAlgoWeights,
  getAdaptiveRules,
  saveAdaptiveRules,
}
