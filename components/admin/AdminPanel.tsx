import React, { useState, useEffect, useMemo } from 'react';
import { useToast } from '../ui/Toast';
import { ExpertTuningPanel } from './ExpertTuningPanel';
import { DataIntegrityMonitor } from './DataIntegrityMonitor';
import { DrawManagement } from './DrawManagement';
import { Database, Server, Copy, Lock, LogOut, ShieldAlert, Settings2, Activity, RefreshCw, Cpu, Wifi, Target, ChevronDown, BrainCircuit, Download, Upload, HardDrive, FileDown, FileUp, Trash2 } from 'lucide-react';
import { downloadExport, downloadResultsCSV, importData, getStorageStats } from '../../services/dataExportService';
import { checkAndSyncTodaysResults, fetchResults } from '../../services/lotteryService';
import { authService } from '../../services/authService';
import { SyncManager } from '../../services/syncManager';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { calculateShannonEntropy } from '../../services/mathService';
import { ALL_DRAWS } from '../../constants';
import type { SyncLog } from '../../types';

export const AdminPanel: React.FC = () => {
    const { showToast } = useToast();
    const [activeTab, setActiveTab] = useState<'tuning' | 'integrity' | 'database' | 'management' | 'system' | 'data'>('tuning');
    const [importStatus, setImportStatus] = useState<string | null>(null);
    const [storageStats, setStorageStats] = useState<ReturnType<typeof getStorageStats> | null>(null);
    const [selectedDraw, setSelectedDraw] = useState<string>(ALL_DRAWS[0].name);
    const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
    const [drawHealth, setDrawHealth] = useState<Record<string, { health: number, entropy: number }>>({});
    
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [authLoading, setAuthLoading] = useState(true);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    useEffect(() => { 
        checkAuth();
        setSyncLogs(SyncManager.getLogs());
        loadGlobalHealth();
        const handleLogUpdate = (e: any) => setSyncLogs(e.detail.logs);
        window.addEventListener('SYNC_LOGS_UPDATE', handleLogUpdate);
        return () => window.removeEventListener('SYNC_LOGS_UPDATE', handleLogUpdate);
    }, []);

    const loadGlobalHealth = async () => {
        const healthMap: Record<string, any> = {};
        for(const draw of ALL_DRAWS.slice(0, 8)) {
            const { data } = await fetchResults(draw.name);
            if (data.length > 0) {
                const ent = calculateShannonEntropy(data);
                healthMap[draw.name] = { health: Math.min(100, data.length / 3), entropy: Math.round(ent.normalized * 100) };
            }
        }
        setDrawHealth(healthMap);
    };

    const advisorRemark = useMemo(() => {
        const stats = drawHealth[selectedDraw];
        if (!stats) return "Diagnostic en attente...";
        if (stats.entropy > 92) return "🔬 Signal instable : Entropie critique sur ce flux.";
        return "✅ Système nominal : L'Oracle est calibré.";
    }, [selectedDraw, drawHealth]);

    const checkAuth = async () => {
        if (!isSupabaseConfigured()) { setIsAuthenticated(true); setAuthLoading(false); return; }
        const session = await authService.getSession();
        setIsAuthenticated(!!session);
        setAuthLoading(false);
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setAuthLoading(true);
        const { error } = await authService.login(email, password);
        if (error) showToast("Échec : " + error.message, "error");
        else setIsAuthenticated(true);
        setAuthLoading(false);
    };

    const handleLogout = async () => {
        await authService.logout();
        setIsAuthenticated(false);
    };

    const copySqlToClipboard = () => {
        const sql = `-- SCHEMA NEXUS v5.6 (PRODUCTION FINAL)
-- Déploiement : Supabase Dashboard > SQL Editor > New Query > Paste > Run

-- 1. Tables de base
CREATE TABLE IF NOT EXISTS public.draw_results (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    draw_name TEXT NOT NULL,
    date DATE NOT NULL,
    gagnants INTEGER[] NOT NULL CHECK (array_length(gagnants, 1) = 5),
    machine INTEGER[] DEFAULT '{}' CHECK (array_length(machine, 1) = 0 OR array_length(machine, 1) = 5),
    version INTEGER DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE(draw_name, date)
);

CREATE TABLE IF NOT EXISTS public.predictions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    draw_name TEXT NOT NULL,
    suggested_numbers INTEGER[] NOT NULL,
    confidence INTEGER,
    analysis TEXT,
    is_oracle BOOLEAN DEFAULT false,
    breakdown JSONB,
    volatility_adjustment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.algo_weights (
    draw_name TEXT PRIMARY KEY,
    weights JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prediction_feedback (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    prediction_id UUID,
    draw_name TEXT NOT NULL,
    rating TEXT CHECK (rating IN ('Visionnaire', 'Standard', 'Incohérente')),
    actual_hits INTEGER CHECK (actual_hits >= 0 AND actual_hits <= 5),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_preferences (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id),
    watchlist INTEGER[] DEFAULT '{}',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- 2. Sécurité RLS (Row Level Security)
ALTER TABLE public.draw_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.algo_weights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prediction_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

-- Politiques de lecture publique
DROP POLICY IF EXISTS "Public Read Results" ON public.draw_results;
CREATE POLICY "Public Read Results" ON public.draw_results FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public Read Predictions" ON public.predictions;
CREATE POLICY "Public Read Predictions" ON public.predictions FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public Read Weights" ON public.algo_weights;
CREATE POLICY "Public Read Weights" ON public.algo_weights FOR SELECT USING (true);

-- Politiques Utilisateur (Privé)
DROP POLICY IF EXISTS "User Preference Isolation" ON public.user_preferences;
CREATE POLICY "User Preference Isolation" ON public.user_preferences FOR ALL USING (auth.uid() = user_id);

-- 3. Activation de Realtime (Utilisation d'un bloc DO pour éviter les erreurs si déjà présent)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'draw_results') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE draw_results;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'predictions') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE predictions;
    END IF;
END $$;
`;
        navigator.clipboard.writeText(sql);
        showToast("Script SQL v5.6 copié !", "success");
    };

    if (authLoading) return <div className="flex justify-center p-20"><RefreshCw className="animate-spin h-10 w-10 text-indigo-600" /></div>;

    if (!isAuthenticated) {
        return (
            <div className="flex justify-center items-center min-h-[60vh] animate-fade-in p-4">
                <div className="bg-white dark:bg-gray-800 p-8 md:p-12 rounded-[3rem] shadow-2xl w-full max-w-md border border-gray-100 dark:border-gray-700">
                    <div className="flex flex-col items-center mb-8">
                        <div className="w-20 h-20 bg-indigo-600 text-white rounded-3xl flex items-center justify-center shadow-2xl mb-4 transform rotate-3"><Lock size={32} /></div>
                        <h2 className="text-2xl font-black text-slate-800 dark:text-white">Nexus Admin</h2>
                        <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Accès Restreint</p>
                    </div>
                    <form onSubmit={handleLogin} className="space-y-4">
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full p-4 rounded-2xl border bg-gray-50 dark:bg-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all" placeholder="Email Administrateur" required />
                        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full p-4 rounded-2xl border bg-gray-50 dark:bg-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all" placeholder="Mot de Passe" required />
                        <button type="submit" className="w-full py-4 bg-indigo-600 text-white font-black rounded-2xl shadow-xl active:scale-95 hover:bg-indigo-700 transition uppercase tracking-widest text-xs">S'identifier</button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-fade-in pb-20">
            <header className="sticky top-[72px] z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl p-4 md:p-6 rounded-b-[2.5rem] shadow-2xl border-x border-b border-indigo-100 dark:border-indigo-900/30 flex flex-col gap-6">
                <div className="flex flex-col xl:flex-row justify-between items-center gap-6">
                    <div className="flex items-center gap-4 w-full xl:w-auto">
                        <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg"><Server size={22}/></div>
                        <div className="flex-1">
                            <h2 className="text-lg font-black text-slate-800 dark:text-white leading-none">Nexus Master Node</h2>
                            <div className="flex items-center gap-2 mt-1"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div><span className="text-[9px] text-gray-400 font-black uppercase tracking-widest">Opérationnel</span></div>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 bg-slate-100 dark:bg-slate-800/80 px-6 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 w-full xl:w-auto group">
                        <div className="p-2 bg-indigo-500 text-white rounded-xl shadow-md"><Target size={18} /></div>
                        <div className="flex flex-col flex-1 min-w-[140px]">
                            <span className="text-[8px] font-black text-indigo-500 uppercase tracking-widest">Cible</span>
                            <div className="relative">
                                <select value={selectedDraw} onChange={(e) => setSelectedDraw(e.target.value)} className="appearance-none bg-transparent border-none text-sm font-black text-slate-800 dark:text-white p-0 pr-8 focus:ring-0 cursor-pointer w-full">
                                    {ALL_DRAWS.map(d => <option key={d.name} value={d.name} className="dark:bg-slate-800">{d.name}</option>)}
                                </select>
                                <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 bg-gray-200/50 dark:bg-gray-800/50 p-1.5 rounded-2xl w-full xl:w-auto overflow-x-auto scrollbar-hide">
                        {[
                            {id: 'tuning', label: 'Tuning', icon: <Settings2 size={14}/>},
                            {id: 'management', label: 'Gestion', icon: <Database size={14}/>},
                            {id: 'system', label: 'Status', icon: <Activity size={14}/>},
                            {id: 'database', label: 'SQL Deploy', icon: <Cpu size={14}/>},
                            {id: 'data', label: 'Backup', icon: <HardDrive size={14}/>}
                        ].map((t: any) => (
                            <button key={t.id} onClick={() => setActiveTab(t.id)} className={`px-4 py-2.5 rounded-xl text-[10px] font-black transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === t.id ? 'bg-white dark:bg-gray-700 shadow-lg text-indigo-600 dark:text-indigo-400' : 'text-gray-500 hover:text-gray-700'}`}>
                                {t.icon} {t.label.toUpperCase()}
                            </button>
                        ))}
                        <button onClick={handleLogout} className="ml-2 p-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl transition-all"><LogOut size={20}/></button>
                    </div>
                </div>

                <div className="bg-indigo-50 dark:bg-indigo-900/20 px-6 py-3 rounded-2xl border border-indigo-100 dark:border-indigo-800/50 flex items-center gap-4">
                    <BrainCircuit className="w-4 h-4 text-indigo-600 animate-pulse" />
                    <p className="text-xs font-black text-indigo-700 dark:text-indigo-300 italic">"{advisorRemark}"</p>
                </div>
            </header>

            <main className="px-2 mt-4">
                {activeTab === 'tuning' && <ExpertTuningPanel selectedDrawName={selectedDraw} />}
                {activeTab === 'management' && <DrawManagement drawName={selectedDraw} />}
                {activeTab === 'integrity' && <DataIntegrityMonitor drawName={selectedDraw} onFixRequest={() => checkAndSyncTodaysResults()} />}
                
                {activeTab === 'system' && (
                    <div className="grid lg:grid-cols-12 gap-8">
                        <div className="lg:col-span-4 space-y-6">
                            <div className="bg-white dark:bg-gray-800 p-8 rounded-[2.5rem] shadow-xl border border-gray-100 dark:border-gray-700">
                                <h3 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-3 mb-6"><Cpu className="text-indigo-500"/> Infrastructure</h3>
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800">
                                        <span className="text-xs font-bold text-slate-500">Supabase Cloud</span>
                                        <div className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div><span className="text-xs font-black text-emerald-600">ONLINE</span></div>
                                    </div>
                                    <div className="flex justify-between items-center p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800">
                                        <span className="text-xs font-bold text-slate-500">Node Inférence</span>
                                        <div className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div><span className="text-xs font-black text-emerald-600">STABLE</span></div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-8 bg-white dark:bg-gray-800 rounded-[2.5rem] shadow-xl border border-gray-100 dark:border-gray-700 flex flex-col">
                            <div className="p-8 border-b border-gray-50 dark:border-gray-700 flex justify-between items-center">
                                <h3 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-3"><RefreshCw className="text-indigo-500"/> Sync Logs</h3>
                            </div>
                            <div className="p-4 space-y-3 max-h-[400px] overflow-y-auto custom-scrollbar">
                                {syncLogs.map(log => (
                                    <div key={log.id} className="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                        <div className="flex items-center gap-4">
                                            <Wifi size={16} className={log.status === 'success' ? 'text-emerald-500' : 'text-orange-500'} />
                                            <div><div className="text-xs font-black uppercase text-slate-800 dark:text-white">{log.action}</div><div className="text-[9px] text-slate-400 font-bold">{new Date(log.timestamp).toLocaleTimeString()} • {log.details}</div></div>
                                        </div>
                                    </div>
                                ))}
                                {syncLogs.length === 0 && <div className="p-20 text-center text-slate-400 font-bold uppercase tracking-widest text-[10px]">Aucun log récent.</div>}
                            </div>
                        </div>
                    </div>
                )}
                
                {activeTab === 'data' && (
                    <div className="space-y-6">
                        <div className="bg-card p-8 rounded-[2.5rem] shadow-xl border border-border space-y-6">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="p-3 bg-emerald-600 text-white rounded-2xl"><Download size={24}/></div>
                                <div><h3 className="text-xl font-black text-foreground">Export de Donnees</h3><p className="text-xs text-muted-foreground">Telecharger une sauvegarde complete de toutes vos donnees.</p></div>
                            </div>
                            <div className="grid md:grid-cols-2 gap-4">
                                <button
                                    onClick={() => {
                                        const stats = downloadExport();
                                        showToast(`Export JSON: ${stats.totalPredictions} predictions, ${stats.totalResults} resultats`, "success");
                                    }}
                                    className="py-5 bg-emerald-600 text-white font-black rounded-3xl hover:bg-emerald-700 transition flex items-center justify-center gap-3 shadow-xl active:scale-95 uppercase tracking-widest text-xs"
                                >
                                    <FileDown size={18}/> Export Complet (JSON)
                                </button>
                                <button
                                    onClick={() => {
                                        const count = downloadResultsCSV(selectedDraw);
                                        showToast(`Export CSV: ${count} resultats pour ${selectedDraw}`, "success");
                                    }}
                                    className="py-5 bg-blue-600 text-white font-black rounded-3xl hover:bg-blue-700 transition flex items-center justify-center gap-3 shadow-xl active:scale-95 uppercase tracking-widest text-xs"
                                >
                                    <FileDown size={18}/> Export CSV ({selectedDraw})
                                </button>
                            </div>
                        </div>

                        <div className="bg-card p-8 rounded-[2.5rem] shadow-xl border border-border space-y-6">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="p-3 bg-amber-600 text-white rounded-2xl"><Upload size={24}/></div>
                                <div><h3 className="text-xl font-black text-foreground">Import de Donnees</h3><p className="text-xs text-muted-foreground">Restaurer depuis un fichier JSON exporte par LotoPro.</p></div>
                            </div>
                            <label className="block w-full py-5 bg-amber-600 text-white font-black rounded-3xl hover:bg-amber-700 transition text-center cursor-pointer shadow-xl active:scale-95 uppercase tracking-widest text-xs">
                                <FileUp size={18} className="inline mr-2"/> Importer un fichier JSON
                                <input
                                    type="file"
                                    accept=".json"
                                    className="hidden"
                                    onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        setImportStatus("Import en cours...");
                                        const result = await importData(file);
                                        if (result.success) {
                                            setImportStatus(`Import reussi: ${result.imported} elements importes.`);
                                            showToast(`${result.imported} elements importes avec succes`, "success");
                                        } else {
                                            setImportStatus(`Echec: ${result.errors.join(', ')}`);
                                            showToast("Erreur d'import", "error");
                                        }
                                        e.target.value = '';
                                    }}
                                />
                            </label>
                            {importStatus && (
                                <div className="p-4 bg-muted rounded-2xl border border-border text-sm font-bold text-foreground">{importStatus}</div>
                            )}
                        </div>

                        <div className="bg-card p-8 rounded-[2.5rem] shadow-xl border border-border space-y-6">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="p-3 bg-slate-600 text-white rounded-2xl"><HardDrive size={24}/></div>
                                <div><h3 className="text-xl font-black text-foreground">Stockage Local</h3><p className="text-xs text-muted-foreground">Etat du stockage localStorage.</p></div>
                            </div>
                            <button
                                onClick={() => setStorageStats(getStorageStats())}
                                className="py-3 px-6 bg-muted text-foreground font-black rounded-2xl hover:bg-muted/80 transition text-xs uppercase tracking-widest"
                            >
                                Analyser le stockage
                            </button>
                            {storageStats && (
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center p-4 bg-muted rounded-2xl border border-border">
                                        <span className="text-xs font-bold text-muted-foreground">Taille totale</span>
                                        <span className="text-sm font-black text-foreground">{storageStats.totalSize}</span>
                                    </div>
                                    <div className="flex justify-between items-center p-4 bg-muted rounded-2xl border border-border">
                                        <span className="text-xs font-bold text-muted-foreground">Cles utilisees</span>
                                        <span className="text-sm font-black text-foreground">{storageStats.totalKeys}</span>
                                    </div>
                                    <div className="max-h-[200px] overflow-y-auto space-y-2">
                                        {Object.entries(storageStats.breakdown).map(([key, size]) => (
                                            <div key={key} className="flex justify-between items-center p-3 bg-background rounded-xl border border-border text-[10px]">
                                                <span className="font-mono text-muted-foreground truncate max-w-[200px]">{key}</span>
                                                <span className="font-black text-foreground">{size}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'database' && (
                    <div className="bg-white dark:bg-gray-800 p-8 rounded-[2.5rem] shadow-xl border border-gray-100 dark:border-gray-700 space-y-6">
                        <div className="flex items-center gap-4 mb-4"><div className="p-3 bg-indigo-600 text-white rounded-2xl"><Cpu size={24}/></div><div><h3 className="text-xl font-black">Nexus Core Schema v5.6</h3><p className="text-xs text-slate-500">Déployez cette architecture pour garantir l'intégrité de la fusion multidimensionnelle.</p></div></div>
                        <div className="bg-amber-50 dark:bg-amber-900/20 p-6 rounded-3xl border border-amber-200 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-4">
                            <ShieldAlert size={20} className="shrink-0"/>
                            <p className="font-bold leading-relaxed italic">"Le schéma v5.6 inclut les politiques RLS strictes pour la Watchlist et active le suivi en temps réel des prédictions oraculaires."</p>
                        </div>
                        <button onClick={copySqlToClipboard} className="w-full py-5 bg-slate-900 text-indigo-400 font-mono text-sm rounded-3xl hover:bg-slate-800 transition flex items-center justify-center gap-3 shadow-2xl active:scale-95 uppercase tracking-widest">Copier le script SQL Master v5.6</button>
                    </div>
                )}
            </main>
        </div>
    );
};
