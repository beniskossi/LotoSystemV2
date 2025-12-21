import React, { useState, useEffect, useMemo } from 'react';
import { fetchStatistics, fetchNumberGaps, fetchResults } from '../../services/lotteryService';
import { calculateProbabilisticDeviation, calculateShannonEntropy, calculateChiSquare, calculateGiniCoefficient, calculateBenfordCompliance } from '../../services/mathService';
import type { NumberFrequency, EntropyMetric, ChiSquareMetric, DeviationMetric } from '../../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, LineChart, Line } from 'recharts';
import { StatsSkeleton } from '../skeletons/StatsSkeleton';
import { ProbabilityField } from '../ProbabilityField';
import { Waves, Scale, Fingerprint, Activity, BarChart2 } from 'lucide-react';

interface StatsTabProps {
  drawName: string;
}

export const StatsTab: React.FC<StatsTabProps> = ({ drawName }) => {
  const [stats, setStats] = useState<NumberFrequency[]>([]);
  const [entropy, setEntropy] = useState<EntropyMetric | null>(null);
  const [chiSquare, setChiSquare] = useState<ChiSquareMetric | null>(null);
  const [deviations, setDeviations] = useState<DeviationMetric[]>([]);
  const [gini, setGini] = useState<number>(0);
  const [benford, setBenford] = useState<{score: number, distribution: number[]} | null>(null);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<'gagnants' | 'machine' | 'all'>('gagnants');

  const probScores = useMemo(() => {
    const scores: Record<number, number> = {};
    deviations.forEach(d => {
        scores[d.number] = Math.min(100, Math.max(0, 50 + (d.deviation * 20)));
    });
    return scores;
  }, [deviations]);

  useEffect(() => {
    const load = async () => {
        setLoading(true);
        try {
            const { data: results } = await fetchResults(drawName);
            const statsData = await fetchStatistics(drawName, 'all_time', source);
            
            setStats(statsData);
            setEntropy(calculateShannonEntropy(results));
            setChiSquare(calculateChiSquare(
                statsData.reduce((acc, s) => ({ ...acc, [s.number]: s.count }), {}),
                results.length * 5
            ));
            
            const devData = calculateProbabilisticDeviation(results);
            setDeviations(devData.sort((a,b) => b.deviation - a.deviation));
            
            setGini(calculateGiniCoefficient(statsData.map(s => s.count)));
            const allNums = results.flatMap(r => r.gagnants);
            setBenford(calculateBenfordCompliance(allNums));

        } catch(e) { console.error(e); } finally { setLoading(false); }
    };
    load();
  }, [drawName, source]);

  if (loading) return <StatsSkeleton />;

  const benfordChartData = benford?.distribution.map((val, i) => ({
      digit: i,
      actual: parseFloat(val.toFixed(1)),
      theoretical: [0, 30.1, 17.6, 12.5, 9.7, 7.9, 6.7, 5.8, 5.1, 4.6][i]
  })).slice(1) || [];

  const getZColor = (z: number) => {
    if (z > 2) return '#ef4444';
    if (z > 1) return '#6366f1';
    return '#10b981';
  };

  return (
    <div className="space-y-10 animate-fade-in pb-12">
        {/* Résumé Analytique Premium */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-slate-900 text-white p-6 rounded-3xl border border-slate-800 shadow-2xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform"><Waves className="w-12 h-12" /></div>
                <div className="text-[9px] font-black text-indigo-400 uppercase tracking-widest mb-1">Index Entropie</div>
                <div className="text-3xl font-black">{entropy ? (entropy.normalized * 100).toFixed(1) : '0'}%</div>
                <div className="h-1 w-full bg-slate-800 rounded-full mt-3 overflow-hidden">
                    <div className="h-full bg-indigo-500" style={{ width: `${(entropy?.normalized || 0) * 100}%` }}></div>
                </div>
            </div>
            <div className="bg-slate-900 text-white p-6 rounded-3xl border border-slate-800 shadow-2xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform"><Scale className="w-12 h-12" /></div>
                <div className="text-[9px] font-black text-rose-400 uppercase tracking-widest mb-1">Divergence Chi²</div>
                <div className="text-3xl font-black">{chiSquare?.score.toFixed(1) || '0'}</div>
                <div className="flex items-center gap-2 mt-2">
                    <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded ${chiSquare?.isBiased ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                        {chiSquare?.isBiased ? 'Anomalie Détectée' : 'Signal Stable'}
                    </span>
                </div>
            </div>
            <div className="bg-slate-900 text-white p-6 rounded-3xl border border-slate-800 shadow-2xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform"><Activity className="w-12 h-12" /></div>
                <div className="text-[9px] font-black text-cyan-400 uppercase tracking-widest mb-1">Coeff. Gini</div>
                <div className="text-3xl font-black">{gini.toFixed(3)}</div>
                <p className="text-[8px] text-slate-500 mt-2 font-black uppercase tracking-tighter italic">Indice d'inégalité</p>
            </div>
            <div className="bg-slate-900 text-white p-6 rounded-3xl border border-slate-800 shadow-2xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform"><Fingerprint className="w-12 h-12" /></div>
                <div className="text-[9px] font-black text-emerald-400 uppercase tracking-widest mb-1">Conformité Benford</div>
                <div className="text-3xl font-black">{benford?.score.toFixed(1)}%</div>
                <div className="h-1 w-full bg-slate-800 rounded-full mt-3 overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: `${benford?.score || 0}%` }}></div>
                </div>
            </div>
        </div>

        <section>
            <div className="flex justify-between items-center mb-8 px-2">
                <div>
                    <h3 className="text-2xl font-black text-slate-800 dark:text-white tracking-tighter uppercase">Cartographie des Probabilités</h3>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Inférence basée sur le Z-Score de déviation</p>
                </div>
            </div>
            <ProbabilityField scores={probScores} />
        </section>

        <div className="grid lg:grid-cols-12 gap-8">
            {/* Z-SCORE FREQUENCY DEVIATION */}
            <section className="lg:col-span-8 bg-white dark:bg-gray-800 p-8 rounded-[3.5rem] border border-gray-100 dark:border-gray-700 shadow-xl relative group overflow-hidden">
                <div className="flex justify-between items-center mb-10">
                    <h3 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-3 uppercase tracking-tighter">
                        <BarChart2 className="text-indigo-600" /> Déviations Stochastiques (Z-Score)
                    </h3>
                    <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                        <button onClick={() => setSource('gagnants')} className={`px-4 py-1.5 text-[9px] font-black rounded-lg uppercase tracking-widest transition-all ${source === 'gagnants' ? 'bg-white shadow-md text-indigo-600' : 'text-slate-400'}`}>Winners</button>
                        <button onClick={() => setSource('machine')} className={`px-4 py-1.5 text-[9px] font-black rounded-lg uppercase tracking-widest transition-all ${source === 'machine' ? 'bg-white shadow-md text-indigo-600' : 'text-slate-400'}`}>Machine</button>
                    </div>
                </div>
                <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={deviations.slice(0, 20)}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.05} />
                            <XAxis dataKey="number" tick={{fontSize: 10, fontWeight: 'bold'}} axisLine={false} tickLine={false} />
                            <YAxis hide />
                            <Tooltip 
                                cursor={{ fill: 'rgba(99, 102, 241, 0.05)' }}
                                contentStyle={{ borderRadius: '16px', border: 'none', backgroundColor: '#0f172a', color: '#fff', fontSize: '11px' }} 
                            />
                            <Bar dataKey="deviation" radius={[10, 10, 0, 0]} animationDuration={1500}>
                                {deviations.slice(0, 20).map((entry, index) => (
                                    <Cell key={index} fill={getZColor(entry.deviation)} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                <p className="mt-6 text-[10px] text-slate-400 font-bold text-center leading-relaxed max-w-lg mx-auto italic uppercase">
                    Un Z-Score {" > "} 2.0 indique une anomalie statistique majeure (Surchauffe). Un score négatif indique un sur-retard (Froid).
                </p>
            </section>

            {/* BENFORD RADAR / LINE */}
            <section className="lg:col-span-4 bg-white dark:bg-gray-800 p-8 rounded-[3.5rem] border border-gray-100 dark:border-gray-700 shadow-xl">
                <h3 className="text-lg font-black text-slate-800 dark:text-white mb-8 flex items-center gap-3 uppercase tracking-tighter">
                    <Fingerprint className="text-emerald-500" /> Signature de Benford
                </h3>
                <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={benfordChartData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.05} />
                            <XAxis dataKey="digit" tick={{fontSize: 10, fontWeight: 'bold'}} axisLine={false} />
                            <YAxis hide domain={[0, 40]} />
                            <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', backgroundColor: '#0f172a', color: '#fff', fontSize: '10px' }} />
                            <Line type="monotone" dataKey="actual" stroke="#10b981" strokeWidth={4} dot={{ r: 5, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }} name="Réel" />
                            <Line type="step" dataKey="theoretical" stroke="#94a3b8" strokeDasharray="5 5" name="Loi" />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
                <div className="mt-8 p-5 bg-emerald-50 dark:bg-emerald-900/10 rounded-[2rem] border border-emerald-100 dark:border-emerald-800/50">
                    <p className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold leading-relaxed italic text-center">
                        Compare l'occurrence des premiers chiffres avec la distribution logarithmique naturelle.
                    </p>
                </div>
            </section>
        </div>

        {/* GRILLE DE FRÉQUENCE RÉELLE */}
        <section>
            <div className="flex items-center gap-3 mb-8 px-2">
                <div className="p-3 bg-indigo-600 rounded-2xl shadow-xl text-white"><Activity size={24}/></div>
                <h3 className="text-2xl font-black text-slate-800 dark:text-white tracking-tighter uppercase">Tableau de Bord des Sorties</h3>
            </div>
            
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-3 md:gap-4">
                {Array.from({ length: 90 }, (_, i) => i + 1).map(num => {
                    const stat = stats.find(s => s.number === num);
                    const count = stat ? stat.count : 0;
                    const max = Math.max(...stats.map(s => s.count), 1);
                    const intensity = count / max;

                    return (
                        <div 
                            key={num} 
                            className={`p-3 rounded-2xl border-2 flex flex-col items-center justify-center transition-all hover:scale-110 cursor-help group ${
                                intensity > 0.8 ? 'bg-indigo-600 border-indigo-400 text-white shadow-xl' : 
                                intensity > 0.5 ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-100 text-indigo-700' : 
                                'bg-white dark:bg-gray-800 border-slate-50 dark:border-slate-700 text-slate-400'
                            }`}
                        >
                            <span className="text-xs font-black mb-1">{num}</span>
                            <span className={`text-[9px] font-black uppercase tracking-tighter ${intensity > 0.8 ? 'text-indigo-200' : 'text-indigo-500'}`}>{count}x</span>
                        </div>
                    );
                })}
            </div>
        </section>
    </div>
  );
};
