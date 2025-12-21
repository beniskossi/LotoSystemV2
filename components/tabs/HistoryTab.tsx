import React from 'react';
import { PredictionHistory } from '../PredictionHistory';
import { History, Info } from 'lucide-react';

interface HistoryTabProps {
    drawName: string;
}

/**
 * Onglet dédié à la consultation croisée des prédictions de l'IA et des résultats réels.
 */
export const HistoryTab: React.FC<HistoryTabProps> = ({ drawName }) => {
    return (
        <div className="space-y-6 animate-fade-in pb-12">
            <div className="bg-indigo-600 text-white p-8 rounded-[2.5rem] shadow-xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-32 -mt-32 transition-transform duration-700 group-hover:scale-110"></div>
                
                <div className="relative z-10">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-md">
                            <History className="w-8 h-8 text-indigo-100" />
                        </div>
                        <div>
                            <h3 className="text-2xl font-black tracking-tight">Journal de Bord de l'IA</h3>
                            <p className="text-indigo-100/70 text-sm font-medium">Suivez l'évolution des prédictions et confrontez-les à la réalité.</p>
                        </div>
                    </div>
                    
                    <div className="flex items-start gap-3 p-4 bg-black/20 rounded-2xl border border-white/10 mt-4">
                        <Info className="w-5 h-5 text-indigo-200 shrink-0 mt-0.5" />
                        <p className="text-xs text-indigo-100/80 leading-relaxed">
                            Ce journal compile toutes les prédictions générées par l'Oracle pour ce tirage spécifique. 
                            Le taux de réussite est calculé sur la base des 5 numéros principaux.
                        </p>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-2 sm:p-6 rounded-[3rem] border border-gray-100 dark:border-gray-700 shadow-sm min-h-[400px]">
                <PredictionHistory drawName={drawName} />
            </div>
        </div>
    );
};
