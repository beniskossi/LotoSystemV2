import React, { useState, useEffect, useMemo, useRef } from 'react';
import { generateAbbreviatedWheel, generateFullWheel, calculateCost } from '../../services/combinatoricsService';
import { fetchResults } from '../../services/lotteryService';
import { calculateCorrelationMatrix, calculateHurstForNumber } from '../../services/mathService';
import { runAntColonyOptimization } from '../../services/acoService';
import { getUniqueSortedNumbers } from '../../utils/arrayUtils';
import { NumberBall } from '../NumberBall';
import { useToast } from '../ui/Toast';
import { Calculator, Lock, Zap, Ghost, Info, Wand2, Download, Filter, MousePointer2, Plus, Settings2, ShieldAlert, RefreshCw, ShieldCheck } from 'lucide-react';
import type { AntColonyPath, FractalMetric } from '../../types';

interface CombinationsTabProps { drawName: string; }

export const CombinationsTab: React.FC<CombinationsTabProps> = ({ drawName }) => {
    const { showToast } = useToast();
    const [inputs, setInputs] = useState<string[]>(Array(10).fill('')); 
    const [bankers, setBankers] = useState<number[]>([]);
    const [systemType, setSystemType] = useState<'full' | 'reduced'>('reduced');
    const [guarantee, setGuarantee] = useState<3 | 4 | 5>(3);
    const [tickets, setTickets] = useState<number[][]>([]);
    const [filteredTickets, setFilteredTickets] = useState<number[][]>([]);
    
    const [useGaussianFilter, setUseGaussianFilter] = useState(true);
    const [useCorrelationFilter, setUseCorrelationFilter] = useState(true);
    const [useHurstFilter, setUseHurstFilter] = useState(false);
    
    const [acoPaths, setAcoPaths] = useState<AntColonyPath[]>([]);
    const [isAcoLoading, setIsAcoLoading] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [genProgress, setGenProgress] = useState(0);
    const [stats, setStats] = useState({ avg: 227, std: 50 });

    useEffect(() => { loadAcoAndStats(); }, [drawName]);

    const loadAcoAndStats = async () => {
        setIsAcoLoading(true);
        try {
            const { data: history } = await fetchResults(drawName);
            if (history.length > 20) {
                const paths = await runAntColonyOptimization(history);
                setAcoPaths(paths);
                const sums = history.map(h => h.gagnants.reduce((a,b)=>a+b, 0));
                const avg = sums.reduce((a,b)=>a+b,0) / sums.length;
                const std = Math.sqrt(sums.reduce((a,v)=>a+Math.pow(v-avg,2),0)/sums.length);
                setStats({ avg, std });
            }
        } catch (e) { console.error(e); } finally { setIsAcoLoading(false); }
    };

    const toggleBanker = (num: number) => {
        if (bankers.includes(num)) setBankers(bankers.filter(b => b !== num));
        else if (bankers.length < 4) setBankers([...bankers, num].sort((a,b)=>a-b));
    };

    const importAcoPath = (path: number[]) => {
        const newInputs = [...path.map(String), ...Array(inputs.length - 5).fill('')];
        setInputs(newInputs);
        showToast("Sentier de transition ACO injecté.", "info");
    };

    /**
     * Génération asynchrone par fragments (Chunking)
     * Empêche le gel de l'UI sur mobile.
     */
    const handleGenerate = async () => {
        const pool = getUniqueSortedNumbers(inputs);
        if (pool.length < 5) { showToast("Min 5 numéros requis.", "error"); return; }
        
        setIsGenerating(true);
        setGenProgress(0);
        
        // Simule un petit délai pour laisser l'UI s'afficher
        await new Promise(r => setTimeout(r, 100));

        try {
            let baseTickets: number[][] = [];
            if (systemType === 'full') {
                baseTickets = generateFullWheel(pool, 5);
                if (bankers.length > 0) baseTickets = baseTickets.filter(t => bankers.every(b => t.includes(b)));
            } else {
                baseTickets = generateAbbreviatedWheel(pool, bankers, 5, guarantee);
            }

            setTickets(baseTickets);
            setGenProgress(50);
            
            // Fragmenter le filtrage
            await chunkedFilter(baseTickets);
            showToast(`${baseTickets.length} combinaisons générées.`, "success");
        } catch (e: any) { 
            showToast(e.message || "Erreur de calcul.", "error"); 
        } finally { 
            setIsGenerating(false); 
            setGenProgress(0);
        }
    };

    const chunkedFilter = async (inputTickets: number[][]) => {
        const { data: history } = await fetchResults(drawName);
        const matrix = calculateCorrelationMatrix(history);
        
        // Cache Hurst metrics if filter is active
        const hurstMap: Record<number, number> = {};
        if (useHurstFilter) {
            inputTickets[0]?.forEach(n => {
                if (hurstMap[n] === undefined) hurstMap[n] = calculateHurstForNumber(n, history).hurst;
            });
        }

        const CHUNK_SIZE = 100;
        let output: number[][] = [];
        const total = inputTickets.length;

        for (let i = 0; i < total; i += CHUNK_SIZE) {
            const chunk = inputTickets.slice(i, i + CHUNK_SIZE);
            const filteredChunk = chunk.filter(t => {
                // Filtre Gauss
                if (useGaussianFilter) {
                    const s = t.reduce((a,b)=>a+b, 0);
                    if (s < stats.avg - 1.8 * stats.std || s > stats.avg + 1.8 * stats.std) return false;
                }
                // Filtre Corrélation
                if (useCorrelationFilter) {
                    for (let x = 0; x < t.length; x++) {
                        for (let y = x + 1; y < t.length; y++) {
                            if ((matrix[t[x]]?.affinities[t[y]] || 0) === 0) return false;
                        }
                    }
                }
                // Filtre Hurst (Mémoire)
                if (useHurstFilter) {
                    const avgHurst = t.reduce((acc, n) => acc + (calculateHurstForNumber(n, history).hurst), 0) / 5;
                    if (avgHurst < 0.45) return false; // Rejet des séquences sans mémoire (Chaotiques)
                }
                return true;
            });

            output = [...output, ...filteredChunk];
            setGenProgress(Math.round(50 + (i / total) * 50));
            await new Promise(r => requestAnimationFrame(r)); // Cède la main à l'UI
        }

        setFilteredTickets(output);
    };

    return (
        <div className="space-y-8 animate-fade-in pb-24">
            {/* Progress Overlay */}
            {isGenerating && (
                <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center">
                    <div className="w-20 h-20 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mb-6"></div>
                    <h3 className="text-white text-xl font-black uppercase tracking-widest mb-2">Calcul Combinatoire</h3>
                    <div className="w-full max-w-xs h-1.5 bg-white/10 rounded-full overflow-hidden mt-4">
                        <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${genProgress}%` }}></div>
                    </div>
                    <p className="text-indigo-300 text-[10px] mt-4 font-bold uppercase tracking-widest">Optimisation des Scénarios : {genProgress}%</p>
                </div>
            )}

            <div className="bg-slate-900 text-white p-8 rounded-[3rem] shadow-2xl border border-indigo-500/30 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-10 opacity-10 group-hover:rotate-12 transition-transform duration-700"><Ghost size={120} /></div>
                <div className="relative z-10">
                    <div className="flex justify-between items-center mb-8">
                        <div>
                            <h3 className="text-2xl font-black flex items-center gap-3"><Zap className="text-indigo-400 fill-indigo-400" size={24} /> Sentiers ACO</h3>
                            <p className="text-xs text-indigo-300 font-bold uppercase tracking-widest mt-1 opacity-70">Intelligence collective des transitions</p>
                        </div>
                        {isAcoLoading && <RefreshCw className="animate-spin text-indigo-400" size={20}/>}
                    </div>
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {acoPaths.map((path, i) => (
                            <div key={i} onClick={() => importAcoPath(path.numbers)} className="bg-white/5 border border-white/10 p-5 rounded-[2rem] flex flex-col gap-5 hover:bg-white/10 transition-all cursor-pointer group/card hover:border-indigo-500/50">
                                <div className="flex justify-between items-center"><span className="text-[10px] font-black text-indigo-400 uppercase">Route #{i+1}</span><div className="bg-indigo-600/20 px-2 py-0.5 rounded-full text-[9px] font-black text-indigo-300 border border-indigo-500/30">DENSITÉ: {Math.round(path.pheromoneDensity * 100)}%</div></div>
                                <div className="flex gap-2 justify-center">{path.numbers.map(n => <div key={n} className="w-9 h-9 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center text-xs font-black shadow-lg">{n}</div>)}</div>
                                <button className="w-full py-2 bg-indigo-500/10 hover:bg-indigo-500 text-indigo-400 hover:text-white rounded-xl text-[9px] font-black uppercase transition-all flex items-center justify-center gap-2"><MousePointer2 size={12} /> Injecter</button>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-8 rounded-[3.5rem] shadow-xl border border-gray-100 dark:border-gray-700">
                <div className="flex flex-col md:flex-row justify-between mb-10 gap-6">
                    <h3 className="text-3xl font-black text-gray-800 dark:text-white flex items-center gap-4 tracking-tighter"><Calculator className="text-indigo-600" size={32} /> Architecte</h3>
                    <div className="flex flex-wrap gap-3">
                        {/* Fix: Added ShieldCheck to lucide-react imports to resolve 'Cannot find name ShieldCheck' */}
                        <button onClick={() => setUseGaussianFilter(!useGaussianFilter)} className={`px-5 py-2.5 rounded-2xl text-[10px] font-black flex items-center gap-2 border transition-all ${useGaussianFilter ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-gray-50 border-gray-200 text-gray-400'}`}><Filter size={14}/> Σ GAUSS</button>
                        <button onClick={() => setUseCorrelationFilter(!useCorrelationFilter)} className={`px-5 py-2.5 rounded-2xl text-[10px] font-black flex items-center gap-2 border transition-all ${useCorrelationFilter ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-gray-50 border-gray-200 text-gray-400'}`}><ShieldCheck size={14}/> NEMESIS</button>
                        <button onClick={() => setUseHurstFilter(!useHurstFilter)} className={`px-5 py-2.5 rounded-2xl text-[10px] font-black flex items-center gap-2 border transition-all ${useHurstFilter ? 'bg-purple-50 border-purple-200 text-purple-600' : 'bg-gray-50 border-gray-200 text-gray-400'}`} title="Exclure les séquences sans mémoire"><ShieldAlert size={14}/> MEM-FILTER</button>
                    </div>
                </div>

                <div className="grid lg:grid-cols-12 gap-12">
                    <div className="lg:col-span-8 space-y-10">
                        <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border-2 border-dashed border-indigo-100 dark:border-indigo-900/50">
                            <h4 className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.3em] mb-6 flex items-center gap-2"><Info size={14}/> Configuration</h4>
                            <div className="flex flex-wrap gap-4">
                                {inputs.map((val, idx) => (
                                    <div key={idx} className="relative group/input">
                                        <input type="number" value={val} onChange={(e) => { const n = [...inputs]; n[idx] = e.target.value; setInputs(n); }} className={`w-16 h-16 text-center text-2xl font-black rounded-2xl border-2 transition-all ${bankers.includes(Number(val)) ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-white dark:bg-gray-800 dark:border-gray-700'}`} />
                                        {val && <button onClick={() => toggleBanker(Number(val))} className={`absolute -top-3 -right-3 p-2 rounded-full shadow-xl border-2 ${bankers.includes(Number(val)) ? 'bg-amber-400 border-amber-300 text-white' : 'bg-white text-slate-300 border-slate-100 opacity-0 group-hover/input:opacity-100'}`}><Lock size={12} fill={bankers.includes(Number(val)) ? "white" : "none"} /></button>}
                                    </div>
                                ))}
                                <button onClick={() => setInputs([...inputs, ''])} className="w-16 h-16 rounded-2xl border-2 border-dashed border-gray-300 text-gray-300 flex items-center justify-center hover:border-indigo-500 transition-all group"><Plus/></button>
                            </div>
                        </div>
                        <div className="grid md:grid-cols-2 gap-8">
                            <div className="p-6 bg-indigo-600 text-white rounded-[2rem] shadow-2xl flex items-center justify-between group">
                                <div><div className="text-[10px] font-black uppercase opacity-70">Tickets Valides</div><div className="text-4xl font-black mt-1">{filteredTickets.length} <span className="text-sm opacity-50 font-medium">/ {tickets.length}</span></div></div>
                                <button onClick={handleGenerate} disabled={isGenerating} className="p-5 bg-white/20 hover:bg-white/30 rounded-3xl transition-all shadow-lg active:scale-90 group-hover:rotate-12"><Wand2 size={32} className={isGenerating ? 'animate-spin' : ''} /></button>
                            </div>
                            <div className="p-6 bg-white dark:bg-gray-800 rounded-[2rem] border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col justify-center"><label className="block text-[10px] font-black text-gray-400 uppercase mb-2">Mise Estimée</label><div className="text-3xl font-black">{calculateCost(filteredTickets.length).toLocaleString()} <span className="text-xs text-indigo-500">F CFA</span></div></div>
                        </div>
                    </div>

                    <div className="lg:col-span-4 bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-gray-100 h-fit space-y-8">
                        <div className="space-y-4">
                            <h4 className="text-xs font-black text-gray-500 uppercase tracking-widest flex items-center gap-2"><Settings2 size={16}/> Paramètres</h4>
                            <select value={systemType} onChange={(e:any) => setSystemType(e.target.value)} className="w-full p-3 rounded-xl border dark:bg-gray-800 font-bold text-sm">
                                <option value="reduced">Système Réduit</option><option value="full">Système Intégral</option>
                            </select>
                            {systemType === 'reduced' && <div className="flex gap-2">{[3, 4, 5].map(g => <button key={g} onClick={() => setGuarantee(g as any)} className={`flex-1 py-2 rounded-xl text-xs font-black border transition-all ${guarantee === g ? 'bg-indigo-600 border-indigo-400 text-white shadow-md' : 'bg-white dark:bg-gray-800 text-slate-400'}`}>G{g}</button>)}</div>}
                        </div>
                    </div>
                </div>
            </div>

            {filteredTickets.length > 0 && (
                <div className="bg-white dark:bg-gray-800 p-10 rounded-[4rem] shadow-2xl border border-gray-100 animate-slide-up">
                    <div className="flex flex-col md:flex-row justify-between items-center mb-10 gap-6">
                        <div><h4 className="text-2xl font-black">Portefeuille ({filteredTickets.length})</h4><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Séquences optimisées v3.4</p></div>
                        <button onClick={() => { navigator.clipboard.writeText(filteredTickets.map(t => t.join('-')).join('\n')); showToast("Copié !", "success"); }} className="px-8 py-3 bg-slate-900 text-white rounded-2xl font-black text-xs uppercase transition-all shadow-xl flex items-center gap-3"><Download size={18}/> Exporter .TXT</button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 max-h-[600px] overflow-y-auto pr-4 custom-scrollbar">
                        {filteredTickets.map((t, i) => (
                            <div key={i} className="p-5 bg-gray-50 dark:bg-gray-900/50 rounded-3xl border border-gray-100 flex flex-col items-center gap-4 group hover:border-indigo-400 transition-all shadow-sm">
                                <div className="flex justify-between w-full items-center"><span className="text-[10px] font-black text-slate-400 uppercase">Grille #{i+1}</span><div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div></div>
                                <div className="flex gap-2">{t.map(n => <div key={n} className={`w-9 h-9 rounded-xl flex items-center justify-center text-[11px] font-black border transition-all ${bankers.includes(n) ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-white dark:bg-gray-800 text-gray-600'}`}>{n}</div>)}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
