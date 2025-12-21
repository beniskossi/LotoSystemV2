import { useState, useEffect, useMemo } from 'react';
import { fetchResults } from '../../services/lotteryService';
import { calculateCorrelationMatrix, calculateSuccessionMatrix } from '../../services/mathService';
import { NumberBall } from '../NumberBall';
import { Share2, Zap, TrendingUp, Activity, Info, Layers, Filter, Maximize2 } from 'lucide-react';

interface NetworkTabProps {
    drawName: string;
}

interface Node { id: number; x: number; y: number; angle: number; community: number; }
interface Link { source: Node; target: Node; strength: number; }

export function NetworkTab({ drawName }: NetworkTabProps) {
    const [dataState, setDataState] = useState<{ topNumbers: number[], matrix: any, succession: any }>({ topNumbers: [], matrix: {}, succession: {} });
    const [viewMode, setViewMode] = useState<'affinity' | 'succession'>('affinity');
    const [hoveredNode, setHoveredNode] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [threshold, setThreshold] = useState(25); 

    const RADIUS = 150;
    const CENTER = 200;

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const { data: results } = await fetchResults(drawName);
                const matrix = calculateCorrelationMatrix(results);
                const succession = calculateSuccessionMatrix(results);
                const freq: Record<number, number> = {};
                
                // Analyse sur un échantillon plus large pour la robustesse, limitation à 30 nœuds (v3.4.5)
                results.slice(0, 150).forEach(r => r.gagnants.forEach(n => freq[n] = (freq[n]||0)+1));
                const topNumbers = Object.entries(freq)
                    .sort((a,b) => b[1] - a[1])
                    .slice(0, 30)
                    .map(e => parseInt(e[0]));
                
                setDataState({ topNumbers, matrix, succession });
            } catch (e) { console.error(e); } finally { setLoading(false); }
        }
        load();
    }, [drawName]);

    const COMMUNITY_COLORS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6'];

    const { nodes, links } = useMemo(() => {
        const newNodes: Node[] = dataState.topNumbers.map((num, i) => {
            const angle = (i / dataState.topNumbers.length) * 2 * Math.PI - Math.PI / 2;
            const community = num % 6; 
            return { 
                id: num, 
                x: CENTER + RADIUS * Math.cos(angle), 
                y: CENTER + RADIUS * Math.sin(angle), 
                angle, 
                community 
            };
        });

        const newLinks: Link[] = [];
        newNodes.forEach((source, i) => {
            newNodes.forEach((target, j) => {
                if (viewMode === 'affinity') {
                    if (i < j) {
                        const affinity = dataState.matrix[source.id]?.affinities[target.id] || 0;
                        if (affinity >= threshold) newLinks.push({ source, target, strength: affinity });
                    }
                } else {
                    const succ = dataState.succession[source.id]?.[target.id] || 0;
                    if (succ >= threshold) newLinks.push({ source, target, strength: succ });
                }
            });
        });
        return { nodes: newNodes, links: newLinks };
    }, [dataState, viewMode, threshold]);

    const detailsData = useMemo(() => {
        if (!hoveredNode) return [];
        const sourceData = viewMode === 'affinity' ? dataState.matrix[hoveredNode]?.affinities || {} : dataState.succession[hoveredNode] || {};
        return Object.entries(sourceData)
            .map(([n, s]) => ({ number: parseInt(n), score: s as number }))
            .filter(x => x.score > 5)
            .sort((a,b) => b.score - a.score)
            .slice(0, 8);
    }, [hoveredNode, viewMode, dataState]);

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-[400px] gap-6 bg-slate-900/20 rounded-[3rem] border border-dashed border-indigo-500/20">
            <div className="relative">
                <div className="w-16 h-16 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
                <Share2 className="absolute inset-0 m-auto text-indigo-400 w-6 h-6 animate-pulse" />
            </div>
            <p className="font-black text-indigo-400/60 text-[10px] uppercase tracking-[0.3em] animate-pulse">Neural Mapping...</p>
        </div>
    );

    return (
        <div className="space-y-6 md:space-y-8 animate-fade-in pb-12 w-full overflow-hidden">
            <div className="bg-white dark:bg-slate-800 p-4 md:p-8 rounded-[2rem] md:rounded-[3rem] shadow-xl border border-slate-100 dark:border-slate-700 flex flex-col xl:flex-row items-center justify-between gap-6">
                <div className="flex-1 text-center xl:text-left">
                    <h3 className="text-xl md:text-2xl font-black text-slate-800 dark:text-white flex items-center justify-center xl:justify-start gap-3">
                        <Layers className="text-indigo-500 w-5 h-5 md:w-6 md:h-6" /> Topologie de Flux
                    </h3>
                    <p className="text-[10px] md:text-xs text-slate-400 font-bold mt-2 uppercase tracking-tight">Réduction de complexité: Top 30 Piliers</p>
                </div>
                
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full xl:w-auto">
                    <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 px-4 py-2 rounded-2xl border border-slate-100 dark:border-slate-700 w-full sm:w-auto">
                        <Filter size={14} className="text-slate-400" />
                        <input 
                            type="range" min="10" max="60" step="5" 
                            value={threshold} 
                            onChange={(e) => setThreshold(parseInt(e.target.value))}
                            className="w-24 h-1.5 bg-indigo-200 dark:bg-indigo-900 rounded-full appearance-none cursor-pointer accent-indigo-600"
                        />
                        <span className="text-[10px] font-black text-indigo-600 min-w-[30px]">{threshold}%</span>
                    </div>

                    <div className="flex bg-gray-100 dark:bg-gray-900 p-1 rounded-xl border border-gray-200 dark:border-gray-700 w-full sm:w-auto">
                        <button 
                            onClick={() => setViewMode('affinity')} 
                            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-[9px] font-black transition-all flex items-center justify-center gap-2 ${viewMode === 'affinity' ? 'bg-white dark:bg-gray-700 shadow-md text-indigo-600 dark:text-white' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            <Zap size={12}/> AFFINITÉ
                        </button>
                        <button 
                            onClick={() => setViewMode('succession')} 
                            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-[9px] font-black transition-all flex items-center justify-center gap-2 ${viewMode === 'succession' ? 'bg-white dark:bg-gray-700 shadow-md text-purple-600 dark:text-white' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            <TrendingUp size={12}/> SUITE
                        </button>
                    </div>
                </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-6 md:gap-8">
                <div className="lg:col-span-8 bg-slate-950 p-4 md:p-10 rounded-[2.5rem] md:rounded-[4rem] shadow-2xl border border-slate-800 flex items-center justify-center relative overflow-hidden min-h-[350px] md:min-h-[500px]">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,#1e1b4b_0%,#020617_100%)] opacity-60"></div>
                    
                    <svg viewBox="0 0 400 400" className="w-full h-full max-w-[450px] relative z-10 overflow-visible drop-shadow-2xl">
                        <defs>
                            <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="15" refY="3" orient="auto">
                                <polygon points="0 0, 8 3, 0 6" fill="#a855f7" opacity="0.6" />
                            </marker>
                        </defs>
                        
                        <g>
                            {links.map((link, idx) => {
                                const isRelated = hoveredNode === link.source.id || hoveredNode === link.target.id;
                                const opacity = hoveredNode ? (isRelated ? 0.8 : 0.03) : 0.2;
                                const strokeWidth = (link.strength / 100) * 5 + 0.5;
                                
                                return (
                                    <line 
                                        key={`link-${idx}`} 
                                        x1={link.source.x} y1={link.source.y} 
                                        x2={link.target.x} y2={link.target.y} 
                                        stroke={isRelated ? COMMUNITY_COLORS[link.source.community] : (viewMode === 'affinity' ? '#4f46e5' : '#a855f7')} 
                                        strokeWidth={isRelated ? strokeWidth * 2 : strokeWidth} 
                                        strokeOpacity={opacity} 
                                        strokeLinecap="round" 
                                        markerEnd={viewMode === 'succession' ? "url(#arrowhead)" : ""} 
                                        className="transition-all duration-500 ease-out" 
                                    />
                                );
                            })}
                        </g>

                        <g>
                            {nodes.map((node) => {
                                const isSelected = hoveredNode === node.id;
                                const nodeSize = isSelected ? 18 : 14;
                                
                                return (
                                    <g 
                                        key={`node-${node.id}`} 
                                        onMouseEnter={() => setHoveredNode(node.id)} 
                                        onMouseLeave={() => setHoveredNode(null)}
                                        className="cursor-pointer transition-all duration-300"
                                    >
                                        <circle 
                                            cx={node.x} cy={node.y} r={nodeSize} 
                                            className="fill-slate-900 stroke-[2.5] shadow-2xl transition-all" 
                                            stroke={isSelected ? '#fff' : COMMUNITY_COLORS[node.community]}
                                        />
                                        <text 
                                            x={node.x} y={node.y} dy="0.35em" 
                                            textAnchor="middle" 
                                            className={`text-[8px] font-black select-none transition-colors ${isSelected ? 'fill-white' : 'fill-slate-400'}`}
                                        >
                                            {node.id}
                                        </text>
                                    </g>
                                );
                            })}
                        </g>
                    </svg>

                    <div className="absolute bottom-6 left-8 flex items-center gap-2">
                        <Activity size={12} className="text-indigo-500 animate-pulse"/>
                        <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Nexus Pro v3.4.5</span>
                    </div>
                </div>

                <div className="lg:col-span-4 space-y-6">
                    {hoveredNode ? (
                        <div className="bg-white dark:bg-slate-800 p-6 md:p-8 rounded-[2.5rem] md:rounded-[3rem] shadow-xl border border-slate-100 dark:border-slate-700 animate-scale-in h-full flex flex-col">
                            <div className="flex items-center gap-5 mb-8">
                                <NumberBall number={hoveredNode} size="lg" />
                                <div>
                                    <h4 className="text-xl font-black text-slate-800 dark:text-white leading-none">Unité {hoveredNode}</h4>
                                    <p className="text-[10px] font-black text-indigo-500 uppercase mt-2 tracking-tighter">Cluster {hoveredNode % 6}</p>
                                </div>
                            </div>

                            <div className="flex-1 space-y-5">
                                <div className="flex items-center justify-between">
                                    <h5 className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        {viewMode === 'affinity' ? <Zap size={12} className="text-amber-500"/> : <TrendingUp size={12} className="text-purple-500"/>}
                                        {viewMode === 'affinity' ? 'Connexions Fortes' : 'Séquences Probables'}
                                    </h5>
                                </div>

                                <div className="grid gap-3">
                                    {detailsData.map((item) => (
                                        <div key={item.number} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 group hover:border-indigo-400 transition-all">
                                            <div className="flex items-center gap-3">
                                                <NumberBall number={item.number} size="sm" />
                                                <span className="text-xs font-black text-slate-700 dark:text-slate-200">N°{item.number}</span>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-xs font-black text-indigo-600">{item.score}%</div>
                                                <div className="text-[7px] font-black text-slate-400 uppercase">Impact</div>
                                            </div>
                                        </div>
                                    ))}
                                    {detailsData.length === 0 && (
                                        <div className="py-10 text-center text-slate-400 text-[10px] font-bold uppercase italic">Seuil insuffisant</div>
                                    )}
                                </div>
                            </div>

                            <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-700">
                                <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-800 flex items-start gap-3">
                                    <Info size={16} className="text-indigo-600 shrink-0 mt-0.5" />
                                    <p className="text-[10px] text-indigo-700 dark:text-indigo-300 leading-relaxed font-bold italic">
                                        "L'unité {hoveredNode} agit comme un moyeu d'influence pour Décembre. Le renforcement des liens à {threshold}% filtre le bruit stochastique."
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center p-12 bg-slate-50 dark:bg-slate-900/40 rounded-[2.5rem] md:rounded-[4rem] border-2 border-dashed border-slate-200 dark:border-slate-800 text-center shadow-inner">
                            <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-3xl shadow-xl flex items-center justify-center mb-6 text-indigo-500 animate-bounce-subtle">
                                <Maximize2 size={32} />
                            </div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] leading-relaxed">
                                Sélectionnez un pôle<br/>pour isoler sa sphère
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
