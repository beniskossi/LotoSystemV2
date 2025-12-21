import { supabase, isSupabaseConfigured } from './supabaseClient';
import type { SyncLog } from '../types';

const QUEUE_KEY = 'lotopro_sync_queue_v7';
const LOGS_KEY = 'lotopro_sync_logs';
const MAX_RETRY = 5;

interface SyncTask {
    id: string;
    table: string;
    payload: any;
    type: 'UPSERT' | 'DELETE';
    timestamp: number;
    retryCount: number;
    options?: any;
}

let isProcessing = false;

export const SyncManager = {
    getQueue: (): SyncTask[] => {
        try {
            return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
        } catch (e) { return []; }
    },
    
    getLogs: (): SyncLog[] => {
        try {
            return JSON.parse(localStorage.getItem(LOGS_KEY) || '[]');
        } catch (e) { return []; }
    },
    
    saveQueue: (q: SyncTask[]) => {
        localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
        window.dispatchEvent(new CustomEvent('SYNC_QUEUE_UPDATE', { detail: { count: q.length } }));
    },

    addLog: (action: string, status: SyncLog['status'], details: string) => {
        const logs = SyncManager.getLogs();
        const newLog: SyncLog = { id: crypto.randomUUID(), timestamp: Date.now(), action, status, details };
        localStorage.setItem(LOGS_KEY, JSON.stringify([newLog, ...logs].slice(0, 50)));
        window.dispatchEvent(new CustomEvent('SYNC_LOGS_UPDATE', { detail: { logs: [newLog, ...logs] } }));
    },

    /**
     * Planifie une mise à jour ou un ajout (supporte les objets uniques ou les tableaux)
     */
    scheduleUpsert: async (table: string, payload: any, options?: any) => {
        if (!isSupabaseConfigured()) return;
        
        const task: SyncTask = { 
            id: crypto.randomUUID(), 
            table, 
            payload, 
            type: 'UPSERT', 
            timestamp: Date.now(), 
            retryCount: 0,
            options 
        };
        
        // Tentative directe si en ligne
        if (navigator.onLine && !isProcessing) {
            try {
                const { error } = await supabase.from(table).upsert(payload, options);
                if (error) throw error;
                SyncManager.addLog(`Cloud Sync`, 'success', `Données transmises vers ${table}.`);
                return;
            } catch (e) {
                console.warn("[Nexus Sync] Échec direct, mise en file d'attente.");
            }
        }
        
        const q = SyncManager.getQueue();
        
        // Dédoublonnage simple pour les objets uniques (basé sur draw_name et date)
        if (!Array.isArray(payload) && payload.draw_name && payload.date) {
            const existingIdx = q.findIndex(t => 
                t.table === table && 
                !Array.isArray(t.payload) &&
                t.payload.draw_name === payload.draw_name && 
                t.payload.date === payload.date
            );
            if (existingIdx !== -1) q.splice(existingIdx, 1);
        }

        q.push(task);
        SyncManager.saveQueue(q);
        SyncManager.addLog(`Local Queue`, 'info', `Tâche planifiée pour ${table}.`);
    },

    scheduleDelete: async (table: string, id: string) => {
        if (!isSupabaseConfigured()) return;
        const task: SyncTask = { id: crypto.randomUUID(), table, payload: { id }, type: 'DELETE', timestamp: Date.now(), retryCount: 0 };
        
        if (navigator.onLine && !isProcessing) {
            try {
                const { error } = await supabase.from(table).delete().eq('id', id);
                if (error) throw error;
                SyncManager.addLog(`Cloud Sync`, 'success', `Entrée supprimée.`);
                return;
            } catch (e) {}
        }
        
        const q = SyncManager.getQueue();
        q.push(task);
        SyncManager.saveQueue(q);
    },

    processQueue: async () => {
        if (isProcessing || !navigator.onLine || !isSupabaseConfigured()) return;
        
        const queue = SyncManager.getQueue();
        if (queue.length === 0) return;

        isProcessing = true;
        SyncManager.addLog(`Sync Engine`, 'info', `Vidage de la file (${queue.length} tâches)...`);
        
        const remaining: SyncTask[] = [];

        for (const task of queue) {
            try {
                let error;
                if (task.type === 'UPSERT') {
                    const result = await supabase.from(task.table).upsert(task.payload, task.options);
                    error = result.error;
                } else {
                    const result = await supabase.from(task.table).delete().eq('id', task.payload.id);
                    error = result.error;
                }

                if (error) throw error;
            } catch (e) {
                if (task.retryCount < MAX_RETRY) {
                    task.retryCount++;
                    remaining.push(task);
                } else {
                    SyncManager.addLog(`Critical Failure`, 'failed', `Perte de donnée sur ${task.table} après ${MAX_RETRY} essais.`);
                }
            }
        }
        
        SyncManager.saveQueue(remaining);
        isProcessing = false;
        
        if (remaining.length === 0) {
            SyncManager.addLog(`Sync Complete`, 'success', `Toutes les données sont synchronisées.`);
            window.dispatchEvent(new CustomEvent('GLOBAL_DATA_SYNCED'));
        }
    },

    init: () => {
        window.addEventListener('online', () => SyncManager.processQueue());
        // Vérification toutes les 3 minutes
        setInterval(() => SyncManager.processQueue(), 180000);
    }
};
