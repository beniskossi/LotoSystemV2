import React, { useState } from 'react';
import { DataTab } from './DataTab';
import { HistoryTab } from './HistoryTab';
import { Database, BookOpen, Microscope, Sparkles } from 'lucide-react';

interface FluxHubProps { drawName: string; }

export const FluxHub: React.FC<FluxHubProps> = ({ drawName }) => {
    const [subTab, setSubTab] = useState<'results' | 'journal'>('results');

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                <div className="flex bg-slate-100 dark:bg-slate-800/50 p-1.5 rounded-[2rem] w-fit border border-slate-200 dark:border-slate-700 shadow-inner">
                    <button 
                        onClick={() => setSubTab('results')}
                        className={`px-8 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-3 ${subTab === 'results' ? 'bg-white dark:bg-slate-700 shadow-xl text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                        <Database size={16}/> Registre Master
                    </button>
                    <button 
                        onClick={() => setSubTab('journal')}
                        className={`px-8 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-3 ${subTab === 'journal' ? 'bg-white dark:bg-slate-700 shadow-xl text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                        <Microscope size={16}/> Audit Oracle
                    </button>
                </div>

                <div className="hidden lg:flex items-center gap-2 px-4 py-2 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 rounded-2xl border border-emerald-100 dark:border-emerald-800">
                    <Sparkles size={14} className="animate-pulse" />
                    <span className="text-[10px] font-black uppercase">Flux Cloud Synchronisé</span>
                </div>
            </div>

            <div className="animate-slide-up transition-all duration-500">
                {subTab === 'results' ? <DataTab drawName={drawName} /> : <HistoryTab drawName={drawName} />}
            </div>
        </div>
    );
};
