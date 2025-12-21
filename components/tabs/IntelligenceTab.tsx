import React, { useState, useEffect } from 'react';
import { analyzeDrawLogic } from '../../services/geminiService';
import { generateNarrativeReport } from '../../services/narrativeService';
import { fetchResults, fetchStatistics } from '../../services/lotteryService';
import { calculateVolatility, calculateShannonEntropy, calculateChiSquare, calculateFractalIndex } from '../../services/mathService';
import type { GeminiReasoning, NarrativeReport } from '../../types';
import { NumberBall } from '../NumberBall';
import { useToast } from '../ui/Toast';
import { SafeMarkdown } from '../ui/SafeMarkdown';
import { Brain, Sparkles, AlertCircle, TrendingUp, ShieldCheck, Activity, Terminal } from 'lucide-react';

interface IntelligenceTabProps {
    drawName: string;
}

export const IntelligenceTab: React.FC<IntelligenceTabProps> = ({ drawName }) => {
    const { showToast } = useToast();
    const [analysis, setAnalysis] = useState<GeminiReasoning | null>(null);
    const [narrative, setNarrative] = useState<NarrativeReport | null>(null);
    const [loading, setLoading] = useState(false);
    const [contextMetrics, setContextMetrics] = useState<{ volatility: number, entropy: number } | null>(null);

    const handleRunAnalysis = async () => {
        setLoading(true);
        try {
            const { data: history } = await fetchResults(drawName);
            if (history.length < 15) {
                showToast("Pas assez d'historique (Min 15 requis).", "error");
                setLoading(false);
                return;
            }

            const stats = await fetchStatistics(drawName, 'all_time');
            const freqMap: Record<number, number> = {};
            stats.forEach(s => freqMap[s.number] = s.count);

            const vol = calculateVolatility(history);
            const ent = calculateShannonEntropy(history);
            const chi = calculateChiSquare(freqMap, history.length * 5);
            const hurst = calculateFractalIndex(history);

            // Protection NaN
            const safeVolatility = isNaN(vol.score) ? 50 : vol.score;
            const safeEntropy = isNaN(ent.normalized) ? 0.95 : ent.normalized;

            setContextMetrics({ volatility: safeVolatility, entropy: safeEntropy });

            const [reasoning, story] = await Promise.all([
                analyzeDrawLogic(drawName, history),
                generateNarrativeReport(drawName, history, ent, chi, hurst)
            ]);

            if (reasoning) {
                // S'assurer que suggestedFocus est toujours un tableau
                const safeReasoning = {
                    ...reasoning,
                    suggestedFocus: Array.isArray(reasoning.suggestedFocus) ? reasoning.suggestedFocus : []
                };
                setAnalysis(safeReasoning);
            }
            if (story) setNarrative(story);
            
            showToast("Inférence terminée.", "success");
        } catch (e: any) {
            console.error("Inference Tab Error:", e);
            showToast(`Anomalie : ${e.message || "Échec de l'inférence"}`, "error");
        } finally {
            setLoading(false);
        }
    };

    const getScoreColor = (score: number) => {
        const s = isNaN(score) ? 50 : score;
        if (s >= 70) return "text-green-500 drop-shadow-[0_0_10px_rgba(34,197,94,0.6)]";
        if (s >= 40) return "text-yellow-500 drop-shadow-[0_0_10px_rgba(234,179,8,0.6)]";
        return "text-red-500 drop-shadow-[0_0_10px_rgba(239,68,68,0.6)]";
    };

    return (
        <div className="space-y-8 animate-fade-in pb-12">
            <div className="bg-gradient-to-br from-slate-900 to-black text-white p-8 rounded-[3rem] shadow-2xl relative overflow-hidden border border-slate-800">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[120px] -mr-32 -mt-32"></div>
                
                <div className="relative z-10 flex flex-col lg:flex-row justify-between items-center gap-8">
                    <div>
                        <div className="flex items-center gap-3 mb-4">
                            <Terminal size={20} className="text-indigo-400" />
                            <h3 className="text-xl font-mono font-bold tracking-tighter text-white uppercase">Inference Engine v2.9</h3>
                        </div>
                        <h2 className="text-4xl font-black text-white tracking-tight leading-none mb-4">Architecture Cognitive <span className="text-indigo-500">Gemini 3</span></h2>
                        <p className="text-slate-400 max-w-xl text-xs font-mono border-l-2 border-indigo-500 pl-4 leading-relaxed">
                            Ce module fusionne les sorties stochastiques du backend avec le raisonnement logique de l'IA pour générer une stratégie narrative cohérente.
                        </p>
                    </div>
                    <button 
                        onClick={handleRunAnalysis} 
                        disabled={loading}
                        className="group relative px-8 py-5 bg-indigo-600 text-white font-black rounded-2xl shadow-xl hover:bg-indigo-500 transition-all transform active:scale-95 disabled:opacity-50 font-mono text-sm tracking-widest"
                    >
                        <span className="flex items-center gap-3">
                            {loading ? (
                                <>
                                    <Sparkles className="animate-spin" size={18} />
                                    CALCUL DU CONSENSUS...
                                </>
                            ) : (
                                <>
                                    <Brain size={18} />
                                    LANCER L'ORACLE
                                </>
                            )}
                        </span>
                    </button>
                </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-8">
                {/* Story & Narrative (Left) */}
                <div className="lg:col-span-7 space-y-6">
                    {narrative && (
                        <div className="bg-white dark:bg-gray-800 p-8 rounded-[3rem] shadow-xl border border-gray-100 dark:border-gray-700 animate-slide-up">
                            <h4 className="text-xs font-black text-indigo-500 uppercase tracking-[0.3em] mb-6 flex items-center gap-2">
                                <Sparkles size={14}/> Rapport Narratif de l'Oracle
                            </h4>
                            <div className="space-y-6">
                                <div className="p-5 bg-slate-50 dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800">
                                    <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed italic font-medium">"{narrative.summary}"</p>
                                </div>
                                <div className="grid md:grid-cols-2 gap-4">
                                    <div className="p-4 bg-emerald-50 dark:bg-emerald-900/10 rounded-2xl border border-emerald-100 dark:border-emerald-800">
                                        <div className="text-[10px] font-black text-emerald-600 uppercase mb-2">Verdict Technique</div>
                                        <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">{narrative.technicalVerdict}</p>
                                    </div>
                                    <div className="p-4 bg-orange-50 dark:bg-orange-900/10 rounded-2xl border border-orange-100 dark:border-orange-800">
                                        <div className="text-[10px] font-black text-orange-600 uppercase mb-2">Evaluation du Risque</div>
                                        <p className="text-xs font-bold text-orange-800 dark:text-orange-300">{narrative.riskAssessment}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {analysis && (
                        <div className="bg-slate-900 text-white p-8 rounded-[3rem] shadow-2xl border border-slate-800">
                            <h4 className="text-xs font-black text-indigo-400 uppercase tracking-widest mb-6 flex items-center gap-2 font-mono">
                                <span>📜</span> Trace du Raisonnement
                            </h4>
                            <SafeMarkdown text={analysis.logicalAnalysis} className="text-sm font-mono text-slate-400 leading-relaxed" />
                        </div>
                    )}
                </div>

                {/* Metrics & Cibles (Right) */}
                <div className="lg:col-span-5 space-y-6">
                    {analysis && (
                        <div className="bg-white dark:bg-gray-800 p-8 rounded-[3rem] shadow-xl border border-gray-100 dark:border-gray-700 flex flex-col items-center text-center">
                            <h4 className="text-gray-500 text-[10px] font-black uppercase tracking-widest mb-8">Confidence Index</h4>
                            <div className="relative w-40 h-40 mb-8">
                                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                                    <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="8" className="text-gray-100 dark:text-gray-700" />
                                    <circle 
                                        cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="8" 
                                        strokeDasharray={251.2} strokeDashoffset={251.2 - ((isNaN(analysis.intuitionScore) ? 50 : analysis.intuitionScore) / 100) * 251.2} 
                                        strokeLinecap="round" className={`transition-all duration-1000 ${getScoreColor(analysis.intuitionScore)}`} 
                                    />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <span className="text-4xl font-black text-gray-800 dark:text-white">{isNaN(analysis.intuitionScore) ? '50' : analysis.intuitionScore}%</span>
                                </div>
                            </div>
                            <div className="w-full space-y-4">
                                <h5 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center justify-center gap-2">
                                    <TrendingUp size={12}/> Attracteurs Recommandés
                                </h5>
                                <div className="flex justify-center gap-3">
                                    {analysis.suggestedFocus?.length > 0 ? analysis.suggestedFocus.map(n => <NumberBall key={n} number={n} size="md" />) : <span className="text-xs text-gray-400">Aucune cible isolée</span>}
                                </div>
                            </div>
                        </div>
                    )}

                    {contextMetrics && (
                        <div className="bg-indigo-600 text-white p-8 rounded-[3rem] shadow-xl flex flex-col gap-6">
                            <div className="flex justify-between items-center">
                                <span className="text-[10px] font-black uppercase tracking-widest opacity-70">Rapport Signal/Bruit</span>
                                <ShieldCheck size={20} className="text-indigo-200" />
                            </div>
                            <div className="space-y-4">
                                <div className="flex justify-between items-end">
                                    <span className="text-xs font-bold">Cohérence Entropique</span>
                                    <span className="text-2xl font-black">{Math.round((1 - (isNaN(contextMetrics.entropy) ? 0.95 : contextMetrics.entropy)) * 100)}%</span>
                                </div>
                                <div className="h-2 bg-black/20 rounded-full overflow-hidden">
                                    <div className="h-full bg-indigo-300 transition-all duration-1000" style={{ width: `${(1 - (isNaN(contextMetrics.entropy) ? 0.95 : contextMetrics.entropy)) * 100}%` }}></div>
                                </div>
                            </div>
                            <p className="text-[10px] italic opacity-60 leading-relaxed">
                                "Un signal supérieur à 60% indique une structure exploitable. Un signal bas favorise le hasard pur."
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
