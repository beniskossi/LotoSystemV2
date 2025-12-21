import React, { useState, useEffect, useMemo, useRef } from 'react';
import { runBacktestTraining, optimizeAlgorithms, type TrainingReport } from '../../services/trainingService';
import { runSurvivalSimulation, type BacktestReport } from '../../services/backtestingEngine';
import { analyzeMigrationFlux, type InterGameHeat } from '../../services/interGameService';
import { saveAlgoWeights, getAlgoWeights } from '../../services/predictionEngine';
import type { AlgoWeights, EvolutionTelemetry } from '../../types';
import { useToast } from '../ui/Toast';
import { 
    Zap, Play, Microscope, Binary, Settings, RefreshCw, Activity, 
    Network, TrendingUp, History, FlaskConical, Dna, ShieldAlert, 
    ArrowRight, DollarSign, BarChart3, Waves
} from 'lucide-react';
import { 
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, 
    ResponsiveContainer, LineChart, Line, Legend, BarChart, Bar, Cell 
} from 'recharts';

interface TrainingTabProps { drawName: string; }

export const TrainingTab: React.FC<TrainingTabProps> = ({ drawName }) => {
    const { showToast } = useToast();
    const [activeView, setActiveView] = useState<'simulation' | 'evolution' | 'survival'>('simulation');
    const [loading, setLoading] = useState(false);
    const [report, setReport] = useState<TrainingReport | null>(null);
    const [survivalReport, setSurvivalReport] = useState<BacktestReport | null>(null);
    const [migrationData, setMigrationData] = useState<InterGameHeat | null>(null);
    const [logs, setLogs] = useState<string[]>([]);
    const [sampleSize, setSampleSize] = useState(40);
    
    const terminalRef = useRef<HTMLDivElement>(null);
    const addLog = (msg: string) => setLogs(prev => [...prev.slice(-15), `> [${new Date().toLocaleTimeString()}] ${msg}`]);

    useEffect(() => {
        analyzeMigrationFlux(drawName).then(setMigrationData);
    }, [drawName]);

    const runSurvival = async () => {
        setLoading(true);
        addLog("Démarrage Simulation de Survie Financière...");
        try {
            const weights = getAlgoWeights(drawName);
            const res = await runSurvivalSimulation(drawName, weights, sampleSize);
            setSurvivalReport(res);
            addLog(`Simulation terminée. Profit Net: ${res.netProfit} F. ROI: ${res.roi.toFixed(2)}%`);
            setActiveView('survival');
        } catch (e: any) {
            showToast(e.message, "error");
        } finally {
            setLoading(false);
        }
    };

    const runSim = async () => {
        setLoading(true); 
        setReport(null);
        addLog(`Initialisation pipeline Neuro-Backtest...`);
        try {
            const res = await runBacktestTraining(drawName, sampleSize, (p) => { 
                if (p % 20 === 0) addLog(`Analyse tensorielle T-${p}: OK.`); 
            });
            setReport(res);
            showToast("Simulation terminée", "success");
        } catch (e: any) { 
            showToast(e.message, "error"); 
        } finally { 
            setLoading(false); 
        }
    };

    return (
        <div className="space-y-6 md:space-y-8 animate-fade-in pb-20 w-full overflow-hidden">
            {/* Header Lab Premium */}
            <div className="bg-slate-950 text-white p-6 md:p-10 rounded-[2rem] md:rounded-[4rem] shadow-2xl border border-white/10 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 md:w-[500px] md:h-[500px] bg-indigo-600/10 rounded-full blur-[80px] md:blur-[120px] -mr-16 -mt-16 md:-mr-32 md:-mt-32"></div>
                <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-8 md:gap-12">
                    <div className="text-center md:text-left">
                        <div className="flex items-center justify-center md:justify-start gap-2 mb-3 md:mb-4">
                            <FlaskConical className="text-indigo-400 w-5 h-5" />
                            <h3 className="text-[8px] md:text-xs font-black uppercase tracking-[0.3em] md:tracking-[0.5em] text-indigo-400">Neuro-Lab v5.2</h3>
                        </div>
                        <h2 className="text-3xl md:text-6xl font-black text-white tracking-tighter leading-none">Quantum <span className="text-indigo-500">Survival</span></h2>
                    </div>
                    <div className="flex bg-white/5 backdrop-blur-xl p-1.5 md:p-2 rounded-2xl md:rounded-[2rem] border border-white/10 shadow-2xl w-full md:w-auto">
                        <button onClick={() => setActiveView('simulation')} className={`flex-1 md:flex-none px-4 md:px-8 py-3 md:py-4 rounded-xl md:rounded-[1.5rem] text-[9px] md:text-[10px] font-black tracking-widest transition-all ${activeView === 'simulation' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500'}`}>BACKTEST</button>
                        <button onClick={() => setActiveView('survival')} className={`flex-1 md:flex-none px-4 md:px-8 py-3 md:py-4 rounded-xl md:rounded-[1.5rem] text-[9px] md:text-[10px] font-black tracking-widest transition-all ${activeView === 'survival' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500'}`}>SURVIE ROI</button>
                    </div>
                </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-6 md:gap-8">
                {/* Panel Contrôle */}
                <div className="lg:col-span-4 space-y-6">
                    <div className="bg-white dark:bg-slate-800 p-6 md:p-8 rounded-[2rem] md:rounded-[3rem] shadow-xl border border-gray-100 dark:border-gray-700">
                        <h4 className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6 md:mb-10 flex items-center gap-2"><Settings size={14}/> Window Config</h4>
                        <div className="space-y-6 md:space-y-8">
                            <div className="space-y-2">
                                <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase"><span>Depth</span> <span>{sampleSize} draws</span></div>
                                <input type="range" min="10" max="100" step="5" value={sampleSize} onChange={(e) => setSampleSize(parseInt(e.target.value))} className="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full appearance-none cursor-pointer accent-indigo-600" />
                            </div>
                            <div className="grid grid-cols-1 gap-3 md:gap-4">
                                <button onClick={runSim} disabled={loading} className="w-full py-4 md:py-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl md:rounded-[2rem] font-black text-[10px] md:text-xs uppercase tracking-widest shadow-xl flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50">
                                    <Microscope size={16}/> Lancer Backtest
                                </button>
                                <button onClick={runSurvival} disabled={loading} className="w-full py-4 md:py-5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl md:rounded-[2rem] font-black text-[10px] md:text-xs uppercase tracking-widest shadow-xl flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50">
                                    <DollarSign size={16} className="text-emerald-400"/> Simulation ROI
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Migration Card (Mobile Optimized) */}
                    {migrationData && (
                        <div className="bg-gradient-to-br from-slate-900 to-indigo-900 p-6 md:p-8 rounded-[2rem] md:rounded-[3rem] text-white shadow-2xl border border-white/5 relative overflow-hidden group">
                            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform"><Waves size={50}/></div>
                            <h4 className="text-[9px] md:text-[10px] font-black uppercase tracking-widest text-indigo-300 mb-4 md:mb-6">Flux de Migration</h4>
                            <div className="flex items-center gap-3 mb-4 md:mb-6">
                                <div className="text-[10px] md:text-xs font-bold text-slate-400 truncate max-w-[80px]">{migrationData.sourceGame}</div>
                                <ArrowRight size={12} className="text-indigo-400 animate-pulse flex-shrink-0" />
                                <div className="text-[10px] md:text-xs font-bold text-white truncate max-w-[80px]">{drawName}</div>
                            </div>
                            <div className="flex items-baseline gap-2">
                                <div className="text-2xl md:text-3xl font-black text-emerald-400">{migrationData.correlationFactor}%</div>
                                <p className="text-[8px] md:text-[10px] text-slate-400 uppercase font-bold tracking-tighter">Intrication</p>
                            </div>
                            
                            <div className="mt-6 flex gap-1.5 md:gap-2">
                                {migrationData.migratingNumbers.map(n => (
                                    <div key={n} className="w-8 h-8 md:w-10 md:h-10 bg-white/10 rounded-lg md:rounded-xl flex items-center justify-center font-black text-[10px] md:text-xs border border-white/10">{n}</div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Terminal */}
                    <div className="bg-slate-950 rounded-[2rem] p-5 md:p-8 shadow-2xl h-48 md:h-64 font-mono text-[9px] md:text-[10px] text-emerald-400 overflow-y-auto custom-scrollbar border border-slate-800">
                        {logs.map((l, i) => <div key={i} className="mb-1 opacity-80">{l}</div>)}
                        {loading && <div className="animate-pulse">_Séquençage en cours...</div>}
                    </div>
                </div>

                {/* Zone d'affichage des résultats */}
                <div className="lg:col-span-8 overflow-hidden">
                    {activeView === 'survival' && survivalReport && (
                        <div className="animate-slide-up space-y-6 md:space-y-8">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                                <div className="bg-white dark:bg-slate-800 p-4 md:p-6 rounded-2xl md:rounded-3xl shadow-sm text-center border border-slate-100 dark:border-slate-700">
                                    <div className="text-[8px] font-black text-slate-400 uppercase mb-1 md:mb-2">Profit Net</div>
                                    <div className={`text-lg md:text-2xl font-black truncate ${survivalReport.netProfit >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                                        {survivalReport.netProfit > 0 ? '+' : ''}{survivalReport.netProfit} F
                                    </div>
                                </div>
                                <div className="bg-white dark:bg-slate-800 p-4 md:p-6 rounded-2xl md:rounded-3xl shadow-sm text-center border border-slate-100 dark:border-slate-700">
                                    <div className="text-[8px] font-black text-slate-400 uppercase mb-1 md:mb-2">ROI Global</div>
                                    <div className="text-lg md:text-2xl font-black text-indigo-600 truncate">{survivalReport.roi.toFixed(1)}%</div>
                                </div>
                                <div className="bg-white dark:bg-slate-800 p-4 md:p-6 rounded-2xl md:rounded-3xl shadow-sm text-center border border-slate-100 dark:border-slate-700">
                                    <div className="text-[8px] font-black text-slate-400 uppercase mb-1 md:mb-2">Win Rate</div>
                                    <div className="text-lg md:text-2xl font-black text-indigo-500 truncate">{survivalReport.winRate.toFixed(1)}%</div>
                                </div>
                                <div className="bg-white dark:bg-slate-800 p-4 md:p-6 rounded-2xl md:rounded-3xl shadow-sm text-center border border-slate-100 dark:border-slate-700">
                                    <div className="text-[8px] font-black text-slate-400 uppercase mb-1 md:mb-2">Max Drawdown</div>
                                    <div className="text-lg md:text-2xl font-black text-rose-400 truncate">{survivalReport.maxDrawdown.toFixed(1)}%</div>
                                </div>
                            </div>

                            <div className="bg-slate-900 p-6 md:p-10 rounded-[2.5rem] md:rounded-[4rem] shadow-2xl border border-white/5">
                                <h4 className="text-white font-black text-[9px] md:text-xs uppercase tracking-widest mb-6 md:mb-10 flex items-center gap-3">
                                    <TrendingUp className="text-emerald-400 w-4 h-4 md:w-5 md:h-5" /> Courbe de Capital ({sampleSize} tours)
                                </h4>
                                <div className="h-64 md:h-80 w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={survivalReport.history}>
                                            <defs>
                                                <linearGradient id="colorBal" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                                                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.05} />
                                            <XAxis dataKey="date" hide />
                                            <YAxis hide domain={['auto', 'auto']} />
                                            <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', backgroundColor: '#0f172a', color: '#fff', fontSize: '10px' }} />
                                            <Area type="monotone" dataKey="balance" stroke="#10b981" strokeWidth={3} fill="url(#colorBal)" />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeView === 'simulation' && report && (
                         <div className="animate-slide-up space-y-6 md:space-y-8">
                            <div className="bg-white dark:bg-slate-800 p-6 md:p-10 rounded-[2.5rem] md:rounded-[4rem] shadow-xl border border-gray-100 dark:border-gray-700">
                                <h4 className="text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-widest mb-6 md:mb-10 flex items-center gap-3">
                                    <BarChart3 className="text-indigo-500 w-4 h-4 md:w-5 md:h-5" /> Distribution des Hits
                                </h4>
                                <div className="h-64 md:h-80 w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={Object.entries(report.winDistribution).map(([k,v]) => ({ name: k, val: v }))}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.05} />
                                            <XAxis dataKey="name" tick={{fontSize: 9, fontWeight: 'bold'}} />
                                            <YAxis hide />
                                            <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '16px', border: 'none', backgroundColor: '#0f172a', color: '#fff', fontSize: '10px' }} />
                                            <Bar dataKey="val" radius={[8, 8, 0, 0]}>
                                                {Object.entries(report.winDistribution).map((entry, index) => (
                                                    <Cell key={index} fill={index >= 2 ? '#6366f1' : '#cbd5e1'} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                         </div>
                    )}
                </div>
            </div>
        </div>
    );
};
