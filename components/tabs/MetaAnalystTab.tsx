import React, { useState, useEffect } from 'react';
import { generatePlatinumPrediction, savePlatinumHistory } from '../../services/metaAnalystService';
import type { PlatinumResult } from '../../types';
import { NumberBall } from '../NumberBall';
import { useToast } from '../ui/Toast';
import { 
    Brain, ShieldCheck, Activity, Target, 
    Cpu, TrendingUp, Info, Layers, 
    Zap, Sparkles, RefreshCw
} from 'lucide-react';

interface MetaAnalystTabProps {
    drawName: string;
}

export const MetaAnalystTab: React.FC<MetaAnalystTabProps> = ({ drawName }) => {
    const { showToast } = useToast();
    const [result, setResult] = useState<PlatinumResult | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        runMetaAnalysis();
    }, [drawName]);

    const runMetaAnalysis = async () => {
        setLoading(true);
        try {
            const data = await generatePlatinumPrediction(drawName);
            setResult(data);
            savePlatinumHistory(data);
            showToast("Fusion Platinum v5.0 stabilisée.", "success");
        } catch (e: any) {
            showToast(e.message || "Erreur de fusion Platinum", "error");
        } finally {
            setLoading(false);
        }
    };

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[400px] gap-8 bg-slate-900/50 rounded-[2.5rem] md:rounded-[4rem] border-2 border-dashed border-indigo-500/20 p-6">
            <div className="relative">
                <div className="w-20 h-20 md:w-32 md:h-32 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
                <Brain className="absolute inset-0 m-auto text-indigo-400 w-8 h-8 md:w-10 md:h-10 animate-pulse" />
            </div>
            <div className="text-center">
                <p className="text-indigo-400 font-black uppercase tracking-[0.2em] md:tracking-[0.4em] animate-pulse text-xs md:text-base">Fusion Multidimensionnelle...</p>
                <p className="text-slate-500 text-[9px] md:text-[10px] mt-4 font-mono uppercase">Analyse des vecteurs de résonance Jaccard</p>
            </div>
        </div>
    );

    if (!result) return null;

    return (
        <div className="space-y-6 md:space-y-10 animate-fade-in pb-16">
            {/* Header / Hero Section */}
            <div className="bg-slate-950 p-6 md:p-14 rounded-[2.5rem] md:rounded-[4rem] shadow-2xl border border-white/10 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-64 h-64 md:w-96 md:h-96 bg-indigo-600/10 rounded-full blur-[80px] md:blur-[120px] group-hover:bg-indigo-600/20 transition-all duration-1000"></div>
                <div className="relative z-10">
                    <div className="flex flex-wrap items-center gap-3 md:gap-4 mb-6 md:mb-8">
                        <div className="px-3 py-1 bg-indigo-500/20 text-indigo-400 text-[8px] md:text-[10px] font-black uppercase tracking-widest rounded-full border border-indigo-500/30">
                            Platinum Engine v6.2
                        </div>
                        <div className="flex items-center gap-1 text-emerald-400 text-[8px] md:text-[10px] font-black uppercase">
                            <ShieldCheck size={12}/> Intégrité Validée
                        </div>
                    </div>
                    <h2 className="text-3xl md:text-7xl font-black text-white tracking-tighter mb-4 md:mb-6 leading-tight">
                        Vecteurs <span className="text-indigo-500">Platinum</span>
                    </h2>
                    <p className="text-slate-400 text-sm md:text-lg italic max-w-4xl leading-relaxed border-l-4 border-indigo-600 pl-4 md:pl-6 font-medium">
                        "{result.analysis}"
                    </p>
                </div>
            </div>

            {/* Main Content Grid */}
            <div className="grid lg:grid-cols-12 gap-6 md:gap-8">
                {/* Vectors List (Left) */}
                <div className="lg:col-span-8 space-y-4 md:space-y-6">
                    <h3 className="text-xl md:text-2xl font-black flex items-center gap-3 px-2 text-slate-800 dark:text-white uppercase tracking-tight">
                        <Layers className="text-indigo-500 w-5 h-5 md:w-6 md:h-6" /> Résonance Distribuée
                    </h3>
                    
                    <div className="grid gap-4 md:gap-6">
                        {result.combinations.map((combo, idx) => (
                            <div key={idx} className="bg-white dark:bg-gray-800 p-5 md:p-8 rounded-[2rem] md:rounded-[3rem] shadow-xl border border-slate-100 dark:border-slate-700 flex flex-col md:flex-row items-center justify-between gap-6 group hover:border-indigo-500 transition-all">
                                <div className="flex items-center gap-4 md:gap-6 w-full md:w-auto">
                                    <div className="w-10 h-10 md:w-14 md:h-14 bg-slate-900 rounded-xl md:rounded-2xl flex items-center justify-center font-black text-xs md:text-base text-indigo-400 shadow-inner group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                                        {idx + 1}
                                    </div>
                                    <div className="flex gap-1.5 md:gap-3 overflow-x-auto scrollbar-hide flex-1 justify-center md:justify-start">
                                        {combo.numbers.map(n => <NumberBall key={n} number={n} size="sm" />)}
                                    </div>
                                </div>
                                <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center w-full md:w-auto md:text-right md:min-w-[150px] border-t md:border-t-0 pt-4 md:pt-0 border-slate-100 dark:border-slate-700">
                                    <div className="flex flex-col md:items-end">
                                        <div className="text-[8px] md:text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-0.5 flex items-center gap-1.5">
                                            <Sparkles size={10}/> {combo.tags[0]}
                                        </div>
                                        <div className="text-[9px] md:text-[11px] text-slate-400 font-bold italic">{combo.tags[1]}</div>
                                    </div>
                                    <div className="md:mt-2 text-[9px] font-black text-slate-300 uppercase bg-slate-900/5 px-2 py-1 rounded-lg">Score: {combo.score}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Tactical Stats (Right) */}
                <div className="lg:col-span-4 space-y-6">
                    <div className="bg-slate-900 p-6 md:p-8 rounded-[2.5rem] md:rounded-[3rem] shadow-2xl text-white border border-slate-800 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-5"><Zap size={40} className="text-indigo-400" /></div>
                        <h4 className="font-black text-[10px] md:text-xs uppercase tracking-widest text-indigo-400 mb-6 md:mb-8 flex items-center gap-2">
                            <Target size={16}/> Unités de Tension Master
                        </h4>
                        <div className="grid grid-cols-2 gap-3 md:gap-4">
                            {result.kingNumbers.map(k => (
                                <div key={k.number} className="bg-white/5 p-4 md:p-5 rounded-2xl md:rounded-3xl border border-white/5 flex flex-col items-center gap-2 group hover:bg-white/10 transition-colors">
                                    <NumberBall number={k.number} size="sm" />
                                    <div className="text-lg md:text-xl font-black">{k.count}x</div>
                                    <div className="text-[7px] md:text-[8px] text-slate-500 uppercase font-black tracking-tighter">Distribution</div>
                                </div>
                            ))}
                        </div>
                        <button onClick={runMetaAnalysis} className="w-full mt-8 md:mt-10 py-4 md:py-5 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl md:rounded-2xl transition shadow-xl flex items-center justify-center gap-3 uppercase text-[9px] md:text-[10px] tracking-widest active:scale-95">
                            <RefreshCw size={12}/> Recalibrer la Fusion
                        </button>
                    </div>

                    <div className="bg-indigo-50 dark:bg-indigo-900/20 p-6 md:p-8 rounded-[2rem] md:rounded-[3rem] border border-indigo-100 dark:border-indigo-800">
                        <h4 className="font-black text-indigo-800 dark:text-indigo-300 text-xs md:text-sm mb-3 md:mb-4 flex items-center gap-2">
                            <Info size={14}/> Note de l'Expert
                        </h4>
                        <p className="text-[10px] md:text-xs text-indigo-700/80 dark:text-indigo-300/80 leading-relaxed font-bold italic">
                            Les vecteurs Platinum sont générés par un algorithme de recuit simulé optimisant la distribution sur les isoclines de Gauss. Privilégiez les profils Alpha-Sync pour les tirages stables.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};
