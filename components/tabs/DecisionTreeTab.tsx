import React, { useState, useEffect, useMemo } from 'react';
import { runDecisionForest } from '../../services/decisionTreeService';
import type { ForestVote, DecisionNode } from '../../types';
import { NumberBall } from '../NumberBall';
import { useToast } from '../ui/Toast';
import { Activity, BarChart3, Binary, LayoutGrid, Network, Cpu, Microscope } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, CartesianGrid } from 'recharts';

interface DecisionTreeTabProps { drawName: string; }

const TreeVisualizer: React.FC<{ node: DecisionNode; x: number; y: number; level: number; spread: number }> = ({ node, x, y, level, spread }) => {
    const isLeaf = node.type === 'result';
    const childY = y + 80;

    // Protection contre les branches de rejet massives pour la clarté
    if (isLeaf && node.value === 0 && level > 2) return null;

    const strokeColor = node.value === 1 ? '#10b981' : '#334155';

    return (
        <g className="animate-fade-in group">
            {!isLeaf && node.children && (
                <>
                    <line x1={x} y1={y} x2={x - spread} y2={childY} className="stroke-slate-700 stroke-[1.5] transition-all" strokeDasharray="4 2" />
                    <line x1={x} y1={y} x2={x + spread} y2={childY} className="stroke-slate-700 stroke-[1.5] transition-all" />
                    <TreeVisualizer node={node.children[0]} x={x - spread} y={childY} level={level + 1} spread={spread / 1.8} />
                    <TreeVisualizer node={node.children[1]} x={x + spread} y={childY} level={level + 1} spread={spread / 1.8} />
                </>
            )}

            <circle cx={x} cy={y} r={isLeaf ? 22 : 18} className={`${isLeaf ? (node.value === 1 ? 'fill-emerald-500' : 'fill-slate-800') : 'fill-slate-900'} stroke-slate-600 stroke-2 transition-all hover:scale-125 cursor-help shadow-xl`} />
            
            <text x={x} y={y + 4} textAnchor="middle" className="fill-white font-black text-[8px] uppercase tracking-tighter pointer-events-none">
                {isLeaf ? (node.value === 1 ? '🎯' : '✖') : node.label?.substring(0, 8)}
            </text>

            <title>{`${node.label}\nSamples: ${node.samples}\nGain: ${node.gain || 'N/A'}`}</title>
        </g>
    );
};

export const DecisionTreeTab: React.FC<DecisionTreeTabProps> = ({ drawName }) => {
    const { showToast } = useToast();
    const [candidates, setCandidates] = useState<ForestVote[]>([]);
    const [selectedCandidate, setSelectedCandidate] = useState<ForestVote | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => { load(); }, [drawName]);

    const load = async () => {
        setLoading(true);
        try {
            const res = await runDecisionForest(drawName);
            setCandidates(res);
            if (res.length > 0) setSelectedCandidate(res[0]);
        } catch (e) { showToast("Erreur Pipeline IA", "error"); } finally { setLoading(false); }
    };

    const importanceData = useMemo(() => {
        if (!selectedCandidate) return [];
        return Object.entries(selectedCandidate.features).map(([key, val]) => ({
            name: key.replace('is', '').replace('has', ''),
            val: val ? 100 : 0
        })).filter(x => x.val > 0);
    }, [selectedCandidate]);

    if (loading) return (
        <div className="flex flex-col items-center justify-center p-20 gap-8 animate-fade-in bg-slate-900/50 rounded-[3rem] border border-slate-800 border-dashed">
            <div className="relative">
                <div className="w-24 h-24 border-4 border-slate-800 border-t-indigo-500 rounded-full animate-spin"></div>
                <Network className="absolute inset-0 m-auto text-indigo-500 w-10 h-10 animate-pulse" />
            </div>
            <div className="text-center">
                <p className="font-black text-indigo-500 uppercase tracking-[0.4em] text-sm">Pruning Stochastic Forest...</p>
                <p className="text-slate-500 text-[10px] font-bold mt-2 uppercase tracking-widest italic">Analyse des branches de décision v4.0</p>
            </div>
        </div>
    );

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="bg-slate-900 p-8 rounded-[3rem] border border-slate-800 shadow-2xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:rotate-12 transition-transform duration-700"><Binary size={120} /></div>
                <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-3"><Microscope className="text-indigo-400" size={20} /><h3 className="text-xs font-black uppercase tracking-[0.3em] text-indigo-300">Stochastic Inference Lab</h3></div>
                    <h2 className="text-4xl font-black text-white tracking-tighter leading-none">Arbre de <span className="text-indigo-400">Décision</span></h2>
                    <p className="text-slate-400 mt-4 text-sm font-medium max-w-xl italic border-l-2 border-indigo-500 pl-4">Régression logistique par maximisation du Gain d'Information Entropy-based.</p>
                </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-8">
                <div className="lg:col-span-3 bg-white dark:bg-slate-800 p-8 rounded-[3rem] border shadow-sm max-h-[600px] overflow-y-auto custom-scrollbar">
                    <h4 className="font-black text-[10px] mb-6 uppercase tracking-widest text-slate-400 flex items-center gap-2"><LayoutGrid size={14}/> Candidats Isoles</h4>
                    <div className="space-y-3">
                        {candidates.map(c => (
                            <button key={c.candidate} onClick={() => setSelectedCandidate(c)} className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all transform active:scale-95 ${selectedCandidate?.candidate === c.candidate ? 'bg-indigo-600 border-indigo-400 text-white shadow-xl' : 'bg-slate-50 dark:bg-slate-900 border-transparent hover:border-slate-200'}`}>
                                <div className="flex items-center gap-4"><NumberBall number={c.candidate} size="sm" selected={selectedCandidate?.candidate === c.candidate} /><span className="font-black text-sm">N°{c.candidate}</span></div>
                                <div className="text-right"><span className="font-black text-xs">{Math.round(c.score)}</span></div>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="lg:col-span-9 space-y-8">
                    <div className="bg-slate-950 p-10 rounded-[4rem] shadow-2xl border border-slate-800 min-h-[500px] flex flex-col items-center relative overflow-hidden">
                        <div className="absolute top-8 left-8 flex items-center gap-3"><div className="p-2 bg-indigo-500/20 rounded-xl text-indigo-400"><Cpu size={16}/></div><span className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">Logic Path Visualization</span></div>
                        {selectedCandidate ? (
                            <div className="w-full flex flex-col items-center">
                                <div className="mb-12 px-8 py-3 bg-white/5 border border-white/10 rounded-full text-white text-[10px] font-black uppercase tracking-widest shadow-2xl backdrop-blur-md">Vecteur d'Inférence N°{selectedCandidate.candidate}</div>
                                <svg viewBox="0 0 700 450" className="w-full h-full max-w-[600px] overflow-visible">
                                    <TreeVisualizer node={selectedCandidate.decisionPath} x={350} y={60} level={0} spread={180} />
                                </svg>
                            </div>
                        ) : <div className="flex flex-col items-center justify-center h-full text-slate-700"><Activity size={60} className="mb-6 opacity-10" /><p className="font-black text-xs uppercase tracking-widest">Sélectionnez une cible pour autopsier son arbre.</p></div>}
                    </div>

                    {selectedCandidate && (
                        <div className="grid md:grid-cols-2 gap-8">
                            <div className="bg-white dark:bg-slate-800 p-8 rounded-[3rem] border border-slate-100 dark:border-slate-700 shadow-sm">
                                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-8 flex items-center gap-2"><BarChart3 size={14}/> ADN des Features</h4>
                                <div className="h-48 w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={importanceData} layout="vertical">
                                            <CartesianGrid strokeDasharray="3 3" horizontal={false} opacity={0.05} /><XAxis type="number" hide /><YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 9, fontWeight: 'black', fill: '#94a3b8' }} axisLine={false} /><Tooltip cursor={{ fill: 'transparent' }} content={() => null} />
                                            <Bar dataKey="val" radius={[0, 4, 4, 0]} barSize={14}>{importanceData.map((entry, index) => <Cell key={index} fill="#6366f1" />)}</Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                            <div className="bg-indigo-600 text-white p-8 rounded-[3rem] shadow-xl relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-8 opacity-20"><Binary size={40}/></div>
                                <h4 className="text-xl font-black mb-4">Verdict de l'Oracle</h4>
                                <p className="text-indigo-100 text-sm italic font-medium leading-relaxed border-l-2 border-white/30 pl-6">
                                    "Le candidat {selectedCandidate.candidate} présente une divergence entropique validée par {selectedCandidate.score} points de décision. La trajectoire stochastique favorise un retour à la moyenne immédiat."
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
