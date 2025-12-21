import React, { useState, useEffect } from 'react';
import type { ForensicReport, ForensicEvidence, AlgoWeights, AdaptiveRules, PredictionFeedback } from '../types';
import { NumberBall } from './NumberBall';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { calculateCorrectionsFromForensics, saveAlgoWeights, saveAdaptiveRules, getAlgoWeights, getAdaptiveRules } from '../services/predictionEngine';
import { analyzePredictionError, type ImmediateLesson } from '../services/orchestrationService';
import { updatePredictionFeedback } from '../services/predictionHistoryService';
import { fetchResults } from '../services/lotteryService';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { useToast } from './ui/Toast';
import { ThumbsUp, ThumbsDown, Meh, CheckCircle2, MessageSquare, Send, BrainCircuit } from 'lucide-react';

interface PredictionForensicsProps {
    report: ForensicReport;
    onClose: () => void;
}

export const PredictionForensics: React.FC<PredictionForensicsProps> = ({ report, onClose }) => {
    const { showToast } = useToast();
    const [applying, setApplying] = useState(false);
    const [submittingFeedback, setSubmittingFeedback] = useState(false);
    const [feedbackSent, setFeedbackSent] = useState(false);
    const [userRating, setUserRating] = useState<PredictionFeedback['userRating'] | null>(null);
    const [userComment, setUserComment] = useState('');
    
    const [correctionPlan, setCorrectionPlan] = useState<{ newWeights: AlgoWeights, newRules: AdaptiveRules, reasoning: string[] } | null>(null);
    const [auditLessons, setAuditLessons] = useState<ImmediateLesson[]>([]);

    useEffect(() => {
        const loadOrchestrationAudit = async () => {
            const { data } = await fetchResults(report.drawName);
            const actualDraw = data.find(d => d.date === report.date);
            if (actualDraw) {
                const analysis = analyzePredictionError(report.drawName, actualDraw);
                setAuditLessons(analysis.auditLessons);
            }
        };
        loadOrchestrationAudit();
    }, [report]);

    const handlePrepareCorrection = () => {
        const currentWeights = getAlgoWeights(report.drawName);
        const currentRules = getAdaptiveRules(report.drawName);
        const plan = calculateCorrectionsFromForensics(currentWeights, currentRules, report);
        setCorrectionPlan(plan);
    };

    const handleApplyCorrection = async () => {
        if (!correctionPlan) return;
        setApplying(true);
        try {
            saveAlgoWeights(report.drawName, correctionPlan.newWeights);
            saveAdaptiveRules(report.drawName, correctionPlan.newRules);
            showToast("Leçons appliquées au Cerveau !", "success");
            setTimeout(onClose, 1500);
        } catch(e) {
            showToast("Erreur sauvegarde.", "error");
        } finally {
            setApplying(false);
        }
    };

    const handleSubmitFeedback = async () => {
        if (!report.predictionId || !userRating) return;
        setSubmittingFeedback(true);
        try {
            // 1. Mise à jour locale
            updatePredictionFeedback(report.predictionId, {
                keyLearning: userRating === 'Visionnaire' ? 'Résonance validée' : 'Décalage structurel',
                userRating,
                userComment
            });

            // 2. Appel asynchrone vers l'Edge Function pour l'apprentissage global
            if (isSupabaseConfigured()) {
                await supabase.functions.invoke('process-rlhf', {
                    body: {
                        predictionId: report.predictionId,
                        rating: userRating,
                        drawName: report.drawName,
                        actualHits: report.matches.filter(m => m.errorType === 'Hit').length
                    }
                });
            }

            setFeedbackSent(true);
            showToast("Feedback envoyé au Cloud IA.", "success");
        } catch (e) {
            showToast("Erreur de liaison Cloud.", "error");
        } finally {
            setSubmittingFeedback(false);
        }
    };
    
    const getBadgeColor = (type: ForensicEvidence['errorType']) => {
        switch(type) {
            case 'Hit': return 'bg-green-100 text-green-700 border-green-300';
            case 'Voisin': return 'bg-blue-100 text-blue-700 border-blue-300';
            case 'Miroir': return 'bg-purple-100 text-purple-700 border-purple-300';
            case 'Shadow': return 'bg-gray-100 text-gray-700 border-gray-300';
            default: return 'bg-red-50 text-red-400 border-red-100 opacity-70';
        }
    };

    const getConnectorStyle = (type: ForensicEvidence['errorType']) => {
        switch(type) {
            case 'Hit': return 'border-green-500 bg-green-500';
            case 'Voisin': return 'border-blue-400 border-dashed';
            case 'Miroir': return 'border-purple-400 border-dotted';
            case 'Shadow': return 'border-gray-400 border-double';
            default: return 'border-transparent';
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-slate-800 w-full max-w-4xl max-h-[90vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700">
                
                {/* Header */}
                <div className="p-6 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-2xl">🕵️‍♂️</span>
                            <h3 className="text-xl font-bold text-slate-800 dark:text-white">Autopsie Algorithmique</h3>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            Analyse forensique du tirage {report.drawName} ({report.date})
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition">✕</button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
                    
                    {/* Évaluation de l'Expert (Feedback Manuel) */}
                    <section className="bg-indigo-600 p-6 rounded-3xl shadow-xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:rotate-12 transition-transform duration-1000"><MessageSquare size={80} /></div>
                        <div className="relative z-10">
                            <h4 className="font-bold text-white text-lg mb-4 flex items-center gap-3">
                                <CheckCircle2 size={24} /> Évaluation de l'Expert (Reinforcement Learning)
                            </h4>
                            
                            {feedbackSent ? (
                                <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/20 text-center animate-fade-in">
                                    <p className="text-white font-bold flex items-center justify-center gap-2"><BrainCircuit /> Signal RL transmis au Nexus Cloud</p>
                                    <p className="text-indigo-100 text-[10px] mt-1 uppercase tracking-widest font-black">Apprentissage asynchrone activé</p>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    <div className="flex flex-wrap gap-4">
                                        {[
                                            { id: 'Visionnaire', icon: <ThumbsUp size={18}/>, color: 'bg-emerald-500' },
                                            { id: 'Standard', icon: <Meh size={18}/>, color: 'bg-amber-500' },
                                            { id: 'Incohérente', icon: <ThumbsDown size={18}/>, color: 'bg-red-500' }
                                        ].map((rate) => (
                                            <button 
                                                key={rate.id}
                                                onClick={() => setUserRating(rate.id as any)}
                                                className={`
                                                    px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-3 transition-all transform active:scale-95
                                                    ${userRating === rate.id 
                                                        ? `${rate.color} text-white shadow-xl ring-4 ring-white/20` 
                                                        : 'bg-white/10 text-white hover:bg-white/20'
                                                    }
                                                `}
                                            >
                                                {rate.icon} {rate.id}
                                            </button>
                                        ))}
                                    </div>
                                    
                                    <div className="flex gap-4">
                                        <input 
                                            type="text" 
                                            value={userComment}
                                            onChange={(e) => setUserComment(e.target.value)}
                                            placeholder="Note technique optionnelle pour l'IA..."
                                            className="flex-1 bg-black/20 border border-white/20 rounded-2xl p-4 text-sm text-white placeholder-white/40 outline-none focus:border-white/50 transition-all"
                                        />
                                        <button 
                                            onClick={handleSubmitFeedback}
                                            disabled={!userRating || submittingFeedback}
                                            className="px-6 bg-white text-indigo-600 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-indigo-50 transition-all disabled:opacity-50 flex items-center gap-2"
                                        >
                                            {submittingFeedback ? <span className="animate-spin">🌀</span> : <Send size={14} />} 
                                            {submittingFeedback ? 'TRANSMISSION...' : 'ENVOYER'}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* 1. SCÈNE DE CRIME (Visualisation Prediction vs Réalité) */}
                    <section>
                        <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-6 uppercase text-xs tracking-wider border-l-4 border-indigo-500 pl-2">
                            Comparaison Balistique (Prédit vs Réel)
                        </h4>
                        
                        <div className="space-y-4">
                            {report.matches.map((match, idx) => (
                                <div key={idx} className="flex items-center gap-4 group">
                                    <div className="w-16 flex flex-col items-center gap-1">
                                        <NumberBall number={match.predicted} size="md" />
                                        <span className="text-[10px] text-slate-400 font-mono">PRÉDIT</span>
                                    </div>

                                    <div className="flex-1 flex items-center justify-center relative h-10">
                                        {match.actual !== null ? (
                                            <>
                                                <div className={`flex-1 border-b-2 ${getConnectorStyle(match.errorType)} relative top-0`}></div>
                                                <span className={`absolute bg-white dark:bg-slate-800 px-3 py-1 rounded-full text-xs font-bold border ${getBadgeColor(match.errorType)} z-10`}>
                                                    {match.errorType} {match.delta !== 'Direct' && `(${match.delta})`}
                                                </span>
                                            </>
                                        ) : (
                                            <span className="text-xs text-slate-300 italic">Aucune correspondance</span>
                                        )}
                                    </div>

                                    <div className="w-16 flex flex-col items-center gap-1">
                                        {match.actual !== null ? (
                                            <NumberBall number={match.actual} size="md" />
                                        ) : (
                                            <div className="w-10 h-10 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-300">?</div>
                                        )}
                                        <span className="text-[10px] text-slate-400 font-mono">RÉEL</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    <div className="grid md:grid-cols-2 gap-8">
                        {/* 2. OCCASIONS MANQUÉES */}
                        <section className="bg-orange-50 dark:bg-orange-900/10 p-5 rounded-xl border border-orange-100 dark:border-orange-800">
                            <h4 className="font-bold text-orange-800 dark:text-orange-300 mb-4 flex items-center gap-2">
                                <span>⚠️</span> Signaux Ignorés
                            </h4>
                            {report.missedOpportunities.length > 0 ? (
                                <ul className="space-y-3">
                                    {report.missedOpportunities.map((miss, i) => (
                                        <li key={i} className="flex items-start gap-3 bg-white dark:bg-slate-800 p-3 rounded-lg shadow-sm border border-orange-200 dark:border-orange-900/50">
                                            <NumberBall number={miss.number} size="sm" />
                                            <span className="text-sm text-slate-600 dark:text-slate-300 font-medium leading-tight self-center">
                                                {miss.reason}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-sm text-orange-600 dark:text-orange-400 italic">Aucun signal fort n'a été manqué par les sous-systèmes.</p>
                            )}
                        </section>

                        {/* 3. PERFORMANCE DES ALGOS */}
                        <section className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                            <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-4">
                                Qui avait raison ? (Impact Réel)
                            </h4>
                            <div className="h-48">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={report.scoreDivergence} layout="vertical" margin={{ left: 20 }}>
                                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                                        <XAxis type="number" hide />
                                        <YAxis dataKey="algo" type="category" width={80} tick={{ fontSize: 10, fontWeight: 'bold' }} />
                                        <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '8px' }} />
                                        <Bar dataKey="impact" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={15} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </section>
                    </div>

                    {/* 5. FEEDBACK LOOP (ACTION CORRECTIVE) */}
                    <div className="bg-slate-900 text-white p-6 rounded-xl border border-indigo-500/50 shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-40 h-40 bg-indigo-500/20 rounded-full blur-2xl -mr-10 -mt-10"></div>
                        <div className="relative z-10">
                            <h4 className="font-bold text-lg mb-4 flex items-center gap-2">
                                <span className="text-2xl">🧠</span> Boucle d'Apprentissage (Ajustement des Poids)
                            </h4>
                            
                            {!correctionPlan ? (
                                <div className="text-center">
                                    <p className="text-sm text-indigo-200 mb-4">
                                        Transformez ces leçons en intelligence active. Le système va calculer les ajustements de poids basés sur ce rapport.
                                    </p>
                                    <button 
                                        onClick={handlePrepareCorrection}
                                        className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-lg transition transform active:scale-95 flex items-center justify-center gap-2 mx-auto w-full md:w-auto"
                                    >
                                        <span>⚙️</span> Calculer les Corrections Localement
                                    </button>
                                </div>
                            ) : (
                                <div className="animate-slide-up space-y-4">
                                    <div className="bg-black/30 p-4 rounded-lg border border-white/10 max-h-40 overflow-y-auto">
                                        <h5 className="text-xs font-bold text-indigo-300 uppercase mb-2">Plan d'action proposé :</h5>
                                        <ul className="space-y-1.5">
                                            {correctionPlan.reasoning.length > 0 ? correctionPlan.reasoning.map((reason, idx) => (
                                                <li key={idx} className="text-xs flex items-start gap-2">
                                                    <span className="text-green-400">➜</span> {reason}
                                                </li>
                                            )) : <li className="text-xs text-gray-400 italic">Aucun ajustement majeur requis.</li>}
                                        </ul>
                                    </div>
                                    <div className="flex gap-3">
                                        <button 
                                            onClick={() => setCorrectionPlan(null)}
                                            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-bold transition"
                                        >
                                            Annuler
                                        </button>
                                        <button 
                                            onClick={handleApplyCorrection}
                                            disabled={applying}
                                            className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-bold shadow-lg transition transform active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50"
                                        >
                                            {applying ? 'Enregistrement...' : '✅ Appliquer Localement'}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};
