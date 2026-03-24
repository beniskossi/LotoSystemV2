import type { Prediction, LearningSession, PredictionHistoryItem, OrchestrationPattern, PredictionFeedback, PatternType } from '../types';
import { SyncManager } from './syncManager';
import { isSupabaseConfigured, getSupabaseBrowserClient } from '@/lib/supabase';

const STORAGE_KEY = 'lottery_prediction_history';
const ORCHESTRATION_PREFIX = 'orch_patterns_';
const LEARNING_SESSION_KEY = 'learning_session_latest';
const WATCHLIST_KEY = 'user_watchlist';
const SYNC_TIMESTAMP_KEY = 'prediction_last_sync';

// --- SUPABASE BI-DIRECTIONAL SYNC ---

let hasSyncedFromCloud = false;

export const syncPredictionsFromCloud = async (drawName?: string): Promise<number> => {
  if (!isSupabaseConfigured() || hasSyncedFromCloud) return 0;
  
  try {
    const supabase = getSupabaseBrowserClient();
    const lastSync = localStorage.getItem(SYNC_TIMESTAMP_KEY) || '2000-01-01T00:00:00Z';
    
    let query = supabase
      .from('predictions')
      .select('*')
      .gt('created_at', lastSync)
      .order('created_at', { ascending: false })
      .limit(200);
    
    if (drawName) {
      query = query.eq('draw_name', drawName);
    }
    
    const { data, error } = await query;
    if (error?.code === 'OFFLINE' || error) return 0;
    
    if (data && data.length > 0) {
      const raw = localStorage.getItem(STORAGE_KEY);
      const localHistory: PredictionHistoryItem[] = raw ? JSON.parse(raw) : [];
      const localIds = new Set(localHistory.map(h => h.id));
      
      let newCount = 0;
      for (const row of data) {
        if (!localIds.has(row.id)) {
          localHistory.push({
            id: row.id,
            timestamp: new Date(row.created_at).getTime(),
            drawName: row.draw_name,
            prediction: {
              suggestedNumbers: row.suggested_numbers || [],
              confidence: row.confidence || 0,
              analysis: row.analysis || '',
              breakdown: row.breakdown || {},
              volatilityAdjustment: row.volatility_adjustment || null,
            },
            feedback: row.feedback || undefined,
          });
          newCount++;
        }
      }
      
      if (newCount > 0) {
        localHistory.sort((a, b) => b.timestamp - a.timestamp);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(localHistory.slice(0, 200)));
      }
      
      localStorage.setItem(SYNC_TIMESTAMP_KEY, new Date().toISOString());
      hasSyncedFromCloud = true;
      return newCount;
    }
    
    hasSyncedFromCloud = true;
    return 0;
  } catch (e) {
    return 0;
  }
};

// --- PREDICTION HISTORY (Standard) ---

export const getPredictionHistory = (drawName: string): PredictionHistoryItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const allHistory: PredictionHistoryItem[] = JSON.parse(raw);
    return allHistory
      .filter(item => item.drawName === drawName)
      .sort((a, b) => b.timestamp - a.timestamp);
  } catch (e) {
    return [];
  }
};

export const getAllPredictionHistory = (): PredictionHistoryItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
};

export const savePredictionToHistory = async (drawName: string, prediction: Prediction): Promise<PredictionHistoryItem> => {
  const newItem: PredictionHistoryItem = {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    drawName,
    prediction
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const allHistory: PredictionHistoryItem[] = raw ? JSON.parse(raw) : [];
    
    const today = new Date().toLocaleDateString();
    const exists = allHistory.find(h => h.drawName === drawName && new Date(h.timestamp).toLocaleDateString() === today);
    
    if (!exists) {
      const updatedHistory = [newItem, ...allHistory].slice(0, 200);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHistory));
      
      SyncManager.scheduleUpsert('predictions', {
        id: newItem.id,
        draw_name: drawName,
        suggested_numbers: prediction.suggestedNumbers,
        confidence: prediction.confidence,
        analysis: prediction.analysis,
        breakdown: prediction.breakdown,
        timestamp: new Date().toISOString(),
        created_at: new Date().toISOString()
      });
    }
  } catch (e) { /* silent */ }

  return newItem;
};

export const updatePredictionFeedback = (id: string, feedback: PredictionFeedback): void => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const allHistory: PredictionHistoryItem[] = JSON.parse(raw);
    const index = allHistory.findIndex(item => item.id === id);
    if (index !== -1) {
      allHistory[index].feedback = feedback;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(allHistory));
      
      // Sync feedback to Supabase - use columns that exist in schema
      SyncManager.scheduleUpsert('prediction_feedback', {
        prediction_id: id,
        draw_name: allHistory[index].drawName,
        actual_hits: feedback.matchedNumbers?.length || 0,
        user_rating: feedback.userRating || null,
        user_comment: feedback.keyLearning || '',
        processing_status: 'completed',
        created_at: new Date().toISOString()
      });
    }
  } catch (e) { /* silent */ }
};

export const getLearnedPatterns = (drawName: string): string[] => {
  const history = getPredictionHistory(drawName);
  return history.filter(h => h.feedback).map(h => h.feedback!.keyLearning).slice(0, 5);
};

export const clearPredictionHistory = (drawName: string) => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const allHistory: PredictionHistoryItem[] = JSON.parse(raw);
    const filtered = allHistory.filter(item => item.drawName !== drawName);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  } catch (e) { /* silent */ }
};

// --- LEARNING SESSIONS ---

export const saveLearningSession = (drawName: string, session: LearningSession) => {
  try {
    localStorage.setItem(`${LEARNING_SESSION_KEY}_${drawName}`, JSON.stringify(session));
  } catch (e) { /* silent */ }
};

export const getLearningSession = (drawName: string): LearningSession | null => {
  try {
    const raw = localStorage.getItem(`${LEARNING_SESSION_KEY}_${drawName}`);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
};

// --- USER WATCHLIST (Persisted) ---

export interface WatchlistEntry {
  id: string;
  drawName: string;
  numbers: number[];
  label: string;
  createdAt: number;
  active: boolean;
}

export const getWatchlist = (drawName: string): WatchlistEntry[] => {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return [];
    const all: WatchlistEntry[] = JSON.parse(raw);
    return all.filter(w => w.drawName === drawName && w.active);
  } catch (e) { return []; }
};

export const addToWatchlist = async (drawName: string, numbers: number[], label: string): Promise<WatchlistEntry> => {
  const entry: WatchlistEntry = {
    id: crypto.randomUUID(),
    drawName,
    numbers,
    label,
    createdAt: Date.now(),
    active: true,
  };
  
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    const all: WatchlistEntry[] = raw ? JSON.parse(raw) : [];
    all.unshift(entry);
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(all.slice(0, 100)));
    
    SyncManager.scheduleUpsert('user_watchlist', {
      id: entry.id,
      draw_name: drawName,
      numbers,
      label,
      is_active: true,
      alert_threshold: 0.8,
      created_at: new Date().toISOString()
    });
  } catch (e) { /* silent */ }
  
  return entry;
};

export const removeFromWatchlist = (id: string): void => {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return;
    const all: WatchlistEntry[] = JSON.parse(raw);
    const idx = all.findIndex(w => w.id === id);
    if (idx !== -1) {
      all[idx].active = false;
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(all));
    }
  } catch (e) { /* silent */ }
};

// --- WEEKLY ORCHESTRATION MANAGEMENT ---

const getWeekNumber = (d: Date) => {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
};

export const getOrchestrationPatterns = (drawName: string): OrchestrationPattern[] => {
  try {
    const currentWeek = getWeekNumber(new Date());
    const key = `${ORCHESTRATION_PREFIX}${drawName}`;
    const raw = localStorage.getItem(key);
    
    if (!raw) return [];
    
    const patterns: OrchestrationPattern[] = JSON.parse(raw);
    
    if (patterns.length > 0 && patterns[0].weekNumber !== currentWeek) {
      localStorage.removeItem(key);
      return [];
    }
    return patterns;
  } catch (e) {
    return [];
  }
};

export const saveOrchestrationPattern = async (type: PatternType, drawName: string) => {
  try {
    const currentWeek = getWeekNumber(new Date());
    const patterns = getOrchestrationPatterns(drawName);
    const key = `${ORCHESTRATION_PREFIX}${drawName}`;
    
    const existingIndex = patterns.findIndex(p => p.type === type);
    let currentCount = 1;

    if (existingIndex !== -1) {
      patterns[existingIndex].count++;
      patterns[existingIndex].lastDetected = new Date().toISOString();
      patterns[existingIndex].weekNumber = currentWeek;
      currentCount = patterns[existingIndex].count;
    } else {
      patterns.push({ type, count: 1, lastDetected: new Date().toISOString(), weekNumber: currentWeek });
    }
    
    patterns.sort((a, b) => b.count - a.count);
    localStorage.setItem(key, JSON.stringify(patterns));

    SyncManager.scheduleUpsert('orchestration_patterns', {
      draw_name: drawName,
      pattern_type: type,
      week_number: currentWeek,
      count: currentCount,
      last_detected_at: new Date().toISOString()
    }, { onConflict: 'draw_name, pattern_type, week_number' });

  } catch (e) { /* silent */ }
};

export const getPatternIntensity = (drawName: string): { subject: string, A: number, fullMark: number }[] => {
  const patterns = getOrchestrationPatterns(drawName);
  const types: PatternType[] = ['Miroir', 'Voisin', 'Transfert Machine', 'Repetition', 'Leurre Machine', 'Suite', 'Finale', 'Dizaine'];
  const displayNames: Record<string, string> = {
    'Miroir': 'Miroir',
    'Voisin': 'Voisin',
    'Transfert Machine': 'Transfert',
    'Repetition': 'Repetition',
    'Leurre Machine': 'Leurre',
    'Suite': 'Suite',
    'Finale': 'Finale',
    'Dizaine': 'Dizaine'
  };

  const maxCount = Math.max(...patterns.map(p => p.count), 1);

  return types.map(type => {
    const p = patterns.find(pat => pat.type === type);
    const rawCount = p ? p.count : 0;
    const normalized = rawCount > 0 ? (rawCount / maxCount) * 100 : 0;
    
    return {
      subject: displayNames[type] || type,
      A: Math.round(normalized),
      fullMark: 100
    };
  });
};

// --- PREDICTION ACCURACY STATS ---

export const getPredictionAccuracyStats = (drawName: string): { total: number, withFeedback: number, avgMatch: number, bestMatch: number } => {
  const history = getPredictionHistory(drawName);
  const withFeedback = history.filter(h => h.feedback);
  
  if (withFeedback.length === 0) return { total: history.length, withFeedback: 0, avgMatch: 0, bestMatch: 0 };
  
  const matchCounts = withFeedback.map(h => h.feedback!.matchedNumbers?.length || 0);
  const avgMatch = matchCounts.reduce((a, b) => a + b, 0) / matchCounts.length;
  const bestMatch = Math.max(...matchCounts);
  
  return { total: history.length, withFeedback: withFeedback.length, avgMatch: Math.round(avgMatch * 10) / 10, bestMatch };
};
