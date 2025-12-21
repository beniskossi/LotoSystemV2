import React, { useEffect, useState, useMemo } from 'react';
import { getDailySummary, getNextScheduledDraw, fetchGlobalStats, checkAndSyncTodaysResults } from '../services/lotteryService';
import { analyzeIntraDraw } from '../services/intraDrawService';
import type { DrawResult } from '../types';
import { NumberBall } from './NumberBall';
import { 
    LayoutDashboard, Flame, Calendar, Clock, Activity, 
    RefreshCw, BrainCircuit, RotateCw, 
    ChevronDown, ChevronUp, Zap, Newspaper, 
    Binary, Signal, ShieldCheck, Database
} from 'lucide-react';
import { useToast } from './ui/Toast';

interface SummaryItem {
    time: string;
    name: string;
    result: DrawResult | null;
}

interface NewsItem {
    id: string;
    title: string;
    date: string;
    icon: React.ReactNode;
    summary: string;
    details: string;
    tag: string;
    color: string;
}

interface GlobalDashboardProps {
    onSelectDraw: (draw: { day: string; time: string; name: string }) => void;
}

export const GlobalDashboard: React.FC<GlobalDashboardProps> = ({ onSelectDraw }) => {
    const { showToast } = useToast();
    const [todayName, setTodayName] = useState<string>('');
    const [summary, setSummary] = useState<SummaryItem[]>([]);
    const [loadingSummary, setLoadingSummary] = useState(true);
    const [loadingStats, setLoadingStats] = useState(true);
    const [nextDraw, setNextDraw] = useState<{name: string, timeLeft: string} | null>(null);
    const [globalHot, setGlobalHot] = useState<{number: number, count: number}[]>([]);
    
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const [fullSyncing, setFullSyncing] = useState(false);
    const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());

    const news: NewsItem[] = [
        {
            id: 'n1',
            title: 'Nexus Platinum v6.2',
            date: 'LIVE',
            tag: 'SYSTÈME',
            color: 'text-cyan-500',
            icon: <ShieldCheck size={18}/>,
            summary: 'Liaison multidimensionnelle et détection de fuite machine activées.',
            details: 'La version 6.2 intègre une boucle de rétroaction forensique RLHF et une analyse hypergéométrique des affinités.'
        }
    ];

    const todayStr = useMemo(() => {
        const now = new Date();
        return `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    }, []);

    const loadDailySummary = async () => {
        setLoadingSummary(true);
        const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
        const today = days[new Date().getDay()];
        setTodayName(today);
        try {
            const summaryData = await getDailySummary(today);
            setSummary(summaryData);
        } catch (e) { console.error(e); } finally { setLoadingSummary(false); }
    };

    const handleFullSync = async () => {
        if (!navigator.onLine) { showToast("Liaison Nexus interrompue.", "error"); return; }
        setFullSyncing(true);
        try {
            await checkAndSyncTodaysResults();
            await loadDailySummary();
            showToast("Flux Nexus synchronisé.", "success");
        } catch (e) { showToast("Erreur de liaison Cloud.", "error"); } finally { setFullSyncing(false); }
    };

    useEffect(() => {
        loadDailySummary();
        const statsTimer = setInterval(() => fetchGlobalStats('1_week').then(d => setGlobalHot(d.slice(0, 5))), 300000);
        const timer = setInterval(updateNextDrawTimer, 1000);
        window.addEventListener('LOTTERY_UPDATE', loadDailySummary);
        window.addEventListener('online', () => setIsOnline(true));
        window.addEventListener('offline', () => setIsOnline(false));

        return () => {
            clearInterval(statsTimer);
            clearInterval(timer);
            window.removeEventListener('LOTTERY_UPDATE', loadDailySummary);
        };
    }, []);

    const updateNextDrawTimer = () => {
        const next = getNextScheduledDraw();
        if (next) {
            const now = new Date();
            const [h, m] = next.time.split(':').map(Number);
            const targetDate = new Date();
            targetDate.setHours(h, m, 0, 0);
            if (targetDate < now) targetDate.setDate(targetDate.getDate() + 1);
            const diffMs = targetDate.getTime() - now.getTime();
            const hh = Math.floor(diffMs / 3600000);
            const mm = Math.floor((diffMs % 3600000) / 60000);
            const ss = Math.floor((diffMs % 60000) / 1000);
            setNextDraw({ name: next.name, timeLeft: `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}:${ss.toString().padStart(2, '0')}` });
        }
    };

    const toggleExpand = (name: string, e: React.MouseEvent) => {
        e.stopPropagation();
        const newExpanded = new Set(expandedCards);
        if (newExpanded.has(name)) newExpanded.delete(name);
        else newExpanded.add(name);
        setExpandedCards(newExpanded);
    };

    return (
        <div className="space-y-6 md:space-y-10 animate-fade-in pb-12">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-gray-200 dark:border-gray-700 pb-6 gap-4 px-1">
                <div>
                    <h2 className="text-2xl md:text-3xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                        <Database className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
                        Station Nexus
                    </h2>
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] mt-1">Niveau d'Accès Platinum v6.2</p>
                </div>
                
                <div className="flex gap-4 items-center">
                    <button 
                        onClick={handleFullSync}
                        disabled={fullSyncing}
                        className="flex items-center gap-2 px-5 py-3 bg-white dark:bg-slate-800 border rounded-2xl shadow-sm hover:border-indigo-400 transition-all font-black text-[10px] active:scale-95 disabled:opacity-50 uppercase tracking-widest text-slate-600 dark:text-slate-200"
                    >
                        <RotateCw className={`w-3.5 h-3.5 ${fullSyncing ? 'animate-spin' : ''}`} />
                        {fullSyncing ? 'Sync...' : 'Cloud Link'}
                    </button>
                    <div className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border ${isOnline ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-red-50 text-red-600 border-red-100'}`}>
                        <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></div>
                        <span className="text-[9px] font-black uppercase tracking-widest">{isOnline ? 'Online' : 'Offline'}</span>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
                <div className="lg:col-span-2 bg-slate-900 rounded-[2.5rem] p-8 md:p-10 text-white shadow-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-600/10 rounded-full blur-[100px] -mr-32 -mt-32 group-hover:bg-indigo-600/20 transition-all duration-1000"></div>
                    <div className="relative z-10">
                        <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full border border-white/10 mb-6">
                            <Clock className="w-3 h-3 text-cyan-400" />
                            <span className="text-[9px] font-black uppercase tracking-widest text-white/80">Prochain Flux imminent</span>
                        </div>
                        <h3 className="text-3xl md:text-6xl font-black tracking-tighter leading-tight truncate mb-8">
                            {nextDraw ? nextDraw.name : 'Synchronisation...'}
                        </h3>
                        <div className="bg-black/20 backdrop-blur-xl rounded-[2rem] p-6 md:p-8 border border-white/5 flex flex-col items-center justify-center">
                            <div className="text-5xl md:text-8xl font-mono font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-500">
                                {nextDraw ? nextDraw.timeLeft : '00:00:00'}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 shadow-xl border border-slate-100 dark:border-slate-700">
                    <h3 className="font-black text-slate-800 dark:text-white flex items-center gap-3 mb-8 text-lg tracking-tight uppercase">
                        <Flame className="w-5 h-5 text-orange-500" /> Signaux 7j
                    </h3>
                    <div className="space-y-4">
                        {globalHot.length === 0 ? (
                            [1,2,3,4,5].map(i => <div key={i} className="h-12 bg-slate-50 dark:bg-slate-900 rounded-xl animate-pulse"></div>)
                        ) : 
                        globalHot.map((stat, i) => (
                            <div key={stat.number} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-transparent hover:border-indigo-100 transition-all group">
                                <div className="flex items-center gap-4">
                                    <span className="text-[10px] font-black text-slate-300 w-4">#{i+1}</span>
                                    <NumberBall number={stat.number} size="sm" />
                                </div>
                                <div className="text-right">
                                    <span className="text-sm font-black text-slate-800 dark:text-slate-100">{stat.count}</span>
                                    <div className="text-[7px] font-black text-slate-400 uppercase">Occur.</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <section className="mt-12">
                <div className="flex items-center gap-3 mb-8 px-2">
                    <div className="p-3 bg-indigo-600 rounded-2xl shadow-xl text-white">
                        <Calendar size={20} />
                    </div>
                    <div>
                        <h2 className="text-xl md:text-2xl font-black text-slate-800 dark:text-white tracking-tighter uppercase">Chronologie {todayName}</h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">Surveillance des flux temps-réel</p>
                    </div>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {loadingSummary ? (
                        [1,2,3,4].map(i => <div key={i} className="h-48 bg-white dark:bg-slate-800 rounded-[2.5rem] animate-pulse border"></div>)
                    ) :
                    summary.map((item) => {
                        const isCompleted = item.result && (item.result.date === todayStr);
                        const isExpanded = expandedCards.has(item.name);
                        const metrics = item.result ? analyzeIntraDraw(item.result) : null;
                        
                        return (
                            <div
                                key={item.name}
                                onClick={() => onSelectDraw({ day: todayName, time: item.time, name: item.name })}
                                className={`group bg-white dark:bg-slate-800 p-6 rounded-[2.5rem] border transition-all cursor-pointer hover:shadow-2xl hover:-translate-y-1 flex flex-col h-full ${isCompleted ? 'border-emerald-500/20 bg-emerald-50/5' : 'border-slate-100 dark:border-slate-700 shadow-sm'}`}
                            >
                                <div className="flex justify-between items-start mb-4">
                                    <span className={`text-[10px] font-black uppercase tracking-widest ${isCompleted ? 'text-emerald-500' : 'text-indigo-500'}`}>{item.time}</span>
                                    {isCompleted ? (
                                        <div className="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full text-[8px] font-black border border-emerald-200 flex items-center gap-1">
                                            <Signal size={8} className="animate-pulse" /> SYNC OK
                                        </div>
                                    ) : (
                                        <div className="text-[8px] font-black text-slate-400 uppercase px-2 py-0.5 border border-slate-100 dark:border-slate-700 rounded-full">En Attente</div>
                                    )}
                                </div>

                                <h3 className="font-black text-lg text-slate-800 dark:text-white mb-6 group-hover:text-indigo-600 transition-colors uppercase truncate">{item.name}</h3>
                                
                                <div className="mt-auto space-y-4">
                                    {item.result && item.result.date === todayStr ? (
                                        <>
                                            <div className="space-y-3">
                                                <div className="flex gap-1.5 flex-wrap">
                                                    {item.result.gagnants.map(n => (
                                                        <div key={n} className="w-8 h-8 rounded-lg bg-slate-900 text-white border border-slate-700 flex items-center justify-center text-[10px] font-black shadow-md transform hover:scale-110 transition-transform">{n}</div>
                                                    ))}
                                                </div>
                                                {item.result.machine && (
                                                    <div className="flex items-center gap-2">
                                                        <Binary size={10} className="text-slate-400" />
                                                        <div className="flex gap-1">
                                                            {item.result.machine.map(n => (
                                                                <div key={n} className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-700/50 text-[7px] font-black text-slate-500 border border-slate-200 dark:border-slate-600 flex items-center justify-center">{n}</div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {isExpanded && metrics && (
                                                <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800 animate-slide-up">
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <div className="p-2 bg-white dark:bg-slate-800 rounded-lg shadow-sm">
                                                            <div className="text-[7px] font-black text-slate-400 uppercase mb-0.5">Somme Σ</div>
                                                            <div className="text-[10px] font-black">{metrics.sum}</div>
                                                        </div>
                                                        <div className="p-2 bg-white dark:bg-slate-800 rounded-lg shadow-sm">
                                                            <div className="text-[7px] font-black text-slate-400 uppercase mb-0.5">AC Value</div>
                                                            <div className="text-[10px] font-black">{metrics.acValue}</div>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            <div className="flex items-center justify-between pt-2">
                                                <div className="flex items-center gap-1.5 text-[8px] font-black text-indigo-500 uppercase tracking-tighter">
                                                    <Activity size={10} className="animate-pulse" /> Signal Stable
                                                </div>
                                                <button 
                                                    onClick={(e) => toggleExpand(item.name, e)}
                                                    className="p-1.5 bg-slate-50 dark:bg-slate-700 rounded-lg hover:bg-indigo-50 transition-colors border border-slate-100 dark:border-slate-600"
                                                >
                                                    {isExpanded ? <ChevronUp size={14} className="text-indigo-600"/> : <ChevronDown size={14} className="text-slate-400"/>}
                                                </button>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="py-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border-2 border-dashed border-slate-100 dark:border-slate-700 flex flex-col items-center justify-center gap-2">
                                            <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-pulse"></div>
                                            <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest italic">Flux Imminent</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>
        </div>
    );
};
