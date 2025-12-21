import React, { useState, useEffect, useMemo } from 'react';
import { 
    checkCombinationHistory, 
    fetchResults, 
    fetchNextDrawProjections, 
    fetchTopFollowersAnalysis, 
    calculateTriggerChains, 
    calculateRegularity, 
    fetchNumberGaps, 
    fetchAssociatedNumbers 
} from '../../services/lotteryService';
import { generateAbbreviatedWheel, generateFullWheel } from '../../services/combinatoricsService';
import { generateMasterPrediction, getMomentumScores, analyzeTicketStrength } from '../../services/predictionEngine';
import { calculateSpectralMetrics, getVelocityScores, calculateCorrelationMatrix, calculateACValue } from '../../services/mathService';
import { analyzeForManipulation, generateShadowOracleVector, type ForensicAuditResult } from '../../services/forensicAuditService';
import { getSpatialScores } from '../../services/spatialService';
import { getUniqueSortedNumbers } from '../../utils/arrayUtils';
import { NumberBall } from '../NumberBall';
import { useToast } from '../ui/Toast';
import { CrossDrawPrediction } from '../CrossDrawPrediction';
import type { TopFollowerAnalysis, TicketAnalysisResult, TriggerChain, HitMatch } from '../../types';
import { 
    Zap, Activity, Waves, Atom, Clock, ChevronRight, TrendingUp, ShieldCheck, 
    Calculator, Search, History, Share2, Lightbulb, AlertTriangle, Download, 
    DollarSign, FileText, Wand2, ArrowRight, Binary, Microscope, Target, 
    ShieldAlert, Ghost, Fingerprint, EyeOff, Skull, Info, AlertOctagon,
    Plus, CheckCircle2, TrendingDown, RefreshCw, Layers
} from 'lucide-react';
import { 
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, 
    ResponsiveContainer, BarChart, Bar, Cell, Radar, RadarChart, 
    PolarGrid, PolarAngleAxis, PolarRadiusAxis 
} from 'recharts';

interface QuantumProfile {
    number: number;
    stats: { freq: number; currentGap: number; avgGap: number; regularity: string; stdDev: number; };
    physics: { spectralEnergy: number; spatialHeat: number; velocity: number; momentum: number; };
    social: { affinities: { num: number; score: number }[]; nemesis: { num: number; score: number }[]; following: { num: number; count: number }[]; };
    prediction: { probability: number; verdict: string; color: string; };
}

interface ProjectionItem { number: number; count: number; probability: number; triggeredBy: number[]; }
interface ProvenanceItem { number: number; sources: string[]; }

interface ConsultTabProps { drawName: string; }

const PAYOUTS = { 2: 1000, 3: 10000, 4: 100000, 5: 10000000 };

export const ConsultTab: React.FC<ConsultTabProps> = ({ drawName }) => {
  const { showToast } = useToast();
  const [mode, setMode] = useState<'single' | 'simulation' | 'projection' | 'systems' | 'leaders' | 'provenance' | 'crossdraw' | 'validator' | 'anti-fraud'>('projection');

  const [numberInput, setNumberInput] = useState<string>('');
  const [quantumProfile, setQuantumProfile] = useState<QuantumProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [simInputs, setSimInputs] = useState<string[]>(['', '', '', '', '']);
  const [simResult, setSimResult] = useState<{ match2: HitMatch[], match3: HitMatch[], match4: HitMatch[], match5: HitMatch[] } | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [projResult, setProjResult] = useState<ProjectionItem[] | null>(null);
  const [triggerChains, setTriggerChains] = useState<TriggerChain[]>([]);
  const [projLoading, setProjLoading] = useState(false);
  const [sysInputs, setSysInputs] = useState<string[]>(Array(8).fill('')); 
  const [sysGuarantee, setSysGuarantee] = useState<3 | 4 | 5>(3); 
  const [sysTickets, setSysTickets] = useState<number[][]>([]);
  const [sysType, setSysType] = useState<'full' | 'reduced'>('reduced');
  const [leadersData, setLeadersData] = useState<TopFollowerAnalysis[]>([]);
  const [leadersLoading, setLeadersLoading] = useState(false);
  const [provenanceData, setProvenanceData] = useState<{ date: string, analysis: ProvenanceItem[] } | null>(null);
  const [provenanceLoading, setProvenanceLoading] = useState(false);
  const [valInputs, setValInputs] = useState<string[]>(['', '', '', '', '']);
  const [valResult, setValResult] = useState<TicketAnalysisResult | null>(null);
  const [valLoading, setValLoading] = useState(false);
  const [suggestion, setSuggestion] = useState<number[] | null>(null);
  const [fraudInputs, setFraudInputs] = useState<string[]>(['', '', '', '', '']);
  const [fraudAudit, setFraudAudit] = useState<ForensicAuditResult | null>(null);
  const [fraudLoading, setFraudLoading] = useState(false);

  useEffect(() => {
      if (mode === 'leaders' && leadersData.length === 0) loadLeadersAnalysis();
      if (mode === 'projection' && !projResult) handleProjection();
      if (mode === 'provenance' && !provenanceData) handleProvenance();
  }, [mode, drawName]);

  const loadLeadersAnalysis = async () => {
      setLeadersLoading(true);
      try {
          const data = await fetchTopFollowersAnalysis(drawName);
          setLeadersData(data);
      } catch (e) { showToast("Erreur chargement leaders", "error"); } finally { setLeadersLoading(false); }
  };

  const handleConsultSingle = async () => {
      const num = parseInt(numberInput);
      if (isNaN(num) || num < 1 || num > 90) { showToast("Numéro invalide (1-90)", "error"); return; }
      setLoading(true);
      try {
          const { data: history } = await fetchResults(drawName);
          const gaps = await fetchNumberGaps(drawName);
          const gapInfo = gaps.find(g => g.number === num);
          const regularity = calculateRegularity(history).find(r => r.number === num);
          const freq = history.filter(h => h.gagnants.includes(num)).length;
          const spectralMetrics = calculateSpectralMetrics(history);
          const spectral = spectralMetrics.find(s => s.number === num);
          const spatialScores = getSpatialScores(history);
          const velocityScores = getVelocityScores(history);
          const momentumScores = await getMomentumScores(history);
          const matrix = calculateCorrelationMatrix(history);
          const associated = await fetchAssociatedNumbers(num, drawName);
          
          const affinitiesMap = matrix[num]?.affinities || {};
          const sortedAffinities = Object.entries(affinitiesMap).map(([n, s]) => ({ num: Number(n), score: s as number })).sort((a,b) => b.score - a.score).filter(item => item.score > 15).slice(0, 5);
          const nemesis = Object.entries(affinitiesMap).map(([n, s]) => ({ num: Number(n), score: s as number })).filter(item => item.score === 0).slice(0, 5);
          
          const spectralScore = Number(spectral?.energy || 0);
          const regScore = regularity ? (regularity.stdDev < 1.5 ? 100 : Math.max(0, (8 - regularity.stdDev) * 12.5)) : 50;
          const velocity = velocityScores[num] || 50;
          const spatial = spatialScores[num] || 0;
          
          const globalScore = Math.round((spectralScore * 0.4) + (Number(spatial) * 0.15) + (Number(regScore) * 0.2) + (Number(velocity) * 0.25));
          let verdict = "Neutre"; let color = "text-slate-500";
          if (globalScore >= 78) { verdict = "Elite"; color = "text-emerald-500"; }
          else if (globalScore >= 58) { verdict = "Vecteur Actif"; color = "text-indigo-500"; }
          else if (globalScore <= 35) { verdict = "Retrait"; color = "text-rose-500"; }

          setQuantumProfile({ 
            number: num, 
            stats: { freq, currentGap: gapInfo?.gap || 0, avgGap: regularity?.avgGap || 0, regularity: regularity ? (regularity.stdDev < 2 ? "Stable" : "Volatile") : "N/A", stdDev: regularity?.stdDev || 0 }, 
            physics: { spectralEnergy: spectralScore, spatialHeat: Math.round(Number(spatial)), velocity: Math.round(Number(velocity)), momentum: Math.round((momentumScores[num] || 0) / 10) }, 
            social: { affinities: sortedAffinities, nemesis, following: associated.following.map(f => ({ num: f.number, count: f.count })) }, 
            prediction: { probability: globalScore, verdict, color } 
          });
      } catch (e) { showToast("Analyse profil échouée", "error"); } finally { setLoading(false); }
  };

  const handleValidateTicket = async () => {
      const unique = getUniqueSortedNumbers(valInputs);
      if (unique.length !== 5) { showToast("Saisissez 5 numéros.", "error"); return; }
      setValLoading(true);
      try { 
          const result = await analyzeTicketStrength(unique, drawName); 
          const odds = unique.filter(n => n % 2 !== 0).length;
          const lows = unique.filter(n => n <= 45).length;
          
          setValResult({
              ...result,
              metrics: {
                  ...result.metrics,
                  parityRatio: `${5-odds}P / ${odds}I`,
                  lowHighRatio: `${lows}M / ${5-lows}P`
              }
          } as any);

          if (result.score < 80) {
              const { data: history } = await fetchResults(drawName);
              const bestCands = calculateSpectralMetrics(history).slice(0, 15).map(m => m.number);
              let bestGrid = [...unique]; let maxS = result.score;
              for(let i=0; i<5; i++) {
                  for(const c of bestCands) {
                      if(unique.includes(c)) continue;
                      const test = [...unique]; test[i] = c;
                      const r = await analyzeTicketStrength(test, drawName);
                      if(r.score > maxS) { maxS = r.score; bestGrid = test; }
                  }
              }
              if (maxS > result.score) setSuggestion(bestGrid.sort((a,b)=>a-b));
          }
          showToast("Audit Forensique terminé.", "success");
      } catch (e) { showToast("Erreur d'audit.", "error"); } finally { setValLoading(false); }
  };

  const handleSimulate = async () => {
      const unique = getUniqueSortedNumbers(simInputs);
      if (unique.length < 2) { showToast("Min 2 numéros.", "error"); return; }
      setSimLoading(true);
      try { setSimResult(await checkCombinationHistory(drawName, unique)); } catch (e) { showToast("Simulation impossible.", "error"); } finally { setSimLoading(false); }
  };

  const handleProjection = async () => {
      setProjLoading(true);
      try {
          const { data } = await fetchResults(drawName);
          if (data.length === 0) throw new Error("Database empty.");
          setProjResult(await fetchNextDrawProjections(drawName, data[0].gagnants));
          setTriggerChains(await calculateTriggerChains(drawName));
      } catch (e) { showToast("Erreur projection.", "error"); } finally { setProjLoading(false); }
  };

  const handleProvenance = async () => {
      setProvenanceLoading(true);
      try {
         const { data } = await fetchResults(drawName);
         if (data.length < 2) return;
         const history = data.slice(1);
         const pred = await generateMasterPrediction(drawName, history);
         const velocity = getVelocityScores(history);
         const spectral = calculateSpectralMetrics(history).filter(s => s.energy > 75).map(s => s.number);
         
         const analysis = data[0].gagnants.map(num => {
             const sources = [];
             if (pred.suggestedNumbers.includes(num)) sources.push('Oracle');
             if (velocity[num] > 80) sources.push('Vélocité');
             if (spectral.includes(num)) sources.push('Spectral');
             if (history.slice(0,5).some(h => h.gagnants.includes(num))) sources.push('Récence');
             return { number: num, sources };
         });
         setProvenanceData({ date: data[0].date, analysis });
      } catch(e) { showToast("Echec traçabilité.", "error"); } finally { setProvenanceLoading(false); }
  };

  const handleAuditFraud = async () => {
      const unique = getUniqueSortedNumbers(fraudInputs);
      if (unique.length !== 5) { showToast("5 numéros requis.", "error"); return; }
      setFraudLoading(true);
      try {
          const { data } = await fetchResults(drawName);
          setFraudAudit(analyzeForManipulation(unique, data));
          showToast("Audit anti-fraude finalisé.", "success");
      } catch (e) { showToast("Audit impossible.", "error"); } finally { setFraudLoading(false); }
  };

  const handleGenerateShadowOracle = async () => {
      setFraudLoading(true);
      try {
          const { data: history } = await fetchResults(drawName);
          const pred = await generateMasterPrediction(drawName, history);
          const scores: Record<number, number> = {};
          if (pred.breakdown) {
              Object.entries(pred.breakdown).forEach(([n, b]) => scores[parseInt(n)] = Object.values(b).reduce((a, v) => a + (v as number), 0));
          }
          setFraudInputs(generateShadowOracleVector(history, scores).map(String));
          setFraudAudit(null);
          showToast("Shadow Vector v3.2 généré.", "info");
      } catch (e) { showToast("Oracle défaillant.", "error"); } finally { setFraudLoading(false); }
  };

  const simFinances = useMemo(() => {
      if (!simResult) return { total: 0, history: [] };
      const all = [...simResult.match2, ...simResult.match3, ...simResult.match4, ...simResult.match5].sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      let bal = 0;
      const hist = all.map(h => {
          const g = h.numbers.length === 2 ? PAYOUTS[2] : h.numbers.length === 3 ? PAYOUTS[3] : h.numbers.length === 4 ? PAYOUTS[4] : PAYOUTS[5];
          bal += (g - 100);
          return { date: h.date, balance: bal };
      });
      const total = (simResult.match2.length * PAYOUTS[2]) + (simResult.match3.length * PAYOUTS[3]) + (simResult.match4.length * PAYOUTS[4]) + (simResult.match5.length * PAYOUTS[5]);
      return { total, history: hist };
  }, [simResult]);

  return (
    <div className="space-y-6 animate-fade-in pb-12 w-full overflow-hidden">
      <div className="overflow-x-auto scrollbar-hide pb-2 -mx-4 px-4 md:mx-0 md:px-0">
        <div className="flex gap-2 bg-slate-100 dark:bg-slate-800/60 p-1.5 rounded-[2rem] w-max border border-slate-200 dark:border-slate-700 shadow-inner">
            {[
                { id: 'projection', icon: <Zap size={16}/>, label: 'Projections' },
                { id: 'validator', icon: <ShieldCheck size={16}/>, label: 'Auditeur' },
                { id: 'anti-fraud', icon: <ShieldAlert size={16}/>, label: 'Audit Fraude' },
                { id: 'single', icon: <Atom size={16}/>, label: 'Quantum' },
                { id: 'crossdraw', icon: <Share2 size={16}/>, label: 'Cross-Draw' },
                { id: 'leaders', icon: <TrendingUp size={16}/>, label: 'Leaders' },
                { id: 'systems', icon: <Calculator size={16}/>, label: 'Systèmes' },
                { id: 'provenance', icon: <Search size={16}/>, label: 'Provenance' },
                { id: 'simulation', icon: <History size={16}/>, label: 'Simulateur' }
            ].map(m => (
                <button key={m.id} onClick={() => setMode(m.id as any)} className={`px-5 py-2.5 rounded-2xl text-[11px] font-black transition-all whitespace-nowrap flex items-center gap-2 ${mode === m.id ? 'bg-white dark:bg-slate-700 shadow-xl text-indigo-600 dark:text-white scale-105' : 'text-slate-400 hover:text-slate-600'}`}>
                    {m.icon} {m.label}
                </button>
            ))}
        </div>
      </div>

      {mode === 'anti-fraud' && (
          <div className="animate-slide-up space-y-6">
              <div className="bg-slate-950 p-6 md:p-12 rounded-[3rem] shadow-2xl border border-red-500/20 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-8 opacity-5"><Ghost size={140} className="text-red-500" /></div>
                  <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-8 mb-10">
                      <div className="flex items-center gap-5">
                          <div className="w-16 h-16 bg-red-600/20 text-red-500 rounded-2xl flex items-center justify-center border border-red-500/30 shadow-lg"><ShieldAlert size={32} /></div>
                          <div><h3 className="text-2xl font-black text-white uppercase tracking-tighter">Moniteur Forensique</h3><p className="text-xs text-red-400 font-bold uppercase tracking-widest mt-1">Surveillance des marqueurs de manipulation</p></div>
                      </div>
                  </div>
                  <div className="flex flex-wrap gap-4 justify-center mb-10">
                      {fraudInputs.map((val, idx) => (
                          <input key={idx} type="number" value={val} onChange={(e) => { const n = [...fraudInputs]; n[idx] = e.target.value; setFraudInputs(n); }} placeholder="?" className="w-16 h-16 text-center text-2xl font-black rounded-2xl border-2 border-slate-800 bg-slate-900 text-white focus:border-red-500 transition-all outline-none" />
                      ))}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <button onClick={handleAuditFraud} disabled={fraudLoading} className="py-5 bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl shadow-xl transition active:scale-95 disabled:opacity-50">AUDITER LE VECTEUR</button>
                      <button onClick={handleGenerateShadowOracle} disabled={fraudLoading} className="md:col-span-2 py-5 bg-slate-800 hover:bg-slate-700 text-red-400 font-black rounded-2xl border border-red-500/20 flex items-center justify-center gap-3 transition active:scale-95"><EyeOff size={20}/> GENERATE SHADOW VECTOR (SIMULATE RAPE)</button>
                  </div>
              </div>
              {fraudAudit && (
                  <div className="grid lg:grid-cols-12 gap-8 animate-scale-in">
                      <div className="lg:col-span-4 bg-slate-900 p-8 rounded-[3.5rem] border border-red-500/20 flex flex-col items-center justify-center text-center shadow-2xl relative">
                          <div className="text-[10px] font-black text-red-400 uppercase tracking-widest mb-4">Indice de Suspicion</div>
                          <div className={`text-8xl font-black mb-2 ${fraudAudit.suspicionScore > 60 ? 'text-red-500' : 'text-orange-500'}`}>{fraudAudit.suspicionScore}%</div>
                          <div className="text-xl font-bold text-white uppercase">{fraudAudit.suspicionScore > 60 ? 'ALERTE ROUGE' : 'FLUX NOMINAL'}</div>
                      </div>
                      <div className="lg:col-span-8 grid md:grid-cols-2 gap-4">
                          {fraudAudit.indicators.map((ind, i) => (
                              <div key={i} className={`p-6 rounded-3xl border flex flex-col gap-3 ${ind.severity === 'high' ? 'bg-red-500/10 border-red-500/30' : 'bg-orange-500/10 border-orange-500/30'}`}>
                                  <div className="flex justify-between items-center"><span className="text-[9px] font-black uppercase text-white/50">{ind.label}</span><span className="px-2 py-0.5 rounded-full text-[8px] font-black uppercase border border-current">{ind.value}</span></div>
                                  <p className="text-xs text-slate-300 leading-relaxed font-bold italic">"{ind.description}"</p>
                              </div>
                          ))}
                      </div>
                  </div>
              )}
          </div>
      )}

      {mode === 'validator' && (
          <div className="animate-slide-up space-y-8">
              <div className="bg-white dark:bg-slate-800 p-8 rounded-[3rem] shadow-xl border border-slate-100 dark:border-slate-700">
                  <div className="flex flex-col md:flex-row justify-between items-center gap-8 mb-10">
                      <div><h3 className="text-2xl font-black flex items-center gap-3"><ShieldCheck className="text-emerald-500" /> Auditeur de Ticket</h3><p className="text-xs text-slate-400 mt-1 uppercase font-bold tracking-widest">Calcul de solidité stochastique</p></div>
                      <div className="flex gap-2">
                          {valInputs.map((v, i) => (
                              <input key={i} type="number" value={v} onChange={(e) => { const n = [...valInputs]; n[i] = e.target.value; setValInputs(n); }} placeholder="?" className="w-14 h-14 text-center rounded-2xl border-2 border-slate-100 dark:bg-slate-900 dark:border-slate-700 font-black text-xl focus:border-indigo-500 outline-none transition-all" />
                          ))}
                      </div>
                  </div>
                  <button onClick={handleValidateTicket} disabled={valLoading} className="w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-3xl shadow-xl transition active:scale-95 flex items-center justify-center gap-3">AUDITER LE TICKET</button>
              </div>

              {valResult && (
                  <div className="grid lg:grid-cols-12 gap-8 animate-scale-in">
                      <div className="lg:col-span-4 bg-slate-900 p-8 rounded-[3rem] flex flex-col items-center justify-center text-center shadow-2xl border border-slate-800">
                          <div className="text-[10px] font-black text-slate-500 uppercase mb-4">Indice de Solidité</div>
                          <div className={`text-8xl font-black mb-2 ${valResult.score > 75 ? 'text-emerald-500' : 'text-amber-500'}`}>{valResult.score}%</div>
                          <div className="text-2xl font-black text-white uppercase">{valResult.verdict}</div>
                      </div>
                      <div className="lg:col-span-8 bg-white dark:bg-slate-800 p-8 rounded-[3.5rem] shadow-xl border border-slate-100 dark:border-slate-700">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-10">
                              {[
                                  { label: 'Somme Σ', val: valResult.metrics.sum },
                                  { label: 'Parité P/I', val: valResult.metrics.parityRatio },
                                  { label: 'AC Value', val: valResult.metrics.acValue },
                                  { label: 'Core-Score', val: valResult.metrics.algoScore }
                              ].map(m => (
                                  <div key={m.label} className="text-center p-4 bg-slate-50 dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800">
                                      <div className="text-[8px] font-black text-slate-400 uppercase mb-1">{m.label}</div>
                                      <div className="text-lg font-black text-slate-800 dark:text-white">{m.val}</div>
                                  </div>
                              ))}
                          </div>
                          <div className="space-y-4">
                              {valResult.strengths.map((s, i) => <div key={i} className="flex items-center gap-3 text-emerald-600 text-xs font-black"><CheckCircle2 size={18}/> {s}</div>)}
                              {valResult.warnings.map((w, i) => <div key={i} className="flex items-center gap-3 text-rose-500 text-xs font-black"><AlertTriangle size={18}/> {w}</div>)}
                          </div>
                          {suggestion && (
                              <div className="mt-10 pt-10 border-t border-slate-100 dark:border-slate-700">
                                  <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-6 text-center">Mutation Heuristique Recommandée</p>
                                  <div className="flex gap-4 justify-center">
                                      {suggestion.map(n => <NumberBall key={n} number={n} size="md" />)}
                                  </div>
                              </div>
                          )}
                      </div>
                  </div>
              )}
          </div>
      )}

      {mode === 'projection' && (
          <div className="space-y-8 animate-fade-in">
              <div className="bg-white dark:bg-slate-800 p-8 rounded-[3.5rem] shadow-xl border border-slate-100 dark:border-slate-700">
                  <div className="flex justify-between items-center mb-10">
                      <div><h3 className="text-2xl font-black flex items-center gap-3"><Zap className="text-indigo-600" /> Inférence de Succession</h3><p className="text-xs text-slate-400 mt-1 uppercase font-bold tracking-widest">Projection de transition J+1</p></div>
                      <button onClick={handleProjection} className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg active:rotate-90 transition-transform"><RefreshCw size={20} className={projLoading ? 'animate-spin' : ''}/></button>
                  </div>
                  {projResult ? (
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
                          {projResult.map((item, i) => (
                              <div key={item.number} className="bg-slate-50 dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 flex flex-col items-center gap-4 hover:border-indigo-400 transition-all">
                                  <div className="text-[9px] font-black text-slate-400 uppercase">Vecteur #{i+1}</div>
                                  <NumberBall number={item.number} size="lg" confidence={item.probability} />
                                  <div className="text-center"><div className="text-2xl font-black text-indigo-600">{item.probability}%</div><div className="text-[8px] font-black text-slate-500 uppercase">PROBABILITÉ</div></div>
                              </div>
                          ))}
                      </div>
                  ) : <div className="p-20 text-center text-slate-400 font-bold uppercase italic">Traitement du flux...</div>}
              </div>
          </div>
      )}

      {mode === 'single' && (
          <div className="animate-slide-up space-y-8">
              <div className="bg-white dark:bg-slate-800 p-8 rounded-[3rem] shadow-sm border border-slate-100 dark:border-slate-700">
                  <h3 className="text-2xl font-black mb-10 flex items-center gap-3"><Atom className="text-indigo-600" /> Profil Quantum d'Unité</h3>
                  <div className="flex gap-4">
                      <input type="number" value={numberInput} onChange={(e) => setNumberInput(e.target.value)} placeholder="N°" className="flex-1 p-5 rounded-[2.5rem] border-2 border-slate-100 dark:bg-slate-950 dark:border-slate-700 font-black text-4xl text-center focus:border-indigo-500 outline-none shadow-inner" />
                      <button onClick={handleConsultSingle} disabled={loading} className="px-12 py-5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-[2.5rem] shadow-2xl transition active:scale-95 disabled:opacity-50 uppercase tracking-widest text-xs">ANALYSER</button>
                  </div>
              </div>

              {quantumProfile && (
                  <div className="grid lg:grid-cols-12 gap-8 animate-scale-in">
                      <div className="lg:col-span-4 bg-slate-950 text-white p-10 rounded-[4rem] shadow-2xl relative overflow-hidden group">
                          <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:rotate-12 transition-transform duration-1000"><Binary size={120} /></div>
                          <div className="relative z-10 flex flex-col items-center text-center">
                              <NumberBall number={quantumProfile.number} size="xl" />
                              <h4 className="text-3xl font-black mt-8 tracking-tighter">Vecteur {quantumProfile.number}</h4>
                              <div className={`mt-4 px-6 py-2 rounded-full text-[10px] font-black uppercase border border-current bg-opacity-10 ${quantumProfile.prediction.color}`}>{quantumProfile.prediction.verdict}</div>
                              <div className="text-7xl font-black text-indigo-400 mt-12 tracking-tighter">{quantumProfile.prediction.probability}%</div>
                              <div className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] mt-2">Résonance</div>
                          </div>
                      </div>
                      <div className="lg:col-span-8 bg-white dark:bg-slate-800 p-8 rounded-[4rem] shadow-xl border border-slate-100 dark:border-slate-700 grid md:grid-cols-2 gap-12">
                          <div className="space-y-8">
                              <h5 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em] flex items-center gap-3"><TrendingUp size={16} className="text-indigo-500"/> Registre Stochastique</h5>
                              <div className="grid grid-cols-2 gap-6">
                                  <div className="p-5 bg-slate-50 dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800"><div className="text-[9px] font-black text-slate-400 uppercase mb-1">Fréquence</div><div className="text-2xl font-black text-slate-800 dark:text-white">{quantumProfile.stats.freq}x</div></div>
                                  <div className="p-5 bg-slate-50 dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800"><div className="text-[9px] font-black text-slate-400 uppercase mb-1">Gap Actuel</div><div className="text-2xl font-black text-slate-800 dark:text-white">{quantumProfile.stats.currentGap}t</div></div>
                                  <div className="p-5 bg-slate-50 dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800"><div className="text-[9px] font-black text-slate-400 uppercase mb-1">Gap Moyen</div><div className="text-2xl font-black text-slate-800 dark:text-white">{quantumProfile.stats.avgGap}t</div></div>
                                  <div className="p-5 bg-slate-50 dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800"><div className="text-[9px] font-black text-slate-400 uppercase mb-1">Régime</div><div className="text-xs font-black text-indigo-500 uppercase">{quantumProfile.stats.regularity}</div></div>
                              </div>
                          </div>
                          <div className="space-y-8">
                              <h5 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em] flex items-center gap-3"><Activity size={16} className="text-emerald-500"/> Pulsation Physique</h5>
                              <div className="space-y-6">
                                  {Object.entries(quantumProfile.physics).map(([k, v]) => (
                                      <div key={k} className="space-y-2">
                                          <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase"><span>{k}</span><span className="text-indigo-600">{v}%</span></div>
                                          <div className="h-1.5 bg-slate-100 dark:bg-slate-900 rounded-full overflow-hidden"><div className="h-full bg-indigo-500 transition-all duration-1000" style={{ width: `${v}%` }}></div></div>
                                      </div>
                                  ))}
                              </div>
                          </div>
                      </div>
                  </div>
              )}
          </div>
      )}

      {mode === 'simulation' && (
          <div className="animate-slide-up space-y-8">
              <div className="bg-white dark:bg-slate-800 p-8 rounded-[3.5rem] shadow-xl border border-slate-100 dark:border-slate-700">
                  <div className="flex justify-between items-center mb-10"><div><h3 className="text-2xl font-black flex items-center gap-3"><History className="text-indigo-600" /> Simulateur de Richesse</h3><p className="text-xs text-slate-400 mt-1 uppercase font-bold tracking-widest">Performance historique brute</p></div></div>
                  <div className="flex gap-4 mb-10">
                      {simInputs.map((v, i) => (
                          <input key={i} type="number" value={v} onChange={(e) => { const n = [...simInputs]; n[i] = e.target.value; setSimInputs(n); }} placeholder="?" className="flex-1 h-14 text-center rounded-[1.5rem] border-2 border-slate-100 dark:bg-slate-950 dark:border-slate-700 font-black text-2xl focus:border-indigo-500 outline-none shadow-sm" />
                      ))}
                      <button onClick={handleSimulate} disabled={simLoading} className="px-12 bg-indigo-600 text-white font-black rounded-[1.5rem] shadow-xl transition active:scale-95 disabled:opacity-50 uppercase text-[10px] tracking-widest">{simLoading ? 'CALCUL...' : 'LANCER'}</button>
                  </div>
                  {simResult && (
                      <div className="space-y-12 animate-scale-in">
                          <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
                              <div className="p-6 bg-emerald-50 dark:bg-emerald-950/40 rounded-[2.5rem] border border-emerald-100 dark:border-emerald-900 text-center"><div className="text-[10px] font-black text-emerald-600 uppercase mb-2">Gains Cumulés</div><div className="text-3xl font-black text-emerald-800 dark:text-emerald-300">{simFinances.total.toLocaleString()} F</div></div>
                              {[
                                { l: 'Hits x2', v: simResult.match2.length },
                                { l: 'Hits x3', v: simResult.match3.length },
                                { l: 'Hits x4', v: simResult.match4.length }
                              ].map(s => (
                                <div key={s.l} className="p-6 bg-slate-50 dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 text-center"><div className="text-[10px] font-black text-slate-400 uppercase mb-2">{s.l}</div><div className="text-3xl font-black">{s.v}</div></div>
                              ))}
                              <div className="p-6 bg-indigo-600 text-white rounded-[2.5rem] shadow-2xl text-center"><div className="text-[10px] font-black uppercase mb-2 opacity-70">Hits x5</div><div className="text-3xl font-black">{simResult.match5.length}</div></div>
                          </div>
                          <div className="bg-slate-950 p-10 rounded-[4rem] border border-slate-800 shadow-2xl">
                              <h4 className="text-indigo-400 font-black text-xs uppercase tracking-[0.4em] mb-12 flex items-center gap-4"><DollarSign size={20}/> Courbe de Croissance Stochastique</h4>
                              <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%"><AreaChart data={simFinances.history}><defs><linearGradient id="colorB" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/><stop offset="95%" stopColor="#6366f1" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.03} /><XAxis dataKey="date" hide /><YAxis hide domain={['auto', 'auto']} /><Tooltip contentStyle={{ borderRadius: '24px', border: 'none', backgroundColor: '#020617', color: '#fff' }} /><Area type="monotone" dataKey="balance" stroke="#6366f1" strokeWidth={5} fill="url(#colorB)" animationDuration={2000} /></AreaChart></ResponsiveContainer></div>
                          </div>
                      </div>
                  )}
              </div>
          </div>
      )}

      {mode === 'crossdraw' && <CrossDrawPrediction currentDrawName={drawName} />}
    </div>
  );
};
