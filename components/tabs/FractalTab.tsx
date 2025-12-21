import React, { useState, useEffect, useMemo } from 'react';
import { fetchResults } from '../../services/lotteryService';
import { calculateHurstForNumber } from '../../services/mathService';
import type { FractalMetric, DrawResult } from '../../types';
import { NumberBall } from '../NumberBall';
import { Brain, Info, Layers, Activity, TrendingUp, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ReferenceLine } from 'recharts';

interface FractalTabProps {
    drawName: string;
}

export const FractalTab: React.FC<FractalTabProps> = ({ drawName }) => {
    const [metrics, setMetrics] = useState<FractalMetric[]>([]);
    const [loading, setLoading] = useState(true);
    const [history, setHistory] = useState<DrawResult[]>([]);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const { data } = await fetchResults(drawName);
                setHistory(data);
                const results: FractalMetric[] = [];
                for (let i = 1; i <= 90; i++) {
                    results.push(calculateHurstForNumber(i, data));
                }
                setMetrics(results.sort((a,b) => b.hurst - a.hurst));
            } catch (e) { console.error(e); } finally { setLoading(false); }
        };
        load();
    }, [drawName]);

    const persistentCount = metrics.filter(m => m.regime === 'PERSISTANT').length;
    const antiPersistentCount = metrics.filter(m => m.regime === 'ANTI-PERSISTANT').length;

    const heatmapData = useMemo(() => {
        // Tri par numéro pour la grille
        const sorted = [...metrics].sort((a, b) => a.number - b.number);
        return sorted;
    }, [metrics]);

    if (loading) return (
        <div className="flex flex-col items-center justify-center h-64 gap-6">
            <div className="relative">
                <div className="w-16 h-16 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
                <Layers className="absolute inset-0 m-auto w-6 h-6 text-indigo-600 animate-pulse" />
            </div>
            <p className="font-black text-gray-500 text-xs uppercase tracking-widest animate-pulse">Décodage de la Mémoire Fractale...</p>
        </div>
    );

    return (
        <div className="space-y-8 animate-fade-in pb-12">
            <div className="bg-gradient-to-br from-indigo-900 to-slate-900 text-white p-8 rounded-[2.5rem] shadow-2xl border border-indigo-800/50 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -mr-16 -mt-16"></div>
                <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-8">
                    <div>
                        <h3 className="text-3xl font-black tracking-tighter flex items-center gap-3">
                            <Layers className="text-indigo-400" /> Analyse Fractale (Hurst)
                        </h3>
                        <p className="text-indigo-200/70 text-sm mt-2 max-w-xl font-medium">
                            L'Indice de Hurst mesure la <strong>mémoire</strong> d'un numéro. Un numéro persistant tend à rester dans sa tendance actuelle (sortie ou absence).
                        </p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white/5 p-4 rounded-2xl border border-white/10 text-center">
                            <div className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-1">Persistants</div>
                            <div className="text-3xl font-black text-white">{persistentCount}</div>
                        </div>
                        <div className="bg-white/5 p-4 rounded-2xl border border-white/10 text-center">
                            <div className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-1">Équilibrés</div>
                            <div className="text-3xl font-black text-white">{antiPersistentCount}</div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-8">
                {/* Grille Thermique Hurst */}
                <div className="lg:col-span-8 bg-white dark:bg-gray-800 p-8 rounded-[3rem] shadow-xl border border-gray-100 dark:border-gray-700 relative group">
                    <h4 className="text-lg font-black text-gray-800 dark:text-white mb-8 flex items-center gap-3">
                        <Activity className="text-indigo-500" /> Carte de Mémoire (Grille 90)
                    </h4>
                    <div className="grid grid-cols-10 gap-2">
                        {heatmapData.map((m) => {
                            let bg = 'bg-slate-100 dark:bg-slate-700/50';
                            let text = 'text-slate-400';
                            if (m.regime === 'PERSISTANT') {
                                bg = 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30';
                                text = 'text-white';
                            } else if (m.regime === 'ANTI-PERSISTANT') {
                                bg = 'bg-emerald-500 text-white';
                                text = 'text-white';
                            }
                            return (
                                <div 
                                    key={m.number} 
                                    className={`aspect-square flex items-center justify-center rounded-xl text-[10px] font-black transition-all hover:scale-110 cursor-help ${bg} ${text}`}
                                    title={`Hurst: ${m.hurst} - Régime: ${m.regime}`}
                                >
                                    {m.number}
                                </div>
                            );
                        })}
                    </div>
                    <div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-700 flex justify-center gap-8">
                        <div className="flex items-center gap-2 text-[10px] font-black text-gray-400">
                            <span className="w-3 h-3 rounded bg-indigo-600"></span> PERSISTANT (Mémoire longue)
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-black text-gray-400">
                            <span className="w-3 h-3 rounded bg-emerald-500"></span> REVERSION (Mémoire courte)
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-black text-gray-400">
                            <span className="w-3 h-3 rounded bg-slate-200 dark:bg-slate-700"></span> ALÉATOIRE
                        </div>
                    </div>
                </div>

                {/* Top Hurst Analysis */}
                <div className="lg:col-span-4 space-y-6">
                    <div className="bg-indigo-600 text-white p-6 rounded-[2.5rem] shadow-xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-4 opacity-20 group-hover:rotate-12 transition-transform duration-500"><Brain size={48} /></div>
                        <h4 className="text-sm font-black uppercase mb-6 tracking-widest">Séquences Persistantes</h4>
                        <div className="space-y-4">
                            {metrics.slice(0, 5).map(m => (
                                <div key={m.number} className="flex items-center justify-between p-3 rounded-2xl bg-white/10 border border-white/10 hover:bg-white/20 transition-all">
                                    <div className="flex items-center gap-4">
                                        <NumberBall number={m.number} size="sm" />
                                        <span className="text-xs font-bold uppercase">N°{m.number}</span>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-sm font-black">{m.hurst}</div>
                                        <div className="text-[8px] font-black text-indigo-200">INDEX memoria</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="mt-6 p-4 bg-black/20 rounded-2xl">
                            <div className="flex items-center gap-2 text-[10px] font-bold text-indigo-100">
                                <Info size={12}/> Ces numéros maintiennent une direction stable sur 50 tirages.
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-gray-800 p-6 rounded-[2.5rem] shadow-xl border border-gray-100 dark:border-gray-700">
                        <h4 className="text-xs font-black text-gray-400 uppercase mb-6 flex items-center gap-2">
                             Distribution de Hurst
                        </h4>
                        <div className="h-48 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={metrics.slice(0, 15)} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.1} />
                                    <XAxis dataKey="number" hide />
                                    <YAxis domain={[0, 1]} tick={{fontSize: 9}} />
                                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', backgroundColor: '#1f2937', color: '#fff', fontSize: '10px' }} />
                                    <Bar dataKey="hurst" radius={[4,4,0,0]}>
                                        {metrics.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.hurst > 0.5 ? '#6366f1' : '#10b981'} />
                                        ))}
                                    </Bar>
                                    <ReferenceLine y={0.5} stroke="#94a3b8" strokeDasharray="3 3" />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                        <p className="text-[9px] text-gray-400 text-center italic mt-4">Graphique des 15 plus fortes anomalies de mémoire.</p>
                    </div>
                </div>
            </div>
        </div>
    );
};
