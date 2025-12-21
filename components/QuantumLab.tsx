import React, { useState, useEffect, useRef, useMemo } from 'react';
import { fetchResults } from '../services/lotteryService';
import { ALL_DRAWS } from '../constants';
import { calculateShannonEntropy, calculateChiSquare, runQuantumMonteCarlo, calculateFractalIndex, calculateCorrelationMatrix } from '../services/mathService';
import { ResponsiveContainer, Radar, RadarChart, PolarGrid, PolarAngleAxis, Tooltip, BarChart, Bar, XAxis, Cell } from 'recharts';
import { NumberBall } from './NumberBall';
import { Atom, Activity, Zap, Binary, TrendingUp, Waves, Network, Radio } from 'lucide-react';

export const QuantumLab: React.FC = () => {
    const isMounted = useRef(true);
    const [loading, setLoading] = useState(true);
    const [progress, setProgress] = useState(0);
    const [globalMatrix, setGlobalMatrix] = useState<Record<number, number>>({});
    const [dayBias, setDayBias] = useState<{day: string, avgSum: number}[]>([]);
    const [globalEntropy, setGlobalEntropy] = useState<number>(0);
    const [fractality, setFractality] = useState(0);
    const [resonanceMap, setResonanceMap] = useState<Record<number, number>>({});

    useEffect(() => {
        isMounted.current = true;
        runGlobalAnalysis();
        return () => { isMounted.current = false; };
    }, []);

    const runGlobalAnalysis = async () => {
        setLoading(true);
        const matrix: Record<number, number> = {};
        const resonance: Record<number, number> = {};
        const daySums: Record<string, { totalSum: number, count: number }> = {};
        const allFetchedResults: any[] = [];

        const SAMPLE_DEPTH = 35;
        const TOTAL_STEPS = ALL_DRAWS.length;

        for (let i = 0; i < TOTAL_STEPS; i++) {
            if (!isMounted.current) return;
            const drawDef = ALL_DRAWS[i];
            try {
                const { data } = await fetchResults(drawDef.name);
                const subset = data.slice(0, SAMPLE_DEPTH);
                subset.forEach(draw => {
                    allFetchedResults.push(draw);
                    const sum = draw.gagnants.reduce<number>((a, b) => a + b, 0);
                    draw.gagnants.forEach(n => { 
                        matrix[n] = (matrix[n] || 0) + 1;
                    });
                    const day = drawDef.day;
                    if (!daySums[day]) daySums[day] = { totalSum: 0, count: 0 };
                    daySums[day].totalSum += sum;
                    daySums[day].count++;
                });
            } catch (e) { }
            setProgress(Math.round(((i + 1) / TOTAL_STEPS) * 100));
            await new Promise(r => setTimeout(r, 10));
        }

        if (!isMounted.current) return;

        const entropyResult = calculateShannonEntropy(allFetchedResults);
        const hurst = calculateFractalIndex(allFetchedResults);

        const daysOrder = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
        const formattedDayBias = daysOrder.map(day => {
            const dayData = daySums[day];
            return { day: day.substring(0, 3), avgSum: dayData && dayData.count > 0 ? Math.round(dayData.totalSum / dayData.count) : 0 };
        });

        // Top résonance globale
        const sortedMatrix = Object.entries(matrix).sort((a,b) => b[1] - a[1]);
        const resMap: Record<number, number> = {};
        sortedMatrix.slice(0, 10).forEach(([n, c]) => resMap[Number(n)] = c);

        setGlobalMatrix(matrix);
        setDayBias(formattedDayBias);
        setGlobalEntropy(Math.round(entropyResult.normalized * 100));
        setFractality(hurst);
        setResonanceMap(resMap);
        setLoading(false);
    };

    const maxFreq = useMemo(() => {
        const values = Object.values(globalMatrix) as number[];
        return Math.max(...(values.length > 0 ? values : [1]));
    }, [globalMatrix]);

    const getHeatColor = (count: number, max: number) => {
        const ratio = count / max;
        if (ratio > 0.8) return 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/50 scale-105';
        if (ratio > 0.5) return 'bg-indigo-800 text-indigo-100';
        if (ratio > 0.3) return 'bg-slate-800 text-slate-400';
        return 'bg-slate-900/40 text-slate-700 opacity-40';
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-10 animate-fade-in bg-slate-950 p-12 rounded-[3.5rem] border border-indigo-500/20 shadow-2xl">
                <div className="relative w-48 h-48 flex items-center justify-center">
                    <div className="absolute inset-0 border-4 border-indigo-900/20 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-t-indigo-500 border-r-purple-500 rounded-full animate-spin"></div>
                    <Atom className="w-20 h-20 text-indigo-400 animate-pulse" />
                </div>
                <div className="text-center">
                    <h2 className="text-3xl font-black text-white tracking-widest uppercase mb-4">Initialisation Nexus Lab</h2>
                    <p className="text-indigo-400 font-mono text-sm uppercase tracking-[0.4em] animate-pulse">Séquençage Global ({progress}%)</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-fade-in pb-16">
            <div className="bg-slate-900 border border-slate-700 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-indigo-500/5 rounded-full blur-[140px] -mr-32 -mt-32"></div>
                <div className="relative z-10 flex flex-col lg:flex-row justify-between items-center gap-12">
                    <div className="flex-1">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-indigo-500/10 text-indigo-400 text-[10px] font-black uppercase tracking-widest rounded-full border border-indigo-500/20 mb-8">
                            <Activity className="w-4 h-4" /> Nexus Intelligence Engine v6.9
                        </div>
                        <h2 className="text-4xl md:text-6xl font-black text-white tracking-tighter leading-none">
                            Quantum <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Analysis Hub</span>
                        </h2>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-6">
                        <div className="bg-slate-950/80 backdrop-blur-xl p-6 rounded-3xl border border-slate-800 text-center min-w-[160px] shadow-2xl">
                            <div className="text-[10px] text-slate-500 uppercase font-black tracking-widest mb-2">Entropie</div>
                            <div className="text-4xl text-indigo-400 font-mono font-black">{globalEntropy}%</div>
                        </div>
                        <div className="bg-slate-950/80 backdrop-blur-xl p-6 rounded-3xl border border-slate-800 text-center min-w-[160px] shadow-2xl">
                            <div className="text-[10px] text-slate-500 uppercase font-black tracking-widest mb-2">Hurst Index</div>
                            <div className="text-4xl text-emerald-400 font-mono font-black">{fractality.toFixed(2)}</div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-8">
                <div className="lg:col-span-8 bg-slate-900 border border-slate-700 p-8 rounded-[2.5rem] shadow-xl relative group overflow-hidden">
                    <h3 className="text-xl font-black text-white flex items-center gap-4 mb-10">
                        <Binary className="text-indigo-500" /> Matrice de Densité Globale (90p)
                    </h3>
                    <div className="grid grid-cols-10 gap-2">
                        {Array.from({ length: 90 }, (_, i) => i + 1).map(num => (
                            <div key={num} className={`aspect-square flex items-center justify-center rounded-xl text-[10px] font-black transition-all border border-white/5 ${getHeatColor(globalMatrix[num] || 0, maxFreq)}`}>
                                {num}
                            </div>
                        ))}
                    </div>
                </div>

                <div className="lg:col-span-4 bg-slate-900 border border-slate-700 p-8 rounded-[2.5rem] shadow-xl flex flex-col items-center">
                    <h3 className="text-sm font-black text-white mb-8 flex items-center gap-3 uppercase tracking-widest">
                        <Waves className="w-5 h-5 text-indigo-400" /> Pulse Temporel
                    </h3>
                    <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <RadarChart cx="50%" cy="50%" outerRadius="80%" data={dayBias}>
                                <PolarGrid stroke="#334155" />
                                <PolarAngleAxis dataKey="day" tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'black' }} />
                                <Radar name="Σ" dataKey="avgSum" stroke="#6366f1" strokeWidth={3} fill="#6366f1" fillOpacity={0.6} />
                                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '16px', color: '#fff' }} />
                            </RadarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
            
            <div className="bg-slate-900 border border-slate-700 p-8 rounded-[3rem] shadow-2xl relative overflow-hidden">
                <h3 className="text-xl font-black text-white flex items-center gap-4 mb-10">
                    <Network className="text-purple-500" /> Top Résonance Multi-Flux
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
                    {Object.entries(resonanceMap).map(([num, count], idx) => (
                        <div key={num} className="bg-slate-950 p-6 rounded-3xl border border-white/5 flex flex-col items-center gap-4 hover:border-indigo-500 transition-all">
                            <div className="text-[9px] font-black text-slate-600 uppercase">Vecteur #{idx+1}</div>
                            <NumberBall number={Number(num)} size="lg" />
                            <div className="text-center">
                                <div className="text-2xl font-black text-white font-mono">{count}</div>
                                <div className="text-[8px] font-black text-indigo-500 uppercase tracking-widest">Occurrences</div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
