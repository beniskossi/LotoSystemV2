import React, { useState, useEffect } from 'react';
import { fetchResults } from '../../services/lotteryService';
import { getSeasonalAffinity, getCyclicCandidates, getDayAffinity, type CyclicCandidate } from '../../services/temporalAnalysisService';
import { NumberBall } from '../NumberBall';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from 'recharts';

interface TemporalTabProps {
    drawName: string;
}

export const TemporalTab: React.FC<TemporalTabProps> = ({ drawName }) => {
    const [seasonalData, setSeasonalData] = useState<{ monthIndex: number, topNumbers: any[] } | null>(null);
    const [cyclicData, setCyclicData] = useState<CyclicCandidate[]>([]);
    const [dayData, setDayData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [rhythms, setRhythms] = useState<Record<number, boolean[]>>({});

    const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const { data: history } = await fetchResults(drawName);
                
                const seasonal = getSeasonalAffinity(history);
                setSeasonalData(seasonal);

                const cycles = await getCyclicCandidates(drawName, history);
                setCyclicData(cycles.slice(0, 6)); // Top 6 cycles précis

                // Récupération jour approximatif via le nom ou dernier tirage
                const dayStats = getDayAffinity(history, drawName);
                setDayData(dayStats.slice(0, 10));

                // Construire les rythmes pour les top cycles (20 derniers tirages)
                const recentHistory = history.slice(0, 20).reverse();
                const rhythmMap: Record<number, boolean[]> = {};
                
                cycles.slice(0, 6).forEach(c => {
                    rhythmMap[c.number] = recentHistory.map(draw => draw.gagnants.includes(c.number));
                });
                setRhythms(rhythmMap);

            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [drawName]);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-64 gap-4">
                <div className="animate-spin text-4xl">⏳</div>
                <p className="font-bold text-gray-500 animate-pulse">Synchronisation Temporelle...</p>
                <div className="text-xs text-gray-400">Analyse des cycles et de la saisonnalité</div>
            </div>
        );
    }

    const currentMonthName = seasonalData ? MONTHS[seasonalData.monthIndex] : '';

    // Préparation données Radar (Comparaison profil temporel global)
    // On agrège les scores des tops numéros pour voir quelle force domine
    const radarData = [
        { subject: 'Cycles (Maths)', A: cyclicData.reduce((acc, c) => acc + c.score, 0) / Math.max(1, cyclicData.length), fullMark: 100 },
        { subject: 'Saison (Mois)', A: (seasonalData?.topNumbers[0]?.count || 0) * 10, fullMark: 100 },
        { subject: 'Momentum (Jour)', A: (dayData[0]?.score || 0) * 2, fullMark: 100 },
    ];

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Header */}
            <div className="bg-gradient-to-r from-teal-800 to-emerald-900 text-white p-6 rounded-xl shadow-lg border border-teal-600/30 relative overflow-hidden">
                <div className="absolute -right-10 -top-10 text-9xl opacity-10">🕰️</div>
                <div className="flex flex-col md:flex-row justify-between items-center gap-4 relative z-10">
                    <div>
                        <h3 className="text-2xl font-bold flex items-center gap-2">
                            Analyse Temporelle
                        </h3>
                        <p className="text-teal-100 text-sm mt-1 max-w-lg">
                            Les algorithmes "Sniper" recherchent la convergence entre le cycle mathématique court et la saisonnalité.
                        </p>
                    </div>
                    <div className="bg-white/10 p-3 rounded-lg backdrop-blur-sm border border-white/20 text-center min-w-[120px]">
                        <div className="text-[10px] uppercase text-teal-200 font-bold tracking-wider">Mois Actuel</div>
                        <div className="text-2xl font-bold">{currentMonthName}</div>
                    </div>
                </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
                
                {/* RADAR CHART (Profil du Tirage) */}
                <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 flex flex-col items-center justify-center">
                    <h4 className="font-bold text-gray-700 dark:text-gray-300 text-sm mb-2">Profil Temporel Global</h4>
                    <div className="h-48 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                                <PolarGrid stroke="#e5e7eb" />
                                <PolarAngleAxis dataKey="subject" tick={{ fill: '#9ca3af', fontSize: 10, fontWeight: 'bold' }} />
                                <PolarRadiusAxis angle={30} domain={[0, 'auto']} tick={false} axisLine={false} />
                                <Radar name="Force" dataKey="A" stroke="#14b8a6" strokeWidth={2} fill="#14b8a6" fillOpacity={0.4} />
                                <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: 'none', color: '#fff', borderRadius: '8px' }} />
                            </RadarChart>
                        </ResponsiveContainer>
                    </div>
                    <p className="text-[10px] text-gray-400 text-center italic mt-2">Indique le facteur dominant pour ce tirage.</p>
                </div>

                {/* HORLOGES DE PRÉCISION (Cycles) */}
                <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-indigo-200 dark:border-indigo-900">
                    <div className="flex justify-between items-center mb-4">
                        <h4 className="font-bold text-indigo-800 dark:text-indigo-300 flex items-center gap-2">
                            <span>⏱️</span> Horloges de Précision (Cycles Stables)
                        </h4>
                        <span className="text-[10px] bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 px-2 py-1 rounded-full uppercase font-bold">Sniper Ready</span>
                    </div>
                    
                    {cyclicData.length === 0 ? (
                        <div className="text-center p-8 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-dashed text-gray-400 text-sm">
                            Aucun cycle de haute précision détecté. Le marché est volatile.
                        </div>
                    ) : (
                        <div className="grid gap-3">
                            {cyclicData.map((cycle) => {
                                const progress = Math.min(100, (cycle.gap / cycle.avg) * 100);
                                const isOverdue = cycle.gap > cycle.avg;
                                const rhythm = rhythms[cycle.number] || [];

                                return (
                                    <div key={cycle.number} className="flex flex-col sm:flex-row items-center gap-4 p-3 bg-gray-50 dark:bg-gray-700/30 rounded-lg border border-gray-200 dark:border-gray-700">
                                        
                                        {/* Number & Score */}
                                        <div className="flex items-center gap-3 min-w-[80px]">
                                            <NumberBall number={cycle.number} size="md" />
                                            <div className="flex flex-col">
                                                <span className="text-xs font-bold text-green-600 dark:text-green-400">{Math.round(cycle.score)}pts</span>
                                                <span className="text-[9px] text-gray-400 uppercase">Confiance</span>
                                            </div>
                                        </div>

                                        {/* Rhythm Visualizer */}
                                        <div className="flex-1 w-full">
                                            <div className="flex justify-between text-xs mb-1">
                                                <span className="font-bold text-gray-600 dark:text-gray-300">Cycle ~{cycle.avg}</span>
                                                <span className={`font-mono font-bold ${isOverdue ? 'text-red-500 animate-pulse' : 'text-indigo-500'}`}>
                                                    Actuel: {cycle.gap} {isOverdue ? '(!)' : ''}
                                                </span>
                                            </div>
                                            
                                            {/* Nouvelle Timeline Visuelle */}
                                            <div className="flex items-center justify-between gap-0.5 bg-gray-200 dark:bg-gray-800/50 p-1 rounded-full mb-1">
                                                {rhythm.map((isHit, idx) => (
                                                    <div 
                                                        key={idx} 
                                                        className={`w-full h-1.5 rounded-full ${isHit ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}
                                                        title={isHit ? 'Sorti' : 'Absent'}
                                                    ></div>
                                                ))}
                                            </div>
                                            
                                            {/* Bar de progression du cycle (Utilisation de la variable 'progress' pour fixer l'erreur TS) */}
                                            <div className="w-full bg-gray-300 dark:bg-gray-600 h-1 rounded-full mt-1">
                                                <div 
                                                    className={`h-full rounded-full ${isOverdue ? 'bg-red-500' : 'bg-blue-500'}`} 
                                                    style={{ width: `${progress}%` }}
                                                ></div>
                                            </div>
                                            
                                            <div className="flex justify-between text-[9px] text-gray-400 font-mono mt-1">
                                                <span>T-20</span>
                                                <span>Cycle {Math.round(progress)}%</span>
                                                <span>Aujourd'hui</span>
                                            </div>
                                        </div>

                                        {/* Stability Badge */}
                                        <div className="text-center min-w-[60px]">
                                            <div className={`text-[10px] font-bold px-2 py-1 rounded border ${cycle.stdDev < 2 ? 'bg-green-100 text-green-800 border-green-200' : 'bg-yellow-100 text-yellow-800 border-yellow-200'}`}>
                                                ±{cycle.stdDev.toFixed(1)}
                                            </div>
                                            <span className="text-[9px] text-gray-400">Stabilité</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
                {/* Saisonnalité Bar Chart */}
                <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                    <h4 className="font-bold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
                        <span>📅</span> Top {currentMonthName} (Historique)
                    </h4>
                    
                    <div className="space-y-3">
                        {seasonalData?.topNumbers.slice(0, 5).map((item, idx) => (
                            <div key={item.number} className="relative group">
                                <div className="flex items-center justify-between z-10 relative">
                                    <div className="flex items-center gap-3">
                                        <span className={`text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full ${idx===0 ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-500'}`}>#{idx+1}</span>
                                        <NumberBall number={item.number} size="sm" />
                                    </div>
                                    <span className="text-xs font-bold text-teal-600 dark:text-teal-400">{item.count} sorties</span>
                                </div>
                                <div className="absolute bottom-0 left-0 h-1 bg-teal-100 dark:bg-teal-900/30 w-full rounded-full mt-1">
                                    <div className="h-full bg-teal-500 rounded-full" style={{ width: `${(item.count / seasonalData.topNumbers[0].count) * 100}%` }}></div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Analyse Journalière */}
                <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                    <h4 className="font-bold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
                        <span>📈</span> Momentum du Jour
                    </h4>
                    <p className="text-xs text-gray-500 mb-4">Numéros ayant une forte affinité récente avec ce tirage spécifique.</p>
                    <div className="h-60 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={dayData.slice(0, 8)} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                                <defs>
                                    <linearGradient id="colorMomentum" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#0f766e" stopOpacity={0.8}/>
                                        <stop offset="95%" stopColor="#0f766e" stopOpacity={0.3}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.1} />
                                <XAxis dataKey="number" tick={{fontSize: 12, fontWeight: 'bold'}} />
                                <YAxis hide />
                                <Tooltip 
                                    contentStyle={{ backgroundColor: '#1f2937', border: 'none', color: '#fff', borderRadius: '8px' }}
                                    cursor={{ fill: 'transparent' }}
                                />
                                <Bar dataKey="score" fill="url(#colorMomentum)" radius={[4, 4, 0, 0]} name="Score Momentum" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        </div>
    );
};
