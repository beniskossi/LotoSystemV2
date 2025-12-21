import React, { useState } from 'react';
import { SpatialTab } from './SpatialTab';
import { NetworkTab } from './NetworkTab';
import { ClusteringTab } from './ClusteringTab';
import { DecisionTreeTab } from './DecisionTreeTab';
import { Grid, Share2, Users, GitBranch } from 'lucide-react';

interface TopologyHubProps { drawName: string; }

export const TopologyHub: React.FC<TopologyHubProps> = ({ drawName }) => {
    const [subTab, setSubTab] = useState<'spatial' | 'network' | 'clustering' | 'decision'>('spatial');

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex bg-slate-100 dark:bg-slate-800/50 p-1.5 rounded-[2rem] w-fit border border-slate-200 dark:border-slate-700 overflow-x-auto scrollbar-hide max-w-full shadow-inner">
                <button 
                    onClick={() => setSubTab('spatial')} 
                    className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 whitespace-nowrap ${subTab === 'spatial' ? 'bg-white dark:bg-gray-700 shadow-md text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}
                >
                    <Grid size={16}/> Géométrie
                </button>
                <button 
                    onClick={() => setSubTab('network')} 
                    className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 whitespace-nowrap ${subTab === 'network' ? 'bg-white dark:bg-gray-700 shadow-md text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}
                >
                    <Share2 size={16}/> Réseau
                </button>
                <button 
                    onClick={() => setSubTab('clustering')} 
                    className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 whitespace-nowrap ${subTab === 'clustering' ? 'bg-white dark:bg-gray-700 shadow-md text-indigo-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}
                >
                    <Users size={16}/> Profils
                </button>
                <button 
                    onClick={() => setSubTab('decision')} 
                    className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 whitespace-nowrap ${subTab === 'decision' ? 'bg-white dark:bg-gray-700 shadow-md text-emerald-600 dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}
                >
                    <GitBranch size={16}/> Décision
                </button>
            </div>
            
            <div className="animate-slide-up transition-all duration-500">
                {subTab === 'spatial' && <SpatialTab drawName={drawName} />}
                {subTab === 'network' && <NetworkTab drawName={drawName} />}
                {subTab === 'clustering' && <ClusteringTab drawName={drawName} />}
                {subTab === 'decision' && <DecisionTreeTab drawName={drawName} />}
            </div>
        </div>
    );
};
