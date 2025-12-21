import { useState, useEffect, useMemo } from 'react';
import { calculateSpatialMetrics, getBarycenterTrajectory, type BarycenterPoint } from '../../services/spatialService';
import { predictBarycenterShift } from '../../services/mathService';
import { fetchResults } from '../../services/lotteryService';
import type { SpatialMetrics, DrawResult } from '../../types';
import { NumberBall } from '../NumberBall';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList, Line, ComposedChart, Scatter, ReferenceLine } from 'recharts';
import { Target, TrendingUp, Info, Activity, MoveUpRight } from 'lucide-react';

interface SpatialTabProps {
  drawName: string;
}

export function SpatialTab({ drawName }: SpatialTabProps) {
  const [metrics, setMetrics] = useState<SpatialMetrics | null>(null);
  const [trajectory, setTrajectory] = useState<BarycenterPoint[]>([]);
  const [lastDraw, setLastDraw] = useState<DrawResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    async function load() {
        try {
            const { data: results } = await fetchResults(drawName);
            const spatialMetrics = await calculateSpatialMetrics(drawName); 
            const traj = getBarycenterTrajectory(results, 10);
            
            setMetrics(spatialMetrics);
            setTrajectory(traj);
            if (results.length > 0) setLastDraw(results[0]);
        } catch(e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }
    load();
  }, [drawName]);

  const shift = useMemo(() => {
    if (trajectory.length < 3) return null;
    return predictBarycenterShift(trajectory);
  }, [trajectory]);

  if (loading || !metrics) {
      return (
          <div className="flex justify-center items-center h-64 animate-pulse text-gray-500">
              Analyse Géométrique en cours...
          </div>
      );
  }

  const decadeDensity = Array(9).fill(0).map((_, i) => {
      const start = i * 10 + 1;
      const end = start + 9;
      let count = 0;
      for(let n=start; n<=end; n++) { count += metrics.gridDensity[n] || 0; }
      return { label: `${start}-${end}`, count, index: i };
  });
  
  const coldSpot = [...decadeDensity].sort((a,b) => a.count - b.count)[0];
  const gridCols = 10;

  function getConstellationPath() {
      if (!lastDraw) return '';
      const points = lastDraw.gagnants.map(n => {
          const col = (n - 1) % 10;
          const row = Math.floor((n - 1) / 10);
          return { col, row };
      }).sort((a,b) => (a.row * 10 + a.col) - (b.row * 10 + b.col));

      const coords = points.map(p => {
          const x = (p.col * 10) + 5;
          const y = (p.row * 11.11) + 5.5;
          return `${x},${y}`;
      });
      return coords.join(' ');
  }

  const constellationPoints = getConstellationPath();

  const chartData = trajectory.map(p => ({
      x: p.x,
      y: 8 - p.y, 
      index: p.drawIndex,
      label: p.drawIndex === 0 ? 'T' : `T-${p.drawIndex}`
  })).reverse(); 

  return (
    <div className="space-y-8 animate-fade-in pb-20">
        <div className="bg-white dark:bg-gray-800 p-8 rounded-[2.5rem] shadow-xl border border-gray-100 dark:border-gray-700 flex flex-col md:flex-row justify-between items-center gap-8">
            <div>
                <h3 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                    <Target className="text-indigo-600" size={28} /> Analyse Géométrique
                </h3>
                <p className="text-xs text-gray-400 mt-1 uppercase font-bold tracking-widest opacity-60">Distribution spatiale et dérive gravitationnelle</p>
            </div>
            {shift && (
                <div className="bg-indigo-600 text-white px-6 py-3 rounded-2xl shadow-xl flex items-center gap-4 animate-pulse border border-indigo-400/30">
                    <MoveUpRight size={20} className="text-indigo-200" />
                    <div>
                        <div className="text-[10px] font-black uppercase opacity-70">Shift Extrapolé</div>
                        <div className="text-sm font-black">Coordonnées: {shift.x.toFixed(1)}, {shift.y.toFixed(1)}</div>
                    </div>
                </div>
            )}
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
            <div className="bg-white dark:bg-gray-800 p-8 rounded-[3.5rem] shadow-sm border border-gray-200 dark:border-gray-700 flex flex-col items-center relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-5"><Activity size={60}/></div>
                <div className="flex justify-between w-full mb-8 items-center z-10">
                    <h4 className="font-black text-gray-700 dark:text-gray-300 uppercase text-xs tracking-widest">Carte Thermique Stochastique</h4>
                    <div className="flex gap-2 items-center">
                        <div className="w-2 h-2 rounded-full bg-red-500 animate-ping"></div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Flux J-0</span>
                    </div>
                </div>
                
                <div className="relative w-full max-w-[420px] aspect-[10/9]">
                    <svg className="absolute inset-0 w-full h-full z-10 pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                        <polygon points={constellationPoints} fill="rgba(99, 102, 241, 0.1)" stroke="#6366f1" strokeWidth="0.5" strokeDasharray="1 1" />
                        {metrics.barycenter && (
                            <>
                                <circle cx={(metrics.barycenter.x * 10) + 5} cy={(metrics.barycenter.y * 11.11) + 5.5} r="1.5" fill="#6366f1" />
                                {shift && (
                                    <line 
                                        x1={(metrics.barycenter.x * 10) + 5} y1={(metrics.barycenter.y * 11.11) + 5.5}
                                        x2={(shift.x * 10) + 5} y2={(shift.y * 11.11) + 5.5}
                                        stroke="#ef4444" strokeWidth="0.8" strokeDasharray="1"
                                    />
                                )}
                            </>
                        )}
                    </svg>

                    <div className="grid gap-1 h-full" style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}>
                        {Array.from({ length: 90 }, (_, i) => i + 1).map(num => {
                            const density = metrics.gridDensity[num] || 0;
                            const maxDensity = Math.max(...metrics.gridDensity);
                            const intensity = maxDensity > 0 ? density / maxDensity : 0;
                            
                            let bg = 'bg-slate-50 dark:bg-slate-900/50';
                            let text = 'text-slate-300';
                            const isWinner = lastDraw?.gagnants.includes(num);

                            if (intensity > 0.2) { bg = 'bg-indigo-50 dark:bg-indigo-900/10'; text = 'text-indigo-300'; }
                            if (intensity > 0.5) { bg = 'bg-indigo-200 dark:bg-indigo-800'; text = 'text-white'; }
                            if (intensity > 0.8) { bg = 'bg-indigo-600 text-white'; text = 'text-white font-black'; }

                            if (isWinner) {
                                bg = 'bg-emerald-500 text-white shadow-lg z-20 scale-110';
                                text = 'text-white font-black';
                            }

                            return (
                                <div key={num} className={`rounded-sm flex items-center justify-center text-[9px] border border-white/5 transition-all ${bg} ${text}`}>
                                    {num}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-8 rounded-[3.5rem] shadow-sm border border-gray-200 dark:border-gray-700">
                <h4 className="font-black text-gray-700 dark:text-gray-300 mb-8 flex items-center gap-3">
                    <TrendingUp className="text-indigo-600" size={20} /> Trajectoire Dynamique
                </h4>
                <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={chartData} margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" opacity={0.05} />
                            <XAxis type="number" dataKey="x" domain={[0, 9]} hide />
                            <YAxis type="number" dataKey="y" domain={[0, 8]} hide />
                            <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ backgroundColor: '#1f2937', border: 'none', color: '#fff', borderRadius: '16px' }} />
                            <Line dataKey="y" stroke="#6366f1" strokeWidth={3} dot={false} animationDuration={1500} />
                            <Scatter name="Tirages" dataKey="y" fill="#6366f1">
                                <LabelList dataKey="label" position="top" fontSize={9} fontWeight="bold" fill="#94a3b8" />
                            </Scatter>
                            {shift && (
                                <ReferenceLine x={shift.x} y={8 - shift.y} stroke="#ef4444" strokeDasharray="3 3" />
                            )}
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
                <div className="mt-8 p-5 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-800 flex items-start gap-4 shadow-inner">
                    <Info size={20} className="text-indigo-500 shrink-0 mt-1" />
                    <p className="text-[11px] text-indigo-700 dark:text-indigo-300 leading-relaxed font-bold italic">
                        Le point de dérive extrapolée (rouge) indique la zone de pression gravitationnelle pour le prochain tirage. Privilégiez les numéros adjacents à ce vecteur de shift.
                    </p>
                </div>
            </div>
        </div>
    </div>
  );
}
