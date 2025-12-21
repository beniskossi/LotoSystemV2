import React, { useState, useEffect } from 'react';
import { PredictionTab } from './PredictionTab';
import { MetaAnalystTab } from './MetaAnalystTab';
import { IntelligenceTab } from './IntelligenceTab';
import { OrchestrationTab } from './OrchestrationTab';
import { fetchResults } from '../../services/lotteryService';
import { detectGameRegime } from '../../services/mathService';
import { Sparkles, Medal, BrainCircuit, Network, Zap, Waves, AlertTriangle, ShieldCheck } from 'lucide-react';

interface OracleHubProps { drawName: string; }

export const OracleHub: React.FC<OracleHubProps> = ({ drawName }) => {
    const [subTab, setSubTab] = useState<'oracle' | 'platinum' | 'intel' | 'orch'>('oracle');
    const [regime, setRegime] = useState<{ regime: string, hurst: number }>({ regime: 'NOMINAL', hurst: 0.5 });

    useEffect(() => {
        fetchResults(drawName).then(({ data }) => {
            if (data.length > 10) setRegime(detectGameRegime(data));
        });
    }, [drawName]);

    const subTabs = [
        { id: 'oracle', label: 'Oracle Base', icon: <Sparkles size={16}/>, color: 'text-indigo-500', bg: 'hover:bg-indigo-50' },
        { id: 'platinum', label: 'Platinum Fusion', icon: <Medal size={16}/>, color: 'text-amber-500', bg: 'hover:bg-amber-50' },
        { id: 'intel', label: 'IA Narrative', icon: <BrainCircuit size={16}/>, color: 'text-emerald-500', bg: 'hover:bg-emerald-50' },
        { id: 'orch', label: 'Orchestration', icon: <Network size={16}/>, color: 'text-pink-500', bg: 'hover:bg-pink-50' }
    ];

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                <div className="flex bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-[2.5rem] w-fit border border-slate-200 dark:border-slate-700 overflow-x-auto scrollbar-hide max-w-full shadow-inner">
                    {subTabs.map((tab) => (
                        <button 
                            key={tab.id}
                            onClick={() => setSubTab(tab.id as any)} 
                            className={`
                                px-6 py-3.5 rounded-[1.8rem] text-[10px] font-black uppercase tracking-widest transition-all duration-300 flex items-center gap-3 whitespace-nowrap
                                ${subTab === tab.id 
                                    ? 'bg-white dark:bg-slate-700 shadow-xl text-slate-900 dark:text-white scale-105' 
                                    : `text-slate-400 ${tab.bg} dark:hover:bg-slate-800`
                                }
                            `}
                        >
                            <span className={subTab === tab.id ? tab.color : ''}>{tab.icon}</span>
                            {tab.label}
                        </button>
                    ))}
                </div>
                
                <div className={`flex items-center gap-3 px-6 py-2 rounded-2xl border ${regime.regime === 'CHAOS' ? 'bg-rose-50 border-rose-200 text-rose-600 animate-pulse' : 'bg-indigo-50 border-indigo-100 text-indigo-700'}`}>
                    {regime.regime === 'CHAOS' ? <AlertTriangle size={16}/> : <ShieldCheck size={16}/>}
                    <span className="text-[10px] font-black uppercase">Régime {regime.regime} (H={regime.hurst.toFixed(2)})</span>
                </div>
            </div>

            <div className="animate-slide-up transition-all duration-500">
                {subTab === 'oracle' ? <PredictionTab drawName={drawName} /> : 
                 subTab === 'platinum' ? <MetaAnalystTab drawName={drawName} /> : 
                 subTab === 'intel' ? <IntelligenceTab drawName={drawName} /> : 
                 <OrchestrationTab drawName={drawName} />}
            </div>
        </div>
    );
};
