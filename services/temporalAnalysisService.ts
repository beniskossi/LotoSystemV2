import type { DrawResult, MonthStats } from '../types';
import { calculateRegularity } from './lotteryService';

// Analyse de la Saisonnalité (Mois)
export const getSeasonalAffinity = (history: DrawResult[]): MonthStats => {
    const currentMonth = new Date().getMonth(); // 0-11
    const monthCounts: Record<number, number> = {};

    history.forEach(draw => {
        // Les mois dans draw.date sont 1-12, getMonth retourne 0-11.
        // Format date: "DD/MM/YYYY"
        const parts = draw.date.split('/');
        if (parts.length < 2) return;
        const m = parseInt(parts[1], 10);
        
        // On ajuste : m - 1 === currentMonth
        if (m - 1 === currentMonth) {
            draw.gagnants.forEach(n => {
                monthCounts[n] = (monthCounts[n] || 0) + 1;
            });
        }
    });

    const topNumbers = Object.entries(monthCounts)
        .map(([n, c]) => ({ number: Number(n), count: c }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

    return { monthIndex: currentMonth, topNumbers };
};

// Analyse du Jour de la Semaine avec Décroissance Temporelle (Recency Weighted)
export const getDayAffinity = (history: DrawResult[], _currentDrawDayName?: string): { number: number, count: number, score: number }[] => {
    const dayScores: Record<number, number> = {};
    const DECAY_FACTOR = 0.05; // Perte de 5% d'influence par occurrence passée
    
    // On suppose que l'historique filtré ne contient que les tirages du même jour (ex: que des Lundis)
    // Sinon, dans une version plus complexe, on filtrerait ici par jour de la semaine.
    
    history.forEach((draw, index) => {
        // Index 0 = Le plus récent.
        const weight = Math.exp(-DECAY_FACTOR * index); 
        
        draw.gagnants.forEach(n => {
            dayScores[n] = (dayScores[n] || 0) + weight;
        });
    });

    return Object.entries(dayScores)
        .map(([n, s]) => ({ number: Number(n), count: 0, score: s })) // Count non pertinent ici
        .sort((a, b) => b.score - a.score);
};

export interface CyclicCandidate {
    number: number;
    score: number;
    gap: number;
    avg: number;
    stdDev: number;
    historyStr: string; // ex: "5-4-5-6"
    nextDateEstimate: string;
}

// Analyse des Cycles Précis (Horloges)
export const getCyclicCandidates = async (_drawName: string, history: DrawResult[]): Promise<CyclicCandidate[]> => {
    // Optimisation : On utilise calculateRegularity qui travaille sur l'historique fourni en mémoire
    // FIX: Removed extra 'gagnants' argument to match function signature in mathService.ts
    const regularity = calculateRegularity(history);
    const candidates: CyclicCandidate[] = [];

    regularity.forEach(reg => {
        // Un cycle est fiable si l'écart-type est faible (< 4.0)
        // StdDev 0 = Horloge parfaite (ex: sort tous les 5 tirages exactement)
        if (reg.stdDev < 5.0 && reg.lastGaps.length >= 2) {
            // On regarde si on est proche de la moyenne (Zone de tirage)
            const diff = Math.abs(reg.currentGap - reg.avgGap);
            
            // Si on est dans une fenêtre de tirage (ex: +/- 2 tirages)
            // Ou si on est en "sur-retard" léger (pas un retard infini, juste un cycle manqué)
            if (diff <= 2.5 || (reg.currentGap > reg.avgGap && reg.currentGap < reg.avgGap * 1.5)) {
                
                // Score de précision : plus stdDev est petit, plus c'est fort
                const precisionScore = (10 - reg.stdDev) * 8; 
                // Imminence : plus on est proche du gap moyen, mieux c'est
                const imminenceScore = (3 - Math.min(3, diff)) * 15;
                // Bonus Récence : Si les derniers gaps sont stables
                const stabilityBonus = (1 / (Math.abs(reg.lastGaps[0] - reg.lastGaps[1]) + 1)) * 20;

                candidates.push({
                    number: reg.number,
                    score: precisionScore + imminenceScore + stabilityBonus,
                    gap: reg.currentGap,
                    avg: reg.avgGap,
                    stdDev: reg.stdDev,
                    historyStr: reg.lastGaps.map(g => g.toString()).join('-'),
                    nextDateEstimate: "Bientôt"
                });
            }
        }
    });

    return candidates.sort((a, b) => b.score - a.score);
};

// Moteur Principal Temporel
export const getTemporalScores = async (drawName: string, history: DrawResult[]): Promise<Record<number, number>> => {
    const scores: Record<number, number> = {};
    
    // 1. Saisonnalité (Mois en cours) - Poids Moyen
    const seasonal = getSeasonalAffinity(history);
    const maxSeasonal = seasonal.topNumbers[0]?.count || 1;
    seasonal.topNumbers.forEach(item => {
        scores[item.number] = (scores[item.number] || 0) + (item.count / maxSeasonal) * 30;
    });

    // 2. Affinité Journalière (Le "Momentum" du jour) - Poids Fort
    const dayAffinity = getDayAffinity(history);
    const maxDayScore = dayAffinity[0]?.score || 1;
    dayAffinity.forEach(item => {
        scores[item.number] = (scores[item.number] || 0) + (item.score / maxDayScore) * 40;
    });

    // 3. Cycles Précis (Horloges) - Poids Très Fort (Sniper)
    const cycles = await getCyclicCandidates(drawName, history);
    cycles.forEach(c => {
        // Normalisé sur 50 points max (Bonus cumulatif)
        scores[c.number] = (scores[c.number] || 0) + Math.min(50, c.score);
    });

    // Remplissage par défaut 0
    for(let i=1; i<=90; i++) {
        if (!scores[i]) scores[i] = 0;
    }

    // Normalisation 0-100 finale
    const maxVal = Math.max(...Object.values(scores), 1);
    for(let i=1; i<=90; i++) {
        scores[i] = Math.round((scores[i] / maxVal) * 100);
    }

    return scores;
};
