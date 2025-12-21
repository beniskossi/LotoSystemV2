import type { Prediction, LearningSession, PredictionHistoryItem, OrchestrationPattern, PredictionFeedback, PatternType } from '../types';
import { SyncManager } from './syncManager';

const STORAGE_KEY = 'lottery_prediction_history';
const ORCHESTRATION_PREFIX = 'orch_patterns_';
const LEARNING_SESSION_KEY = 'learning_session_latest';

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
    console.error(e);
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
        const updatedHistory = [newItem, ...allHistory].slice(0, 50);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHistory));
        
        SyncManager.scheduleUpsert('predictions', {
            draw_name: drawName,
            suggested_numbers: prediction.suggestedNumbers,
            confidence: prediction.confidence,
            analysis: prediction.analysis,
            is_oracle: false,
            breakdown: prediction.breakdown,
            volatility_adjustment: prediction.volatilityAdjustment || null,
            created_at: new Date().toISOString()
        });
    }
  } catch (e) { console.error(e); }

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
    }
  } catch (e) { console.error(e); }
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
    } catch (e) {}
};

export const saveLearningSession = (drawName: string, session: LearningSession) => {
    try {
        localStorage.setItem(`${LEARNING_SESSION_KEY}_${drawName}`, JSON.stringify(session));
    } catch (e) {}
};

export const getLearningSession = (drawName: string): LearningSession | null => {
    try {
        const raw = localStorage.getItem(`${LEARNING_SESSION_KEY}_${drawName}`);
        return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
};

// --- WEEKLY ORCHESTRATION MANAGEMENT (Scoped by Draw) ---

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

    } catch (e) {
        console.error(e);
    }
};

export const getPatternIntensity = (drawName: string): { subject: string, A: number, fullMark: number }[] => {
    const patterns = getOrchestrationPatterns(drawName);
    const types: PatternType[] = ['Miroir', 'Voisin', 'Transfert Machine', 'Répétition', 'Leurre Machine', 'Suite', 'Finale', 'Dizaine'];
    const displayNames: Record<string, string> = {
        'Miroir': 'Miroir',
        'Voisin': 'Voisin',
        'Transfert Machine': 'Transfert',
        'Répétition': 'Répétition',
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
