import React, { useState, useEffect, useMemo } from 'react';
import { fetchStatistics, fetchNumberGaps, fetchNumberRegularity, fetchResults } from '../../services/lotteryService';
import { performClustering } from '../../services/mathService';
import { addToWatchlist, removeFromWatchlist, isInWatchlist } from '../../services/userPreferencesService';
import type { ClusterPoint, ClusterSummary, NumberRegularity } from '../../types';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import { NumberBall } from '../NumberBall';
import { useToast } from '../ui/Toast';
import { Brain, Star, Activity, Zap, TrendingUp, Info } from 'lucide-react';

interface ClusteringTabProps {
    drawName: string;
}

const CLUSTER_CONFIG: Record<string, ClusterSummary> = {
    'Sprinter': { type: 'Sprinter', count: 0, description: "Sorties fréquentes et récentes.", color: "#10b981", icon: "🚀" },
    'Marathonien': { type: 'Marathonien', count: 0, description: "Réguliers sur le long terme.", color: "#3b82f6", icon: "🏃" },
    'Dormeur': { type: 'Dormeur', count: 0, description: "Rares et absents depuis longtemps.", color: "#6366f1", icon: "💤" },
    'Neutre': { type: 'Neutre', count: 0, description: "Zone intermédiaire.", color: "#9ca3af", icon: "⚪" }
};

export const ClusteringTab: React.FC<ClusteringTabProps> = ({ drawName }) => {
    const { showToast } = useToast();
    const [points, setPoints] = useState<ClusterPoint[]>([]);
    const [summary, setSummary] = useState<ClusterSummary[]>([]);
    const [regularity, setRegularity] = useState<NumberRegularity[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedPoint, setSelectedPoint] = useState<ClusterPoint | null>(null);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                // Fix: Fetch actual history (DrawResult[]) as performClustering requires it for temporal weighting calculation
                const [gaps, regData, { data: history }] = await Promise.all([
                    fetchNumberGaps(drawName),
                    fetchNumberRegularity(drawName),
                    fetchResults(drawName)
                ]);
                
                const gapMap: Record<number, number> = {};
                gaps.forEach(g => gapMap[g.number] = g.gap);
                
                // Fix: Pass actual history (DrawResult[]) instead of freqMap (Record<number, number>) to resolve type mismatch on line 43
                const data = performClustering(history, gapMap);
                setPoints(data);
                setRegularity(regData);
                
                const counts = { ...CLUSTER_CONFIG };
                Object.keys(counts).forEach(k => counts[k].count = 0);
                data.forEach(p => { if (counts[p.cluster]) counts[p.cluster].count++; });
                setSummary(Object.values(counts));
            } catch (e) { console.error(e); } finally { setLoading(false); }
        };
        load();
    }, [drawName]);

    const bioInfo = useMemo(() => {
        if (!selectedPoint) return null;
        const reg = regularity.find(r => r.number === selectedPoint.number);
        const fatigue = Math.round((selectedPoint.x / (reg?.avgGap || 20)) * 100);
        return { ...reg, fatigue };
    }, [selectedPoint, regularity]);

    const handleToggleWatchlist = (num: number) => {
        if (isInWatchlist(num)) {
            removeFromWatchlist(num);
            showToast(`N°${num} retiré.`, "info");
        } else {
            if (addToWatchlist(num)) showToast(`N°${num} en surveillance !`, "success");
            else showToast("Limite atteinte.", "error");
        }
    };

    if (loading) return (
        <div className="flex flex-col items-center justify-center h-64 gap-4">
            <div className="animate-spin text-4xl">🧬</div>
            <p className="font-bold text-gray-500 animate-pulse text-sm font-mono uppercase tracking-widest">Séquençage des Profils...</p>
        </div>
    );

    return (
        <div className="space-y-8 animate-fade-in pb-20">
            <div className="bg-white dark:bg-gray-800 p-8 rounded-[2.5rem] shadow-sm border border-gray-100 dark:border-gray-700">
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <h3 className="text-xl font-black text-gray-800 dark:text-white flex items-center gap-3">
                             Segmentation Bio-Stochastique
                        </h3>
                        <p className="text-xs text-gray-400 mt-1 uppercase font-bold tracking-tighter opacity-60">Classification des comportements de sortie</p>
                    </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {summary.map(s => (
                        <div key={s.type} className="p-4 rounded-2xl border flex flex-col items-center text-center transition-all hover:shadow-md" style={{ borderColor: s.color + '30', backgroundColor: s.color + '05' }}>
                            <div className="text-2xl mb-2">{s.icon}</div>
                            <div className="font-black text-xs uppercase tracking-widest" style={{ color: s.color }}>{s.type}</div>
                            <div className="text-2xl font-black text-gray-800 dark:text-white mt-1">{s.count}</div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-6 rounded-[3rem] shadow-xl border border-gray-100 dark:border-gray-700 h-[500px] relative">
                    <div className="absolute top-4 right-8 flex gap-4 text-[9px] font-black uppercase text-gray-400">
                        <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Sprinters</div>
                        <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500"></span> Marathoniens</div>
                        <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-500"></span> Dormeurs</div>
                    </div>
                    <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart margin={{ top: 40, right: 20, bottom: 40, left: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" opacity={0.1} vertical={false} />
                            <XAxis type="number" dataKey="x" name="Retard" domain={[0, 'auto']} label={{ value: 'Retard Actuel', position: 'insideBottom', offset: -10, fontSize: 10, fill: '#94a3b8', fontWeight: 'bold' }} />
                            <YAxis type="number" dataKey="y" name="Fréquence" domain={[0, 'auto']} label={{ value: 'Fréquence', angle: -90, position: 'insideLeft', fontSize: 10, fill: '#94a3b8', fontWeight: 'bold' }} />
                            <Tooltip cursor={{ strokeDasharray: '3 3' }} content={() => null} />
                            <Scatter name="Numéros" data={points} onClick={(p) => setSelectedPoint(p)} className="cursor-pointer">
                                {points.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={CLUSTER_CONFIG[entry.cluster].color} stroke={selectedPoint?.number === entry.number ? '#fff' : 'none'} strokeWidth={3} className="transition-all duration-300 hover:scale-150" />
                                ))}
                            </Scatter>
                            <ReferenceLine x={0.3} stroke="#94a3b8" strokeDasharray="5 5" opacity={0.3} />
                            <ReferenceLine y={0.5} stroke="#94a3b8" strokeDasharray="5 5" opacity={0.3} />
                        </ScatterChart>
                    </ResponsiveContainer>
                </div>

                <div className="space-y-6">
                    {selectedPoint ? (
                        <div className="bg-slate-900 text-white rounded-[3rem] p-8 shadow-2xl border border-slate-700 animate-scale-in relative overflow-hidden group">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl"></div>
                            <div className="flex justify-between items-start mb-8 relative z-10">
                                <NumberBall number={selectedPoint.number} size="xl" />
                                <button onClick={() => handleToggleWatchlist(selectedPoint.number)} className={`p-4 rounded-2xl border transition-all ${isInWatchlist(selectedPoint.number) ? 'bg-indigo-600 border-indigo-400' : 'bg-slate-800 border-slate-700 hover:bg-slate-700'}`}>
                                    <Star size={24} className={isInWatchlist(selectedPoint.number) ? 'fill-white' : ''} />
                                </button>
                            </div>
                            <div className="space-y-6 relative z-10">
                                <div>
                                    <h4 className="text-3xl font-black mb-1">N° {selectedPoint.number}</h4>
                                    <span className="text-xs font-mono text-indigo-400 uppercase tracking-widest font-black">Profil {selectedPoint.cluster}</span>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700">
                                        <div className="text-[10px] text-slate-500 uppercase font-black mb-1">Retard</div>
                                        <div className="text-2xl font-black text-white">{Math.round(selectedPoint.x * 100)} <span className="text-xs text-slate-500 font-normal">t</span></div>
                                    </div>
                                    <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700">
                                        <div className="text-[10px] text-slate-500 uppercase font-black mb-1">Freq</div>
                                        <div className="text-2xl font-black text-white">{Math.round(selectedPoint.y * 100)} <span className="text-xs text-slate-500 font-normal">pts</span></div>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <div className="flex justify-between text-[10px] uppercase font-black text-slate-400">
                                        <span>Indice de Tension</span>
                                        <span className={bioInfo?.fatigue && bioInfo.fatigue > 80 ? 'text-red-400 animate-pulse' : 'text-emerald-400'}>{bioInfo?.fatigue}%</span>
                                    </div>
                                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                                        <div className={`h-full transition-all duration-1000 ${bioInfo?.fatigue && bioInfo.fatigue > 80 ? 'bg-red-500' : 'bg-indigo-500'}`} style={{ width: `${bioInfo?.fatigue || 0}%` }}></div>
                                    </div>
                                </div>
                                <div className="pt-4 border-t border-slate-800">
                                    <h5 className="text-[10px] font-black uppercase text-slate-500 mb-3 flex items-center gap-2"><Activity size={12}/> Métriques Bio</h5>
                                    <div className="space-y-1 text-xs text-slate-400">
                                        <div className="flex justify-between"><span>Gap Moyen</span><span className="text-white font-bold">{bioInfo?.avgGap}t</span></div>
                                        <div className="flex justify-between"><span>Stabilité (σ)</span><span className="text-white font-bold">±{bioInfo?.stdDev}</span></div>
                                        <div className="flex justify-between"><span>Séquence Gaps</span><span className="text-indigo-400 font-mono">{bioInfo?.lastGaps?.join(' ⁃ ') || '-'}</span></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center p-12 bg-gray-50 dark:bg-gray-800/50 rounded-[3rem] border-2 border-dashed border-gray-200 dark:border-gray-700 text-center text-gray-400">
                            <Brain size={48} className="mb-4 opacity-20" />
                            <p className="text-sm font-bold">Cliquez sur un point pour autopsier son profil.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
