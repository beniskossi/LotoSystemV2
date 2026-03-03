"use client"

import { getAllPredictionHistory, type WatchlistEntry } from './predictionHistoryService';
import { SyncManager } from './syncManager';

const STORAGE_KEYS = [
  'lottery_prediction_history',
  'user_watchlist',
  'lottery_results_loto_bonheur',
  'lottery_results_loto_star',
  'lottery_results_fortune',
  'lottery_results_loto3',
  'lottery_results_lucky3_midi',
  'lottery_results_lucky3_soir',
  'lottery_results_loto4',
  'lottery_draw_selection',
  'algo_weights',
  'adaptive_rules',
  'user_preferences',
  'orch_patterns_',
  'learning_session_latest_',
];

export interface ExportData {
  version: string;
  exportedAt: string;
  appVersion: string;
  data: Record<string, any>;
  stats: {
    totalPredictions: number;
    totalResults: number;
    totalWatchlist: number;
    drawsCovered: string[];
  };
}

// Export all user data to a JSON file
export const exportAllData = (): ExportData => {
  const data: Record<string, any> = {};
  let totalResults = 0;
  const drawsCovered = new Set<string>();

  // Collect all localStorage keys that match our patterns
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;

    const isOurKey = STORAGE_KEYS.some(sk => key.startsWith(sk));
    if (isOurKey) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          data[key] = JSON.parse(raw);

          // Count results
          if (key.startsWith('lottery_results_')) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              totalResults += parsed.length;
              const drawName = key.replace('lottery_results_', '');
              drawsCovered.add(drawName);
            }
          }
        }
      } catch {
        data[key] = localStorage.getItem(key);
      }
    }
  }

  const predictions = getAllPredictionHistory();

  const exportData: ExportData = {
    version: '2.0',
    exportedAt: new Date().toISOString(),
    appVersion: '3.2.2',
    data,
    stats: {
      totalPredictions: predictions.length,
      totalResults,
      totalWatchlist: (() => {
        try {
          const raw = localStorage.getItem('user_watchlist');
          return raw ? (JSON.parse(raw) as WatchlistEntry[]).filter(w => w.active).length : 0;
        } catch { return 0; }
      })(),
      drawsCovered: Array.from(drawsCovered),
    },
  };

  return exportData;
};

// Download export as JSON file
export const downloadExport = () => {
  const exportData = exportAllData();
  const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lotopro-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return exportData.stats;
};

// Download export as CSV (results only)
export const downloadResultsCSV = (drawName: string) => {
  const key = `lottery_results_${drawName}`;
  const raw = localStorage.getItem(key);
  if (!raw) return 0;

  try {
    const results = JSON.parse(raw);
    if (!Array.isArray(results) || results.length === 0) return 0;

    // Build CSV
    const headers = ['date', 'draw_name', 'numbers', 'machine_numbers', 'bonus'];
    const rows = results.map((r: any) => [
      r.date || '',
      r.drawName || drawName,
      (r.numbers || []).join(';'),
      (r.machineNumbers || []).join(';'),
      r.bonus || '',
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lotopro-${drawName}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return results.length;
  } catch {
    return 0;
  }
};

// Import data from JSON file
export const importData = async (file: File): Promise<{ success: boolean; imported: number; errors: string[] }> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const content = e.target?.result as string;
        const parsed = JSON.parse(content);
        
        // Validate format
        if (!parsed.version || !parsed.data) {
          resolve({ success: false, imported: 0, errors: ['Format de fichier invalide. Utilisez un fichier exporté par LotoPro.'] });
          return;
        }

        const errors: string[] = [];
        let imported = 0;

        for (const [key, value] of Object.entries(parsed.data)) {
          try {
            // Merge strategy: for arrays, merge without duplicates
            const existing = localStorage.getItem(key);
            
            if (existing && Array.isArray(value)) {
              try {
                const existingArr = JSON.parse(existing);
                if (Array.isArray(existingArr)) {
                  // Merge by id or by date+drawName
                  const existingIds = new Set(existingArr.map((item: any) => item.id || `${item.date}-${item.drawName}`));
                  const newItems = (value as any[]).filter(
                    (item: any) => !existingIds.has(item.id || `${item.date}-${item.drawName}`)
                  );
                  const merged = [...existingArr, ...newItems];
                  localStorage.setItem(key, JSON.stringify(merged));
                  imported += newItems.length;
                  continue;
                }
              } catch {
                // Not an array, overwrite
              }
            }

            // Simple overwrite for non-array data
            localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
            imported++;
          } catch (err: any) {
            errors.push(`Erreur pour ${key}: ${err.message}`);
          }
        }

        // Trigger Supabase sync for imported results
        if (parsed.data['lottery_prediction_history']) {
          try {
            const predictions = JSON.parse(
              typeof parsed.data['lottery_prediction_history'] === 'string'
                ? parsed.data['lottery_prediction_history']
                : JSON.stringify(parsed.data['lottery_prediction_history'])
            );
            for (const pred of predictions.slice(0, 20)) {
              SyncManager.scheduleUpsert('predictions', {
                id: pred.id,
                draw_name: pred.drawName,
                suggested_numbers: pred.prediction?.suggestedNumbers || [],
                confidence: pred.prediction?.confidence || 0,
                analysis: pred.prediction?.analysis || '',
                breakdown: pred.prediction?.breakdown || {},
                created_at: new Date(pred.timestamp).toISOString(),
              });
            }
          } catch { /* silent */ }
        }

        resolve({ success: true, imported, errors });
      } catch (err: any) {
        resolve({ success: false, imported: 0, errors: [`Erreur de parsing: ${err.message}`] });
      }
    };
    reader.readAsText(file);
  });
};

// Get storage usage statistics
export const getStorageStats = (): { totalKeys: number; totalSize: string; breakdown: Record<string, string> } => {
  let totalBytes = 0;
  const breakdown: Record<string, string> = {};

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    const value = localStorage.getItem(key) || '';
    const bytes = new Blob([value]).size;
    totalBytes += bytes;
    
    const isOurKey = STORAGE_KEYS.some(sk => key.startsWith(sk));
    if (isOurKey) {
      breakdown[key] = formatBytes(bytes);
    }
  }

  return {
    totalKeys: localStorage.length,
    totalSize: formatBytes(totalBytes),
    breakdown,
  };
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}
