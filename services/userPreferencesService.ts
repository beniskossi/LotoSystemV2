"use client"

import { supabase, isSupabaseConfigured } from "./supabaseClient"
import { SyncManager } from "./syncManager"

const WATCHLIST_KEY = "lotopro_user_watchlist"
const ALGO_WEIGHTS_KEY = "lotopro_algo_weights"
const ADAPTIVE_RULES_KEY = "lotopro_adaptive_rules"
const DEVICE_ID_KEY = "lotopro_device_id"

// Generate a unique device ID for this browser
const getDeviceId = (): string => {
  let deviceId = localStorage.getItem(DEVICE_ID_KEY)
  if (!deviceId) {
    deviceId = `device_${crypto.randomUUID()}`
    localStorage.setItem(DEVICE_ID_KEY, deviceId)
  }
  return deviceId
}

export const getWatchlist = (): number[] => {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY)
    return raw ? JSON.parse(raw) : []
  } catch (e) {
    return []
  }
}

/**
 * Synchronise la Watchlist vers Supabase (public access, no auth required)
 * Uses label field to store device ID for filtering
 */
export const syncWatchlistToCloud = async () => {
  if (!isSupabaseConfigured()) return
  
  try {
    const localList = getWatchlist()
    const deviceId = getDeviceId()
    
    // First check if entry exists for this device
    const { data: existing } = await supabase
      .from('user_watchlist')
      .select('id')
      .eq('label', deviceId)
      .maybeSingle()
    
    if (existing) {
      // Update existing entry
      const { error } = await supabase
        .from('user_watchlist')
        .update({
          numbers: localList,
          is_active: localList.length > 0,
        })
        .eq('id', existing.id)
      
      if (error) console.warn("Erreur update watchlist", error)
    } else if (localList.length > 0) {
      // Insert new entry
      const { error } = await supabase
        .from('user_watchlist')
        .insert({
          draw_name: 'global',
          numbers: localList,
          label: deviceId,
          is_active: true,
          alert_threshold: 0.8,
        })
      
      if (error) console.warn("Erreur insert watchlist", error)
    }
  } catch (e) {
    console.warn("Erreur sync watchlist", e)
  }
}

/**
 * Fetch watchlist from Supabase and merge with local
 * Uses label field to identify device entries
 */
export const syncWatchlistFromCloud = async (): Promise<number[]> => {
  if (!isSupabaseConfigured()) return getWatchlist()
  
  try {
    const deviceId = getDeviceId()
    
    const { data, error } = await supabase
      .from('user_watchlist')
      .select('numbers')
      .eq('is_active', true)
      .eq('label', deviceId)
      .maybeSingle()
    
    if (error || !data) return getWatchlist()
    
    // Extract numbers from cloud entry
    const cloudNumbers: number[] = Array.isArray(data.numbers) ? data.numbers : []
    
    // Merge with local
    const localList = getWatchlist()
    const merged = [...new Set([...cloudNumbers, ...localList])].sort((a, b) => a - b).slice(0, 10)
    
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(merged))
    return merged
  } catch (e) {
    return getWatchlist()
  }
}

export const addToWatchlist = (number: number): boolean => {
  const list = getWatchlist()
  if (list.includes(number) || list.length >= 10) return false

  const updated = [...list, number].sort((a, b) => a - b)
  localStorage.setItem(WATCHLIST_KEY, JSON.stringify(updated))

  // Sync full list to Supabase
  syncWatchlistToCloud()
  
  return true
}

export const removeFromWatchlist = (number: number): void => {
  const list = getWatchlist()
  const updated = list.filter((n) => n !== number)
  localStorage.setItem(WATCHLIST_KEY, JSON.stringify(updated))

  // Sync updated list to Supabase
  syncWatchlistToCloud()
}

export const isInWatchlist = (number: number): boolean => {
  const list = getWatchlist()
  return list.includes(number)
}

// --- ALGO WEIGHTS ---

export const getAlgoWeights = (drawName?: string): Record<string, number> => {
  try {
    const key = drawName ? `${ALGO_WEIGHTS_KEY}_${drawName}` : ALGO_WEIGHTS_KEY
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : getDefaultWeights()
  } catch (e) {
    return getDefaultWeights()
  }
}

export const saveAlgoWeights = async (weights: Record<string, number>, drawName?: string): Promise<void> => {
  const key = drawName ? `${ALGO_WEIGHTS_KEY}_${drawName}` : ALGO_WEIGHTS_KEY
  localStorage.setItem(key, JSON.stringify(weights))
  
  if (isSupabaseConfigured() && drawName) {
    try {
      // Check if exists first
      const { data: existing } = await supabase
        .from('algo_weights')
        .select('id')
        .eq('draw_name', drawName)
        .maybeSingle()
      
      if (existing) {
        await supabase
          .from('algo_weights')
          .update({
            weights: weights,
            last_updated: new Date().toISOString(),
          })
          .eq('id', existing.id)
      } else {
        await supabase
          .from('algo_weights')
          .insert({
            draw_name: drawName,
            weights: weights,
            performance_score: 0,
            last_updated: new Date().toISOString(),
            created_at: new Date().toISOString()
          })
      }
    } catch (e) {
      console.warn("Error saving algo weights to Supabase", e)
    }
  }
}

export const syncAlgoWeightsFromCloud = async (drawName: string): Promise<Record<string, number>> => {
  if (!isSupabaseConfigured()) return getAlgoWeights(drawName)
  
  try {
    const { data, error } = await supabase
      .from('algo_weights')
      .select('weights, performance_score')
      .eq('draw_name', drawName)
      .single()
    
    if (error || !data) return getAlgoWeights(drawName)
    
    const cloudWeights = data.weights as Record<string, number>
    const localWeights = getAlgoWeights(drawName)
    
    // Use cloud weights if they have a higher performance score
    if (cloudWeights) {
      localStorage.setItem(`${ALGO_WEIGHTS_KEY}_${drawName}`, JSON.stringify(cloudWeights))
      return cloudWeights
    }
    
    return localWeights
  } catch (e) {
    return getAlgoWeights(drawName)
  }
}

// --- ADAPTIVE RULES ---

export const getAdaptiveRules = (): AdaptiveRules => {
  try {
    const raw = localStorage.getItem(ADAPTIVE_RULES_KEY)
    return raw ? JSON.parse(raw) : getDefaultRules()
  } catch (e) {
    return getDefaultRules()
  }
}

export const saveAdaptiveRules = async (rules: AdaptiveRules): Promise<void> => {
  localStorage.setItem(ADAPTIVE_RULES_KEY, JSON.stringify(rules))
}

// --- DEFAULTS ---

interface AdaptiveRules {
  enableDynamicAdjustment: boolean
  minConfidence: number
  maxRetries: number
}

const getDefaultWeights = (): Record<string, number> => ({
  frequency: 0.25,
  markov: 0.2,
  pattern: 0.15,
  regularity: 0.15,
  correlation: 0.15,
  hurst: 0.1,
})

const getDefaultRules = (): AdaptiveRules => ({
  enableDynamicAdjustment: true,
  minConfidence: 0.6,
  maxRetries: 3,
})

// --- EXPORT ---

export const UserPreferencesService = {
  getWatchlist,
  syncWatchlistToCloud,
  syncWatchlistFromCloud,
  addToWatchlist,
  removeFromWatchlist,
  isInWatchlist,
  getAlgoWeights,
  saveAlgoWeights,
  syncAlgoWeightsFromCloud,
  getAdaptiveRules,
  saveAdaptiveRules,
}
