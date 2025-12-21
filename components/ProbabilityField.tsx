import React, { useMemo } from 'react';
import { NumberBall } from './NumberBall';

interface ProbabilityFieldProps {
    scores: Record<number, number>;
}

export const ProbabilityField: React.FC<ProbabilityFieldProps> = ({ scores }) => {
    const topNumbers = useMemo(() => {
        return (Object.entries(scores) as [string, number][])
            .sort((a, b) => Number(b[1]) - Number(a[1]))
            .slice(0, 15)
            .map(([n, s]) => ({ num: parseInt(n), score: s }));
    }, [scores]);

    return (
        <div className="bg-slate-950 p-8 rounded-3xl border border-slate-800 shadow-2xl relative min-h-[400px] overflow-hidden group">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,#1e1b4b_0%,#020617_100%)]"></div>
            
            <svg className="absolute inset-0 w-full h-full opacity-20 pointer-events-none">
                <defs>
                    <linearGradient id="synapseGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#4f46e5" />
                        <stop offset="100%" stopColor="#06b6d4" />
                    </linearGradient>
                </defs>
                {topNumbers.slice(0, 5).map((_, i) => (
                    topNumbers.slice(i + 1, 10).map((_, j) => (
                        <line 
                            key={`${i}-${j}`} 
                            x1={`${20 + (i * 15)}%`} y1={`${20 + (i * 10)}%`} 
                            x2={`${80 - (j * 10)}%`} y2={`${80 - (j * 15)}%`} 
                            stroke="url(#synapseGrad)" 
                            strokeWidth="0.5"
                            className="animate-pulse"
                        />
                    ))
                ))}
            </svg>

            <div className="relative z-10">
                <h4 className="text-indigo-400 font-mono text-[10px] uppercase tracking-[0.3em] mb-8 text-center">Probability Field Analysis</h4>
                
                <div className="flex flex-wrap justify-center gap-8 items-center">
                    {topNumbers.map((item) => {
                        const scale = 0.5 + (item.score / 100);
                        const opacity = 0.4 + (item.score / 150);
                        
                        return (
                            <div 
                                key={item.num}
                                className="transition-all duration-700 hover:z-20 transform hover:scale-150"
                                style={{ 
                                    transform: `scale(${scale})`,
                                    opacity: opacity,
                                    filter: `blur(${item.score < 50 ? '1px' : '0px'})`
                                }}
                            >
                                <div className="relative">
                                    {item.score > 80 && (
                                        <div className="absolute -inset-4 bg-indigo-500/20 rounded-full blur-xl animate-pulse"></div>
                                    )}
                                    <NumberBall number={item.num} size="md" />
                                    <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[8px] font-black text-indigo-300 font-mono">
                                        {item.score}%
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
            
            <div className="absolute bottom-4 left-0 right-0 text-center">
                <p className="text-slate-600 text-[9px] font-bold uppercase tracking-widest">Tensor Visualization v2.0</p>
            </div>
        </div>
    );
};
