import { DrawResult } from '../types';
import { calculateShannonEntropy, calculateACValue, calculateDigitalRoot, calculateChiSquare } from './mathService';

export interface ForensicAuditResult {
    suspicionScore: number; 
    indicators: {
        label: string;
        value: string;
        severity: 'low' | 'medium' | 'high';
        description: string;
    }[];
    riggedProbability: number;
}

/**
 * Moteur d'Audit de Fraude Stochastique.
 * Analyse les marqueurs de manipulation humaine (Linéarité excessive, Echo de registre).
 */
export const analyzeForManipulation = (numbers: number[], history: DrawResult[]): ForensicAuditResult => {
    const indicators: ForensicAuditResult['indicators'] = [];
    let suspicionPoints = 0;

    const sum = numbers.reduce((a, b) => a + b, 0);
    const sorted = [...numbers].sort((a, b) => a - b);
    
    // 1. Analyse de la Variance des Écarts (Anti-Harmonie)
    const setGaps = [];
    for(let i=0; i<sorted.length-1; i++) setGaps.push(sorted[i+1] - sorted[i]);
    const avgGap = (sorted[4] - sorted[0]) / 4;
    const gapVariance = setGaps.reduce((acc, g) => acc + Math.pow(g - avgGap, 2), 0) / 4;
    
    if (gapVariance < 5) {
        indicators.push({
            label: "Harmonie Linéaire",
            value: "CRITIQUE",
            severity: 'high',
            description: "Distribution des écarts trop régulière. Risque de sélection manuelle ou algorithme de déception basique."
        });
        suspicionPoints += 40;
    }

    // 2. Echo de Registre T-1
    if (history.length > 0) {
        const lastWinners = history[0].gagnants;
        const repeats = numbers.filter(n => lastWinners.includes(n)).length;
        if (repeats >= 4) {
            indicators.push({
                label: "Echo de Registre",
                value: `${repeats} Hits`,
                severity: 'high',
                description: "Répétition massive du tirage précédent. Probabilité naturelle estimée à 1 / 1.2M."
            });
            suspicionPoints += 50;
        }
    }

    // 3. Test de Dérive Sigma (Gauss)
    const avgTheoretical = 227.5;
    const deviance = Math.abs(sum - avgTheoretical);
    if (deviance > 130) {
        indicators.push({
            label: "Dérive Sigma",
            value: `Δ ${Math.round(deviance)}`,
            severity: 'medium',
            description: "La somme totale s'écarte violemment du centre de la cloche de Gauss."
        });
        suspicionPoints += 25;
    }

    return {
        suspicionScore: Math.min(100, suspicionPoints),
        indicators,
        riggedProbability: suspicionPoints > 75 ? 0.95 : suspicionPoints > 45 ? 0.50 : 0.05
    };
};

/**
 * SHADOW ORACLE v3.2.
 * Simule comment un organisateur pourrait détourner les numéros les plus prédits (Masse Critique).
 */
export const generateShadowOracleVector = (history: DrawResult[], oracleScores: Record<number, number>): number[] => {
    const sortedByProb = Object.entries(oracleScores).sort((a, b) => b[1] - a[1]);
    const popularNumbers = sortedByProb.slice(0, 15).map(e => parseInt(e[0]));
    
    const machinePool = new Set<number>();
    history.slice(0, 3).forEach(h => h.machine?.forEach(n => machinePool.add(n)));
    
    const shadowPool = sortedByProb.slice(-30).map(e => parseInt(e[0]));

    const result: Set<number> = new Set();
    
    // Strategie A: Translocation Machine (Prendre dans le bruit machine précédent)
    const mArr = Array.from(machinePool);
    while (result.size < 2 && mArr.length > 0) {
        const idx = Math.floor(Math.random() * mArr.length);
        result.add(mArr.splice(idx, 1)[0]);
    }

    // Strategie B: Dérive de Voisinage (Décaler un favori de +/- 1)
    if (popularNumbers.length > 0) {
        const target = popularNumbers[Math.floor(Math.random() * popularNumbers.length)];
        const shift = Math.random() > 0.5 ? 1 : -1;
        let final = target + shift;
        if (final < 1) final = 90; if (final > 90) final = 1;
        result.add(final);
    }

    // Strategie C: Anti-Consensus (Choisir dans le pool de silence)
    while (result.size < 5 && shadowPool.length > 0) {
        const idx = Math.floor(Math.random() * shadowPool.length);
        result.add(shadowPool.splice(idx, 1)[0]);
    }

    return Array.from(result).sort((a, b) => a - b);
};
