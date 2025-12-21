import React, { useState, useEffect } from 'react';
import { StatsTab } from './StatsTab';
import { MathTab } from './MathTab';
import { SpectralTab } from './SpectralTab';
import { FractalTab } from './FractalTab';
import { fetchResults, fetchNumberGaps, fetchNumberRegularity } from '../../services/lotteryService';
import { calculateSpectralMetrics, calculateHurstForNumber, getPoissonScores, calculateDistributionDivergence, calculateSpatialCohesion } from '../../services/mathService';
import { Activity, Waves, Binary, Layers, LayoutGrid, ArrowUpRight, ArrowDownRight, Terminal, ShieldAlert, Cpu, Database } from 'lucide-react';
import { NumberBall } from '../NumberBall';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

interface SignalHubProps { drawName: string; }

export const SignalHub: React.FC<SignalHubProps> = ({ drawName }) => {
    const [subTab, setSubTab] = useState<'matrix' | 'lab' | 'stats' | 'math' | 'spectral' | 'fractal'>('matrix');
    const [matrixData, setMatrixData] = useState<any[]>([]);
    const [labMetrics, setLabMetrics] = useState<any>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (subTab === 'matrix') loadMasterMatrix();
        if (subTab === 'lab') loadLabDiagnostics();
    }, [subTab, drawName]);

    const loadMasterMatrix = async () => {
        setLoading(true);
        try {
            const { data: history } = await fetchResults(drawName);
            const spectral = calculateSpectralMetrics(history);
            const gaps = await fetchNumberGaps(drawName);
            const poisson = getPoissonScores(history);
            const regularity = await fetchNumberRegularity(drawName);
            
            const rows = [];
            for (let i = 1; i <= 90; i++) {
                const spec = spectral.find(s => s.number === i);
                const gap = gaps.find(g => g.number === i);
                const reg = regularity.find(r => r.number === i);
                const hurst = calculateHurstForNumber(i, history);
                
                rows.push({
                    number: i,
                    energy: spec?.energy || 0,
                    gap: gap?.gap || 0,
                    poisson: poisson[i] || 0,
                    hurst: hurst.hurst,
                    regime: hurst.regime,
                    stdDev: reg?.stdDev || 0
                });
            }
            setMatrixData(rows.sort((a, b) => b.energy - a.energy));
        } catch (e) { console.error(e); } finally { setLoading(false); }
    };

    const loadLabDiagnostics = async () => {
        setLoading(true);
        try {
            const { data: history } = await fetchResults(drawName);
            if (history.length > 0) {
                const last = history[0];
                const div = calculateDistributionDivergence(last.gagnants);
                const cohesion = calculateSpatialCohesion(last.gagnants);
                const sum = last.gagnants.reduce((a, b) => a + b, 0);
                
                setLabMetrics({
                    lastDraw: last,
                    divergence: div,
                    cohesion,
                    sum,
                    waveData: history.slice(0, 30).reverse().map(h => ({ 
                        t: h.date.split('/')[0], 
                        val: h.gagnants.reduce((a: number,b: number)=>a+b, 0) 
                    }))
                });
            }
        } catch (e) { console.error(e); } finally { setLoading(false); }
    };

    const config = [
        { id: 'matrix', label: 'Master Matrix', icon: <LayoutGrid size={16}/>, component: <MasterMatrixView data={matrixData} loading={loading} /> },
        { id: 'lab', label: 'Diagnostic Lab', icon: <Terminal size={16}/>, component: <DiagnosticLabView metrics={labMetrics} loading={loading} /> },
        { id: 'stats', label: 'Stochastique', icon: <Binary size={16}/>, component: <StatsTab drawName={drawName} /> },
        { id: 'math', label: 'Physique', icon: <Activity size={16}/>, component: <MathTab drawName={drawName} /> },
        { id: 'spectral', label: 'Cycles FFT', icon: <Waves size={16}/>, component: <SpectralTab drawName={drawName} /> },
        { id: 'fractal', label: 'Mémoire', icon: <Layers size={16}/>, component: <FractalTab drawName={drawName} /> }
    ];

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex bg-slate-100 dark:bg-slate-800/50 p-1.5 rounded-[2rem] w-fit border border-slate-200 dark:border-slate-700 overflow-x-auto scrollbar-hide max-w-full shadow-inner">
                {config.map(t => (
                    <button 
                        key={t.id}
                        onClick={() => setSubTab(t.id as any)}
                        className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 whitespace-nowrap ${subTab === t.id ? 'bg-white dark:bg-slate-700 shadow-md text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                        {t.icon} {t.label}
                    </button>
                ))}
            </div>
            <div className="animate-slide-up">
                {config.find(c => c.id === subTab)?.component}
            </div>
        </div>
    );
};

const MasterMatrixView: React.FC<{ data: any[], loading: boolean }> = ({ data, loading }) => {
    if (loading) return <div className="p-20 text-center animate-pulse text-indigo-500 font-black">SCANNING QUANTUM STATE...</div>;

    return (
        <div className="bg-white dark:bg-gray-800 rounded-[3rem] shadow-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-gray-100 dark:border-gray-700">
                            <th className="p-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Numéro</th>
                            <th className="p-6 text-[10px] font-black text-indigo-500 uppercase tracking-widest">Énergie FFT</th>
                            <th className="p-6 text-[10px] font-black text-pink-500 uppercase tracking-widest">Retard (Gap)</th>
                            <th className="p-6 text-[10px] font-black text-emerald-500 uppercase tracking-widest">Poisson λ</th>
                            <th className="p-6 text-[10px] font-black text-amber-500 uppercase tracking-widest">Hurst (Mémoire)</th>
                            <th className="p-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Stabilité</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                        {data.slice(0, 30).map((row) => (
                            <tr key={row.number} className="hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors group">
                                <td className="p-6"><NumberBall number={row.number} size="sm" /></td>
                                <td className="p-6">
                                    <div className="flex items-center gap-3">
                                        <div className="w-24 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                            <div className="h-full bg-indigo-500 transition-all duration-1000" style={{ width: `${row.energy}%` }}></div>
                                        </div>
                                        <span className="text-xs font-black font-mono">{row.energy}%</span>
                                    </div>
                                </td>
                                <td className="p-6 text-sm font-black text-slate-700 dark:text-slate-300">{row.gap}t</td>
                                <td className="p-6 text-sm font-black text-emerald-500">{row.poisson.toFixed(1)}</td>
                                <td className="p-6">
                                    <div className="flex items-center gap-2">
                                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${row.hurst > 0.55 ? 'bg-indigo-100 text-indigo-600' : 'bg-emerald-100 text-emerald-600'}`}>
                                            H={row.hurst.toFixed(2)}
                                        </span>
                                        {row.hurst > 0.5 ? <ArrowUpRight size={14} className="text-indigo-400" /> : <ArrowDownRight size={14} className="text-emerald-400" />}
                                    </div>
                                </td>
                                <td className="p-6">
                                    <span className={`text-[10px] font-black uppercase tracking-tighter ${row.stdDev < 2 ? 'text-emerald-500' : 'text-slate-400'}`}>
                                        {row.stdDev < 2 ? 'HORLOGE' : 'VOLATILE'}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className="p-6 bg-slate-50 dark:bg-slate-900 text-center border-t border-gray-100 dark:border-gray-700">
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em]">Affichage des 30 meilleurs vecteurs de convergence physique</p>
            </div>
        </div>
    );
};

const DiagnosticLabView: React.FC<{ metrics: any, loading: boolean }> = ({ metrics, loading }) => {
    if (loading || !metrics) return <div className="p-20 text-center animate-pulse text-indigo-500 font-black">INITIALIZING DIAGNOSTIC SEQUENCES...</div>;

    return (
        <div className="grid lg:grid-cols-12 gap-8 animate-slide-up">
            {/* Colonne Gauche: Terminal Stats */}
            <div className="lg:col-span-4 space-y-6">
                <div className="bg-slate-900 text-cyan-400 p-8 rounded-[2.5rem] shadow-2xl border border-cyan-500/20 font-mono">
                    <div className="flex items-center gap-3 mb-8 border-b border-cyan-500/20 pb-4">
                        <Terminal size={18} />
                        <span className="text-xs font-black uppercase tracking-widest">System Audit Log</span>
                    </div>
                    
                    <div className="space-y-4 text-[11px]">
                        <div className="flex justify-between border-b border-white/5 pb-2">
                            <span className="text-slate-500 uppercase">Tirage Ref.</span>
                            <span className="text-white font-black">{metrics.lastDraw.date}</span>
                        </div>
                        <div className="flex justify-between border-b border-white/5 pb-2">
                            <span className="text-slate-500 uppercase">Index Divergence</span>
                            <span className={metrics.divergence.score > 30 ? 'text-rose-400' : 'text-emerald-400'}>{metrics.divergence.score}%</span>
                        </div>
                        <div className="flex justify-between border-b border-white/5 pb-2">
                            <span className="text-slate-500 uppercase">Cohésion Spatiale</span>
                            <span className="text-cyan-300 font-black">{metrics.cohesion}%</span>
                        </div>
                        <div className="flex justify-between border-b border-white/5 pb-2">
                            <span className="text-slate-500 uppercase">Somme Sigma (Σ)</span>
                            <span className="text-white font-black">{metrics.sum}</span>
                        </div>
                    </div>

                    <div className="mt-8 p-4 bg-black/40 rounded-2xl border border-cyan-500/10">
                        <div className="flex items-center gap-2 mb-2 text-rose-400">
                            <ShieldAlert size={14} />
                            <span className="text-[9px] font-black uppercase">Verdict IA</span>
                        </div>
                        <p className="text-[10px] text-slate-400 leading-relaxed italic">
                            "{metrics.divergence.verdict}. Le couplage spatial est à {metrics.cohesion}%, indiquant un brassage {metrics.cohesion > 60 ? 'dense' : 'nominal'}."
                        </p>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-6 rounded-[2.5rem] border shadow-sm flex flex-col items-center">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Distribution des Gains</h4>
                    <div className="flex gap-2">
                        {metrics.lastDraw.gagnants.map((n: number) => <NumberBall key={n} number={n} size="sm" />)}
                    </div>
                </div>
            </div>

            {/* Colonne Droite: Graphique de Pulsation */}
            <div className="lg:col-span-8 bg-white dark:bg-slate-800 p-8 rounded-[3rem] shadow-xl border border-gray-100 dark:border-gray-700">
                <div className="flex justify-between items-center mb-10">
                    <div>
                        <h3 className="text-xl font-black flex items-center gap-3">
                            <Cpu className="text-indigo-600" /> Pulsation Sigma (30t)
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 uppercase font-bold tracking-widest">Évolution de la masse critique temporelle</p>
                    </div>
                </div>

                <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={metrics.waveData}>
                            <defs>
                                <linearGradient id="colorWave" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.05} />
                            <XAxis dataKey="t" tick={{fontSize: 9, fontWeight: 'bold'}} />
                            <YAxis hide domain={['auto', 'auto']} />
                            <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', backgroundColor: '#0f172a', color: '#fff', fontSize: '10px' }} />
                            <Area type="monotone" dataKey="val" stroke="#6366f1" strokeWidth={3} fill="url(#colorWave)" />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
                
                <div className="mt-8 flex justify-center gap-8">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-indigo-500 shadow-[0_0_8px_#6366f1]"></div>
                        <span className="text-[9px] font-black text-slate-500 uppercase">Isocline de Masse</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-emerald-500"></div>
                        <span className="text-[9px] font-black text-slate-500 uppercase">Equilibre Harmonique</span>
                    </div>
                </div>
            </div>
        </div>
    );
};
