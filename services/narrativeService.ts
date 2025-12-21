import { supabase, isSupabaseConfigured } from './supabaseClient';
import type { NarrativeReport, DrawResult, EntropyMetric, ChiSquareMetric } from "../types";

/**
 * Génère un rapport narratif sur l'état du flux stochastique actuel.
 * Utilise désormais le cloud pour éviter d'exposer la clé API dans le navigateur.
 */
export const generateNarrativeReport = async (
    drawName: string, 
    history: DrawResult[], 
    entropy: EntropyMetric, 
    chiSquare: ChiSquareMetric,
    hurst: number
): Promise<NarrativeReport | null> => {
    
    if (isSupabaseConfigured()) {
        try {
            const { data, error } = await supabase.functions.invoke('ask-oracle', {
                body: {
                    task: 'narrative',
                    drawName,
                    history: history.slice(0, 5),
                    metrics: {
                        entropy: entropy.normalized,
                        chiSquare: chiSquare.score,
                        hurst: hurst
                    }
                }
            });

            if (!error && data) return data as NarrativeReport;
        } catch (e) {
            console.warn("Échec de la génération narrative cloud.");
        }
    }

    // Fallback hors ligne ultra-léger sans appel SDK
    return {
        summary: "Analyse stochastique locale active. Le signal semble stable malgré quelques bruits résiduels.",
        technicalVerdict: hurst > 0.5 ? "Régime Persistant" : "Régime Aléatoire",
        riskAssessment: entropy.normalized > 0.9 ? "Risque Élevé (Désordre)" : "Risque Modéré",
        confidence: Math.round(entropy.normalized * 100)
    };
};
