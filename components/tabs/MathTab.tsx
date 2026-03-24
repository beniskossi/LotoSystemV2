import React, { useState, useEffect } from 'react';
import { fetchMathAnalysis, fetchResults } from '../../services/lotteryService';
import { calculateShadowNumbers } from '../../services/mathService';
import type { MathAnalysisReport, ShadowNumbers } from '../../types';
import { 
    PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer, 
    AreaChart, Area, XAxis, YAxis, CartesianGrid, ReferenceLine 
} from 'recharts';
import { StatsSkeleton } from '../skeletons/StatsSkeleton';
import { NumberBall } from '../NumberBall';
import { Info, RotateCw, Activity, Layers, Target, Scale } from 'lucide-react';

interface MathTabProps {
  drawName: string;
}

const COLORS_PARITY = ['#4f46e5', '#06b6d4']; // Indigo (Pair), Cyan (Impair)
const COLORS_LOWHIGH = ['#10b981', '#f59e0b']; // Green (Low), Amber (High)

export const MathTab: React.FC<MathTabProps> = ({ drawName }) => {
  const [report, setReport] = useState<MathAnalysisReport | null>(null);
  const [shadows, setShadows] = useState<ShadowNumbers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const load = async () => {
        try {
            const { data: results } = await fetchResults(drawName);
            if (results.length === 0) {
                setError("Aucune donnee disponible pour ce tirage. Veuillez synchroniser les resultats.");
                setLoading(false);
                return;
            }
            const analysis = await fetchMathAnalysis(drawName);
            setReport(analysis);
            if (results.length > 0) {
                setShadows(calculateShadowNumbers(results[0]));
            }
        } catch(e: any) {
            setError(e?.message || "Erreur lors du chargement des analyses.");
        } finally {
            setLoading(false);
        }
    };
    load();
  }, [drawName]);

  if (loading) return <StatsSkeleton />;

  if (error || !report) {
    return (
      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-3xl p-8 text-center">
        <Info className="mx-auto mb-4 text-amber-500" size={48} />
        <h3 className="text-lg font-black text-amber-700 dark:text-amber-300 mb-2">Donnees Insuffisantes</h3>
        <p className="text-sm text-amber-600 dark:text-amber-400">{error || "Veuillez importer ou synchroniser les resultats pour ce tirage."}</p>
      </div>
    );
  }

  const parityData = [
      { name: 'Pairs', value: report.parity.even },
      { name: 'Impairs', value: report.parity.odd },
  ];

  const lowHighData = [
      { name: 'Manque (1-45)', value: report.lowHigh.low },
      { name: 'Passe (46-90)', value: report.lowHigh.high },
  ];

  const renderZScoreGauge = (z: number) => {
      const clampedZ = Math.max(-4, Math.min(4, z));
      const percentage = ((clampedZ + 4) / 8) * 100;
      const isRandom = Math.abs(z) < 1.96;
      const color = isRandom ? 'bg-emerald-500' : 'bg-rose-500';
      
      return (
          <div className="mt-4">
              <div className="flex justify-between text-[10px] font-black text-slate-400 mb-2 uppercase tracking-widest">
                  <span>Aggregation (-4)</span>
                  <span className="text-slate-500">Mélange Idéal (0)</span>
                  <span>Dispersion (+4)</span>
              </div>
              <div className="h-6 w-full bg-slate-100 dark:bg-slate-700/50 rounded-2xl relative overflow-hidden border border-slate-200 dark:border-slate-800">
                  <div className="absolute top-0 bottom-0 left-[37.5%] right-[37.5%] bg-emerald-100 dark:bg-emerald-900/20 border-x border-emerald-200 dark:border-emerald-800"></div>
                  <div 
                      className={`absolute top-0 bottom-0 w-2 -ml-1 rounded-full transition-all duration-1000 ${color} shadow-lg border-2 border-white dark:border-slate-900 z-10`}
                      style={{ left: `${percentage}%` }}
                  ></div>
              </div>
              <div className="text-center mt-3">
                  <span className={`text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full border ${isRandom ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-rose-50 text-rose-600 border-rose-200'}`}>
                      Z-Score: {z}
                  </span>
              </div>
          </div>
      );
  };

  return (
    <div className="space-y-8 animate-fade-in">
        {/* OMBRES & COMPLÉMENTS */}
        {shadows && (
            <div className="bg-slate-900 text-white p-8 rounded-[3rem] shadow-2xl border border-slate-800 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><Target size={120} /></div>
                <h3 className="text-xl font-black mb-8 flex items-center gap-3">
                    <Layers className="text-indigo-400" /> Géométrie des Compléments
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-6 text-center">
                    <div className="bg-white/5 p-5 rounded-3xl border border-white/5 group hover:bg-white/10 transition-colors">
                        <div className="text-[9px] text-indigo-400 uppercase font-black tracking-widest mb-3">Modulo Somme</div>
                        <div className="text-3xl font-black">{shadows.sumModulo}</div>
                    </div>
                    <div className="bg-white/5 p-5 rounded-3xl border border-white/5 group hover:bg-white/10 transition-colors">
                        <div className="text-[9px] text-indigo-400 uppercase font-black tracking-widest mb-3">Complément 1er</div>
                        <div className="flex justify-center"><NumberBall number={shadows.firstCompliment} size="sm" /></div>
                    </div>
                    <div className="bg-white/5 p-5 rounded-3xl border border-white/5 group hover:bg-white/10 transition-colors">
                        <div className="text-[9px] text-indigo-400 uppercase font-black tracking-widest mb-3">Complément Dernier</div>
                        <div className="flex justify-center"><NumberBall number={shadows.lastCompliment} size="sm" /></div>
                    </div>
                    <div className="bg-white/5 p-5 rounded-3xl border border-white/5 group hover:bg-white/10 transition-colors">
                        <div className="text-[9px] text-indigo-400 uppercase font-black tracking-widest mb-3">Lien Écart</div>
                        <div className="text-3xl font-black text-rose-400">{shadows.gapLink}</div>
                    </div>
                    <div className="bg-white/5 p-5 rounded-3xl border border-white/5 group hover:bg-white/10 transition-colors">
                        <div className="text-[9px] text-indigo-400 uppercase font-black tracking-widest mb-3">Nombre d'Or</div>
                        <div className="text-3xl font-black text-amber-400">{shadows.goldenNumber}</div>
                    </div>
                </div>
            </div>
        )}

        {/* RUNS TEST (CYCLES) */}
        {report.runsTest && (
            <div className="bg-white dark:bg-gray-800 p-8 rounded-[3rem] shadow-xl border border-indigo-100 dark:border-indigo-900/50">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                    <div>
                        <h3 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                            <RotateCw className="text-indigo-600" /> Cycles & Entropie (Wald-Wolfowitz)
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 uppercase font-bold tracking-widest">Test de randomisation séquentielle</p>
                    </div>
                    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black border tracking-widest uppercase ${report.runsTest.isRandom ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-rose-50 text-rose-600 border-rose-200'}`}>
                        {report.runsTest.isRandom ? "Aléatoire Nominal" : "Biais Séquentiel Détecté"}
                    </span>
                </div>
                
                <div className="grid md:grid-cols-2 gap-12">
                    <div className="space-y-6">
                        <p className="text-sm text-slate-500 leading-relaxed font-medium">
                            Ce test évalue si les tirages suivent des <strong className="text-indigo-600">cycles naturels</strong>. Un biais séquentiel indique que les tirages ne sont pas parfaitement indépendants.
                        </p>
                        <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-3xl space-y-4 border border-slate-100 dark:border-slate-800">
                            <div className="flex justify-between items-center">
                                <span className="text-[10px] font-black text-slate-400 uppercase">Cycles Observés (R)</span>
                                <span className="text-sm font-black text-slate-800 dark:text-white">{report.runsTest.runs}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-[10px] font-black text-slate-400 uppercase">Espérance Théorique (μ)</span>
                                <span className="text-sm font-black text-slate-800 dark:text-white">{report.runsTest.expectedRuns.toFixed(1)}</span>
                            </div>
                            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                                <span className="text-[10px] font-black text-indigo-500 uppercase">Significativité (P-Value)</span>
                                <span className={`text-sm font-black ${report.runsTest.pValue < 0.05 ? 'text-rose-500' : 'text-emerald-500'}`}>
                                    {report.runsTest.pValue}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col justify-center">
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                             <Scale size={14}/> Qualité du Brassage Stochastique
                        </h4>
                        {renderZScoreGauge(report.runsTest.zScore)}
                        <div className="mt-8 p-5 bg-indigo-50 dark:bg-indigo-900/20 rounded-3xl border border-indigo-100 dark:border-indigo-800 flex items-start gap-4">
                            <Info className="text-indigo-600 shrink-0" size={20} />
                            <p className="text-xs text-indigo-700 dark:text-indigo-300 font-bold italic leading-relaxed">
                                "{report.runsTest.interpretation}"
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        )}

        <div className="grid md:grid-cols-2 gap-8">
            {/* PARITÉ */}
            <div className="bg-white dark:bg-gray-800 p-8 rounded-[3rem] shadow-xl border border-gray-100 dark:border-gray-700 relative overflow-hidden group">
                <h3 className="text-lg font-black text-slate-800 dark:text-white mb-8 text-center uppercase tracking-tighter">Équilibre de Parité</h3>
                <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie data={parityData} cx="50%" cy="50%" innerRadius={70} outerRadius={90} paddingAngle={8} dataKey="value">
                                {parityData.map((_, index) => <Cell key={index} fill={COLORS_PARITY[index % COLORS_PARITY.length]} stroke="none" />)}
                            </Pie>
                            <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', backgroundColor: '#0f172a', color: '#fff' }} />
                            <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }} />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
                <p className="text-center text-[10px] text-slate-400 font-bold mt-4 uppercase tracking-widest italic">Ratio idéal historique : 48% / 52%</p>
            </div>

            {/* ZONES LOW/HIGH */}
            <div className="bg-white dark:bg-gray-800 p-8 rounded-[3rem] shadow-xl border border-gray-100 dark:border-gray-700 relative overflow-hidden group">
                <h3 className="text-lg font-black text-slate-800 dark:text-white mb-8 text-center uppercase tracking-tighter">Répartition Manque/Passe</h3>
                <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie data={lowHighData} cx="50%" cy="50%" innerRadius={70} outerRadius={90} paddingAngle={8} dataKey="value">
                                {lowHighData.map((_, index) => <Cell key={index} fill={COLORS_LOWHIGH[index % COLORS_LOWHIGH.length]} stroke="none" />)}
                            </Pie>
                            <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', backgroundColor: '#0f172a', color: '#fff' }} />
                            <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }} />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
                 <p className="text-center text-[10px] text-slate-400 font-bold mt-4 uppercase tracking-widest italic">Analyse du spectre 1-45 vs 46-90</p>
            </div>
        </div>

        {/* SOMME SIGMA */}
        <div className="bg-white dark:bg-gray-800 p-8 rounded-[3rem] shadow-xl border border-gray-100 dark:border-gray-700 relative group">
            <div className="flex justify-between items-center mb-10">
                <div>
                    <h3 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-3 uppercase tracking-tighter">
                        <Activity className="text-indigo-600" /> Pulsation Sigma (Σ)
                    </h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">50 derniers tirages réels</p>
                </div>
            </div>
            <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={report.sumHistory} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                        <defs>
                            <linearGradient id="colorSum" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                                <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.05} />
                        <XAxis dataKey="date" tick={{fontSize: 9, fontWeight: 'bold'}} interval={4} axisLine={false} tickLine={false} />
                        <YAxis domain={['auto', 'auto']} hide />
                        <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', backgroundColor: '#0f172a', color: '#fff', fontSize: '10px' }} />
                        <ReferenceLine y={227.5} stroke="#ef4444" strokeDasharray="3 3" label={{ value: "Moyenne", fill: "#ef4444", fontSize: 9, fontWeight: 'black', position: 'insideTopRight' }} />
                        <Area type="monotone" dataKey="sum" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorSum)" name="Somme" />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </div>
    </div>
  );
};
