import React, { useState, useEffect, useMemo } from 'react';
import { generateMasterPrediction, getAlgoWeights, saveAlgoWeights, getDefaultWeights, getStrategyName } from '../../services/predictionEngine';
import { performForensicAnalysis } from '../../services/postPredictionAnalysisService';
import { fetchResults } from '../../services/lotteryService';
import { getPredictionHistory } from '../../services/predictionHistoryService';
import { generatePredictionPDF } from '../../services/reportService';
import { calculateBrierCalibration } from '../../services/mathService';
import type { Prediction, AlgoWeights, ForensicReport, BrierCalibration, PredictionHistoryItem, ScoreBreakdown } from '../../types';
import { NumberBall } from '../NumberBall';
import { useToast } from '../ui/Toast';
import { OraclePerformance } from '../OraclePerformance'; 
import { OracleAnalyticsDashboard } from '../OracleAnalyticsDashboard'; 
import { TicketGenerator } from '../TicketGenerator';
import { KellyCalculator } from '../KellyCalculator';
import { PredictionForensics } from '../PredictionForensics';
import { OracleLiveAssistant } from '../OracleLiveAssistant';
import { ReliabilityMeter } from '../ReliabilityMeter';
import { NeuralHeatmapGrid } from '../NeuralHeatmapGrid';
import { QuantumTensionField } from '../QuantumTensionField';
import { FileText, Cpu, Sparkles, Microscope, Zap, Target, Network } from 'lucide-react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, Radar, Tooltip } from 'recharts';

interface PredictionTabProps { drawName: string; }

const NeuralConsensus: React.FC<{ breakdown?: Record<number, ScoreBreakdown>, suggested: number[] }> = ({ breakdown, suggested }) => {
    if (!breakdown || suggested.length === 0) return null;
    const topNum = suggested[0];
    const scores = breakdown[topNum];
    const data = [
        { subject: 'Temporel', A: Math.round(scores.temporal || 0), fullMark: 100 },
        { subject: 'Spectral', A: Math.round(scores.spectral || 0), fullMark: 100 },
        { subject: 'Momentum', A: Math.round(scores.momentum || 0), fullMark: 100 },
        { subject: 'Orchestr.', A: Math.round(scores.orchestration || 0), fullMark: 100 },
        { subject: 'Markov', A: Math.round(scores.markov || 0), fullMark: 100 },
        { subject: 'Transformer', A: Math.round(scores.transformer || 0), fullMark: 100 },
    ];
    return (
        <div className="bg-slate-900 border border-indigo-500/30 p-8 rounded-[3rem] shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:rotate-12 transition-transform duration-1000"><Network size={80} /></div>
            <div className="flex justify-between items-start mb-8 relative z-10">
                <div>
                    <h4 className="text-white font-black text-lg flex items-center gap-3"><span className="p-2 bg-indigo-600 rounded-xl"><Cpu size={18}/></span>Tension Convergence</h4>
                    <p className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest mt-1">Vecteur N°{topNum}</p>
                </div>
            </div>
            <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius="80%" data={data}>
                        <PolarGrid stroke="#334155" />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'black' }} />
                        <Radar name="Intensité" dataKey="A" stroke="#6366f1" strokeWidth={3} fill="#6366f1" fillOpacity={0.6} />
                        <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', backgroundColor: '#0f172a', color: '#fff', fontSize: '11px' }} />
                    </RadarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export const PredictionTab: React.FC<PredictionTabProps> = ({ drawName }) => {
  const { showToast } = useToast();
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDeepScanning, setIsDeepScanning] = useState(false);
  const [strategyMode, setStrategyMode] = useState<string>('Standard');
  const [calibration, setCalibration] = useState<BrierCalibration | null>(null);
  const [lastAuditReport, setLastAuditReport] = useState<ForensicReport | null>(null);
  const [hasNewAudit, setHasNewAudit] = useState(false);

  useEffect(() => {
    loadPrediction();
    loadCalibration();
    checkLastDrawAudit();
  }, [drawName]);

  const loadCalibration = () => {
      const history = getPredictionHistory(drawName);
      if (history.length >= 3) setCalibration(calculateBrierCalibration(history));
  };

  const checkLastDrawAudit = async () => {
      try {
          const { data: results } = await fetchResults(drawName);
          if (results.length === 0) return;
          const matchingPred = getPredictionHistory(drawName).find(p => 
              new Date(p.timestamp).toLocaleDateString('fr-FR') === results[0].date
          );
          if (matchingPred) {
              (window as any)._latestPredictionItem = matchingPred;
              (window as any)._latestResultItem = results[0];
              setHasNewAudit(true);
          }
      } catch (e) { setHasNewAudit(false); }
  };

  const handleRunLastAudit = async () => {
      const predItem = (window as any)._latestPredictionItem as PredictionHistoryItem;
      const resultItem = (window as any)._latestResultItem;
      if (predItem && resultItem) {
          const report = await performForensicAnalysis(
              drawName, 
              resultItem.date, 
              predItem.prediction.suggestedNumbers, 
              resultItem.gagnants, 
              predItem.prediction.breakdown,
              predItem.id
          );
          setLastAuditReport(report);
      }
  };

  const loadPrediction = async (customW?: AlgoWeights) => {
    setLoading(!prediction);
    if (prediction) setIsDeepScanning(true);
    try {
      const currentWeights = customW || getAlgoWeights(drawName);
      setStrategyMode(getStrategyName(currentWeights));
      if (isDeepScanning) await new Promise(r => setTimeout(r, 800));
      const res = await generateMasterPrediction(drawName, undefined, currentWeights);
      setPrediction(res);
    } catch (e) { showToast("Échec Inférence.", "error"); } finally { setLoading(false); setIsDeepScanning(false); }
  };

  const isCustomStrategy = strategyMode.includes('Custom') || strategyMode.includes('Personnalisée');

  if (loading && !prediction) return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-6 text-indigo-900 dark:text-white animate-fade-in">
          <div className="relative">
              <div className="w-24 h-24 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center text-3xl">🔮</div>
          </div>
          <h3 className="text-xl font-bold animate-pulse uppercase tracking-[0.2em]">Inférence Nexus...</h3>
      </div>
  );
  
  if (!prediction) return null;

  return (
    <div className="space-y-8 animate-fade-in relative pb-16">
        <OracleLiveAssistant drawName={drawName} contextSummary={`Prédiction: ${prediction.suggestedNumbers.join(', ')}. Confiance: ${prediction.confidence}%`} />

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 bg-white dark:bg-gray-800 p-8 rounded-[2.5rem] border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col justify-center">
                <div className="flex items-center gap-5">
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shadow-2xl ${isCustomStrategy ? 'bg-indigo-600 text-white animate-pulse' : 'bg-slate-100 text-slate-400'}`}>
                        {isCustomStrategy ? <Zap /> : <Target />}
                    </div>
                    <div>
                        <h3 className="font-black text-slate-400 text-[10px] uppercase tracking-widest mb-1">Moteur Actif</h3>
                        <span className="text-2xl font-black text-slate-800 dark:text-white leading-none">{strategyMode}</span>
                    </div>
                </div>
                <div className="flex gap-3 mt-8">
                    <button onClick={handleRunLastAudit} disabled={!hasNewAudit} className={`flex-1 py-3.5 text-[10px] font-black uppercase rounded-2xl transition flex items-center justify-center gap-2 border-2 ${hasNewAudit ? 'bg-indigo-600 text-white border-indigo-500 shadow-xl active:scale-95' : 'bg-gray-50 text-gray-300 border-gray-100 cursor-not-allowed'}`}>
                        <Microscope size={14} /> Audit Forensique
                    </button>
                    <button onClick={() => window.dispatchEvent(new CustomEvent('SWITCH_DRAW_TAB', { detail: { tab: 'NeuroLab' } }))} className="flex-1 py-3.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-black uppercase rounded-2xl flex items-center justify-center gap-2 hover:bg-slate-200 transition border-2 border-transparent">🛠️ Labo IA</button>
                </div>
            </div>
            <div className="lg:col-span-2">
                {calibration && <ReliabilityMeter calibration={calibration} />}
            </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8">
                <OraclePerformance drawName={drawName} />
            </div>
            <div className="lg:col-span-4">
                <NeuralConsensus breakdown={prediction.breakdown} suggested={prediction.suggestedNumbers} />
            </div>
        </div>

        <div className="bg-slate-900 rounded-[4rem] p-10 text-white shadow-[0_40px_80px_rgba(0,0,0,0.4)] relative overflow-hidden border border-white/10 group">
            <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-indigo-600/10 rounded-full blur-[120px] -mr-32 -mt-32 animate-pulse"></div>
            <div className="relative z-10 flex flex-col xl:flex-row justify-between items-center gap-12">
                <div className="flex-1 text-center xl:text-left">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/10 rounded-full border border-white/10 mb-8 backdrop-blur-md">
                        <Sparkles size={14} className="text-indigo-400" />
                        <span className="text-[10px] font-black uppercase tracking-[0.2em]">Oracle Alpha Fusion</span>
                    </div>
                    <h2 className="text-6xl md:text-7xl font-black tracking-tighter mb-6 leading-none">
                        Consensus <span className="text-indigo-500">{prediction.confidence}%</span>
                    </h2>
                    <p className="text-slate-400 text-lg italic font-medium leading-relaxed max-w-2xl mx-auto xl:mx-0">"{prediction.analysis}"</p>
                    <div className="mt-10 flex flex-wrap gap-4 items-center justify-center xl:justify-start">
                        <button onClick={() => loadPrediction()} disabled={loading || isDeepScanning} className="px-10 py-5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-[2rem] font-black text-xs uppercase tracking-widest shadow-2xl active:scale-95 transition-all flex items-center gap-4">
                             <Zap size={20} className="fill-white" /> GÉNÉRER VECTEURS
                        </button>
                        <button onClick={() => generatePredictionPDF(drawName, prediction)} className="p-5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-[1.5rem] transition shadow-xl group/btn"><FileText className="text-slate-400 group-hover/btn:text-white" size={24} /></button>
                    </div>
                </div>
                <div className="bg-black/40 backdrop-blur-2xl p-10 rounded-[3.5rem] border border-white/10 shadow-2xl flex flex-col items-center min-w-[340px]">
                    <span className="text-[11px] uppercase tracking-[0.4em] font-black text-indigo-400 mb-10">Attracteurs Scallaires</span>
                    <div className="flex gap-4">
                        {prediction.suggestedNumbers.slice(0, 5).map(n => (
                            <div key={n} className="transform hover:scale-125 transition-all duration-500 hover:-translate-y-4"><NumberBall number={n} size="lg" confidence={prediction.confidence} isAttractor={true} /></div>
                        ))}
                    </div>
                    <div className="mt-10 pt-6 border-t border-white/5 w-full text-center">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Nexus Engine Platinum v6.2</span>
                    </div>
                </div>
            </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
            {prediction.breakdown && (
                <QuantumTensionField breakdown={prediction.breakdown} suggestedNumbers={prediction.suggestedNumbers} />
            )}
            {prediction.breakdown && (
                <NeuralHeatmapGrid breakdown={prediction.breakdown} suggestedNumbers={prediction.suggestedNumbers} />
            )}
        </div>

        <div className="grid lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 h-full"><KellyCalculator confidence={prediction.confidence} /></div>
            <div className="lg:col-span-8 h-full"><TicketGenerator suggestedNumbers={prediction.suggestedNumbers} candidates={prediction.candidates || []} drawName={drawName} /></div>
        </div>

        <OracleAnalyticsDashboard breakdown={prediction.breakdown} suggestedNumbers={prediction.suggestedNumbers} />

        {lastAuditReport && <PredictionForensics report={lastAuditReport} onClose={() => setLastAuditReport(null)} />}
    </div>
  );
};
