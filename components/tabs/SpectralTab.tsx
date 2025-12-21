import React, { useState, useEffect } from 'react';
import { calculateSpectralMetrics } from '../../services/mathService';
import { fetchResults } from '../../services/lotteryService';
import type { SpectralMetric, DrawResult } from '../../types';
import { NumberBall } from '../NumberBall';
import { ResponsiveContainer, LineChart, Line, YAxis, XAxis, CartesianGrid, Tooltip, Area, ComposedChart } from 'recharts';

interface SpectralTabProps {
  drawName: string;
}

export const SpectralTab: React.FC<SpectralTabProps> = ({ drawName }) => {
  const [data, setData] = useState<SpectralMetric[]>([]);
  const [latestDraw, setLatestDraw] = useState<DrawResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchResults(drawName)
        .then(({ data: results }) => {
            if (results.length > 0) setLatestDraw(results[0]);
            const metrics = calculateSpectralMetrics(results);
            setData(metrics);
            setLoading(false);
        })
        .catch(console.error);
  }, [drawName]);

  if (loading) {
      return (
          <div className="flex flex-col items-center justify-center h-64 gap-4 text-indigo-600 dark:text-indigo-400">
              <div className="animate-spin h-10 w-10 border-4 border-current border-t-transparent rounded-full"></div>
              <p className="animate-pulse font-bold">Analyse Spectrale FFT en cours...</p>
          </div>
      );
  }

  const strongCycles = data.slice(0, 9); 

  return (
    <div className="space-y-8 animate-fade-in">
        <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white p-6 rounded-xl shadow-lg relative overflow-hidden">
            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
            <div className="relative z-10">
                <h3 className="text-xl font-bold flex items-center gap-2 mb-2"><span className="text-2xl">🌊</span> Synthèse Spectrale Predictive</h3>
                <p className="text-sm text-blue-200">
                    Calcul de la convergence harmonique. Les zones en pointillés indiquent la probabilité d'oscillation pour les 5 prochains tirages.
                </p>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {strongCycles.map((metric) => {
                // Prepare data for history and projection with specific keys for styling
                const histData = metric.waveform.map((v, i) => ({ 
                    name: `T-${12-i}`, 
                    histVal: v, 
                    val: v 
                }));
                const lastVal = histData.length > 0 ? histData[histData.length - 1].val : 0;
                const projData = (metric.projection || []).map((v, i) => ({ 
                    name: `T+${i+1}`, 
                    projVal: v, 
                    val: v 
                }));
                
                // Merge data with a junction point for seamless transition between solid and dashed lines
                const combinedData = [
                    ...histData,
                    { name: 'NOW', histVal: lastVal, projVal: lastVal, val: lastVal },
                    ...projData
                ];

                return (
                    <div key={metric.number} className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm flex flex-col gap-4 group hover:border-indigo-500 transition-all">
                        <div className="flex justify-between items-center">
                            <NumberBall number={metric.number} size="sm" />
                            <div className="text-right">
                                <div className="text-[10px] font-black uppercase text-gray-400">Énergie</div>
                                <div className="text-lg font-black text-indigo-600 dark:text-indigo-400">{metric.energy}%</div>
                            </div>
                        </div>
                        
                        <div className="h-32 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={combinedData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.1} />
                                    <XAxis dataKey="name" hide />
                                    <YAxis domain={[-1.5, 1.5]} hide />
                                    <Tooltip 
                                        contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: '8px', fontSize: '10px', color: '#fff' }}
                                        itemStyle={{ color: '#818cf8' }}
                                    />
                                    <Area type="monotone" dataKey="val" fill="#6366f1" fillOpacity={0.1} stroke="none" connectNulls />
                                    {/* Historical Solid Line */}
                                    <Line 
                                        type="monotone" 
                                        dataKey="histVal" 
                                        stroke="#6366f1" 
                                        strokeWidth={2} 
                                        dot={false}
                                        connectNulls
                                    />
                                    {/* Projected Dashed Line */}
                                    <Line 
                                        type="monotone" 
                                        dataKey="projVal" 
                                        stroke="#6366f1" 
                                        strokeWidth={2} 
                                        dot={false}
                                        strokeDasharray="5 5"
                                        connectNulls
                                    />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                        
                        <div className="flex justify-between text-[10px] font-bold text-gray-500 border-t pt-2">
                            <span>Cycle: ~{metric.dominantPeriod}t</span>
                            <span className="text-indigo-500">Projection ACTIVE</span>
                        </div>
                    </div>
                );
            })}
        </div>
    </div>
  );
};
