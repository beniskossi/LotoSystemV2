import React, { useState, useEffect } from 'react';
import { getPredictionHistory, clearPredictionHistory, syncPredictionsFromCloud } from '../services/predictionHistoryService';
import { fetchResults } from '../services/lotteryService';
import { performForensicAnalysis } from '../services/postPredictionAnalysisService';
import type { PredictionHistoryItem, DrawResult, ForensicReport } from '../types';
import { NumberBall } from './NumberBall';
import { Trash2, History, TrendingUp, Calendar, Microscope, Cloud, RefreshCw } from 'lucide-react';
import { useToast } from './ui/Toast';
import { PredictionForensics } from './PredictionForensics';

interface PredictionHistoryProps {
    drawName: string;
}

export const PredictionHistory: React.FC<PredictionHistoryProps> = ({ drawName }) => {
    const { showToast } = useToast();
    const [history, setHistory] = useState<PredictionHistoryItem[]>([]);
    const [results, setResults] = useState<DrawResult[]>([]);
    const [loading, setLoading] = useState(true);
    const [syncing, setSyncing] = useState(false);
    const [forensicReport, setForensicReport] = useState<ForensicReport | null>(null);

    useEffect(() => {
        loadData();
    }, [drawName]);

    const loadData = async () => {
        setLoading(true);
        try {
            const hist = getPredictionHistory(drawName);
            const { data: res } = await fetchResults(drawName);
            setHistory(hist);
            setResults(res);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const handleClear = () => {
        if (window.confirm("Voulez-vous vraiment effacer l'historique des predictions pour ce jeu ?")) {
            clearPredictionHistory(drawName);
            setHistory([]);
            showToast("Historique efface.", "info");
        }
    };

    const handleSyncFromCloud = async () => {
        setSyncing(true);
        try {
            const count = await syncPredictionsFromCloud(drawName);
            if (count > 0) {
                showToast(`${count} nouvelles predictions synchronisees`, "success");
                await loadData();
            } else {
                showToast("Deja a jour", "info");
            }
        } catch (e) {
            showToast("Erreur de synchronisation", "error");
        } finally {
            setSyncing(false);
        }
    };

    const getResultForDate = (date: string) => {
        return results.find(r => r.date === date);
    };

    const handleOpenAudit = async (result: DrawResult, predictionItem: PredictionHistoryItem) => {
        const report = await performForensicAnalysis(
            drawName, 
            result.date, 
            predictionItem.prediction.suggestedNumbers, 
            result.gagnants,
            predictionItem.prediction.breakdown
        );
        setForensicReport(report);
    };

    if (loading) return (
        <div className="space-y-4 p-4">
            {[1, 2, 3].map(i => (
                <div key={i} className="h-32 bg-gray-100 dark:bg-gray-700/50 rounded-3xl animate-pulse"></div>
            ))}
        </div>
    );

    if (history.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center p-16 text-center text-gray-400">
                <div className="w-20 h-20 bg-gray-50 dark:bg-gray-900 rounded-full flex items-center justify-center mb-6">
                    <History className="w-10 h-10 opacity-20" />
                </div>
                <h3 className="text-xl font-bold text-gray-800 dark:text-gray-200">Journal vide</h3>
                <p className="max-w-xs mt-2 text-sm">Générez des prédictions via l'Oracle pour commencer à alimenter votre historique de performance.</p>
            </div>
        );
    }

    // Calcul performance globale
    const totalPredictions = history.length;
    let totalHits = 0;
    history.forEach(item => {
        const dateStr = new Date(item.timestamp).toLocaleDateString('fr-FR');
        const res = getResultForDate(dateStr);
        if (res) {
            const hits = item.prediction.suggestedNumbers.filter(n => res.gagnants.includes(n)).length;
            totalHits += hits;
        }
    });
    const avgHits = totalPredictions > 0 ? (totalHits / totalPredictions).toFixed(2) : "0.00";

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 px-2">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl text-indigo-600 shadow-inner">
                        <TrendingUp size={24} />
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-gray-800 dark:text-white leading-none">Analyse de Performance</h3>
                        <div className="flex items-center gap-2 mt-2">
                             <span className="text-[10px] font-black bg-indigo-500 text-white px-2 py-0.5 rounded-full uppercase tracking-widest">Global</span>
                             <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">Moyenne: <span className="text-indigo-500">{avgHits}</span> touches / tirage</p>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button 
                        onClick={handleSyncFromCloud}
                        disabled={syncing}
                        className="flex items-center gap-2 px-4 py-2 text-blue-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-all font-bold text-xs border border-transparent hover:border-blue-100 disabled:opacity-50"
                    >
                        {syncing ? <RefreshCw size={16} className="animate-spin" /> : <Cloud size={16} />}
                        <span>SYNC CLOUD</span>
                    </button>
                    <button 
                        onClick={handleClear}
                        className="flex items-center gap-2 px-4 py-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all font-bold text-xs border border-transparent hover:border-red-100"
                    >
                        <Trash2 size={16} />
                        <span>VIDER</span>
                    </button>
                </div>
            </div>

            <div className="grid gap-6">
                {history.map((item) => {
                    const dateStr = new Date(item.timestamp).toLocaleDateString('fr-FR');
                    const res = getResultForDate(dateStr);
                    const hits = res ? item.prediction.suggestedNumbers.filter(n => res.gagnants.includes(n)) : [];
                    const hitCount = hits.length;

                    return (
                        <div key={item.id} className="bg-white dark:bg-gray-800 rounded-[2.5rem] border border-gray-100 dark:border-gray-700 shadow-sm group hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden">
                            <div className="flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x divide-gray-100 dark:divide-gray-700">
                                
                                {/* Volet Prédiction */}
                                <div className="p-6 lg:w-3/5">
                                    <div className="flex justify-between items-start mb-6">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2.5 bg-slate-100 dark:bg-slate-700 rounded-xl">
                                                <Calendar size={18} className="text-slate-500" />
                                            </div>
                                            <div>
                                                <div className="text-lg font-black text-gray-800 dark:text-white leading-none">{dateStr}</div>
                                                <div className="text-[10px] text-gray-400 font-bold uppercase tracking-[0.2em] mt-1.5 flex items-center gap-1.5">
                                                    Confiance IA: <span className="text-indigo-500">{item.prediction.confidence}%</span>
                                                </div>
                                            </div>
                                        </div>
                                        {res && (
                                            <button 
                                                onClick={() => handleOpenAudit(res, item)}
                                                className="p-2 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-xl transition"
                                                title="Audit Forensique"
                                            >
                                                <Microscope size={20} />
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap gap-3">
                                        {item.prediction.suggestedNumbers.slice(0, 5).map(n => (
                                            <div key={n} className={`relative transition-transform duration-300 group-hover:scale-105 ${hits.includes(n) ? 'z-10' : ''}`}>
                                                {hits.includes(n) && (
                                                    <div className="absolute -inset-1 bg-emerald-500/30 rounded-full blur animate-pulse"></div>
                                                )}
                                                <NumberBall number={n} size="md" selected={hits.includes(n)} />
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Volet Résultat Réel */}
                                <div className={`p-6 lg:w-2/5 flex flex-col justify-center ${res ? 'bg-slate-50/50 dark:bg-slate-900/20' : 'bg-gray-50/30 dark:bg-gray-900/10'}`}>
                                    {res ? (
                                        <div className="space-y-5">
                                            <div className="flex justify-between items-center">
                                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Tirage Officiel</span>
                                                <div className={`px-3 py-1 rounded-full text-[10px] font-black border ${hitCount >= 2 ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                                                    {hitCount} HIT{hitCount > 1 ? 'S' : ''}
                                                </div>
                                            </div>
                                            
                                            <div className="flex gap-2 flex-wrap">
                                                {res.gagnants.map(n => {
                                                    const isHit = item.prediction.suggestedNumbers.includes(n);
                                                    return (
                                                        <div 
                                                            key={n} 
                                                            className={`
                                                                w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black transition-all border
                                                                ${isHit 
                                                                    ? 'bg-emerald-600 border-emerald-400 text-white shadow-lg shadow-emerald-900/20 scale-110' 
                                                                    : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-400'
                                                                }
                                                            `}
                                                        >
                                                            {n}
                                                        </div>
                                                    );
                                                })}
                                            </div>

                                            {hitCount >= 3 && (
                                                <div className="flex items-center gap-2 text-[10px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 p-2 rounded-xl animate-bounce-slow">
                                                    <CheckCircle2 size={12} />
                                                    PRÉCISION HAUTE DÉTECTÉE
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center text-center gap-3">
                                            <div className="w-12 h-12 rounded-full border-2 border-dashed border-gray-200 dark:border-gray-700 flex items-center justify-center">
                                                <History className="w-6 h-6 text-gray-300 animate-spin-slow" />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">En attente</p>
                                                <p className="text-[9px] text-gray-400 italic">Résultats non synchronisés</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {forensicReport && (
                <PredictionForensics 
                    report={forensicReport} 
                    onClose={() => setForensicReport(null)} 
                />
            )}
        </div>
    );
};
