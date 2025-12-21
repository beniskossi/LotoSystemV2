import React, { useState, useEffect } from 'react';
import { calculateKellyBet } from '../services/mathService';

interface KellyCalculatorProps {
    confidence: number;
}

export const KellyCalculator: React.FC<KellyCalculatorProps> = ({ confidence }) => {
    const [bankroll, setBankroll] = useState<number>(5000); 
    const [bet, setBet] = useState<{ betAmount: number, percentage: number, advice: string } | null>(null);

    useEffect(() => {
        const safeConf = isNaN(confidence) ? 50 : confidence;
        setBet(calculateKellyBet(safeConf, bankroll));
    }, [confidence, bankroll]);

    if (!bet) return null;

    return (
        <div className="bg-gradient-to-r from-emerald-900 to-teal-900 p-6 rounded-xl text-white shadow-lg border border-emerald-700/50 mt-6">
            <h4 className="flex items-center gap-2 font-bold mb-4 text-lg">
                <span className="text-2xl">⚖️</span> Gestionnaire de Mise (Kelly)
            </h4>
            
            <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="flex-1 w-full">
                    <label className="block text-xs font-bold uppercase text-emerald-200 mb-2">
                        Votre Budget Total (F CFA)
                    </label>
                    <input 
                        type="number" 
                        value={bankroll}
                        onChange={(e) => setBankroll(Number(e.target.value))}
                        className="w-full p-3 rounded-lg bg-black/20 border border-emerald-500/30 text-white font-mono font-bold focus:ring-2 focus:ring-emerald-400 outline-none transition-all"
                    />
                    <div className="flex justify-between text-[10px] text-emerald-300 mt-2">
                        <span>Min: 1000F</span>
                        <span>Confiance IA: {isNaN(confidence) ? '...' : `${confidence}%`}</span>
                    </div>
                </div>

                <div className="flex-1 w-full bg-white/10 p-4 rounded-lg border border-white/10 backdrop-blur-sm">
                    <div className="text-xs font-bold uppercase text-emerald-200 mb-1">Mise Conseillée</div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-white">{isNaN(bet.betAmount) ? '...' : `${bet.betAmount} F`}</span>
                        <span className="text-sm font-bold text-emerald-300">({isNaN(bet.percentage) ? '0' : bet.percentage}%)</span>
                    </div>
                    <p className="text-xs text-gray-300 mt-2 italic">
                        "{bet.advice}"
                    </p>
                </div>
            </div>
        </div>
    );
};
