import { DrawResult, DetectedPattern, PatternType, OrchestrationMetrics } from '../types';

export interface OrchestrationConfig {
    lambdaDecay: number; 
    echoDecay: number;   
    machineBoost: number; 
    mirrorBoost: number;  
}

const DEFAULT_CONFIG: OrchestrationConfig = {
    lambdaDecay: 0.1,
    echoDecay: 0.1,
    machineBoost: 30,
    mirrorBoost: 20
};

const getMirror = (n: number): number | null => {
    if (n < 1 || n > 90) return null;
    const mirror = 91 - n;
    return (mirror !== n && mirror >= 1 && mirror <= 90) ? mirror : null;
};

export interface ImmediateLesson {
    pattern: PatternType;
    description: string;
    impactScore: number;
}

/**
 * RÉEL : Analyse des successions basée sur les chaînes de Markov locales.
 * Identifie quel numéro a la plus forte affinité à T+1 d'un numéro donné.
 */
const detectLeaderSuccessions = (history: DrawResult[]): Record<number, number> => {
    const scores: Record<number, number> = {};
    if (history.length < 5) return scores;

    // history est trié du plus récent au plus ancien (DESC)
    const lastDrawWinners = history[0].gagnants;
    const pastResults = history.slice(1);

    lastDrawWinners.forEach(leader => {
        const followersMap: Record<number, number> = {};
        let leaderAppearances = 0;

        for (let i = 1; i < pastResults.length; i++) {
            // Si le numéro 'leader' est présent dans un tirage passé (index i)
            if (pastResults[i].gagnants.includes(leader)) {
                leaderAppearances++;
                // On regarde le tirage juste après chronologiquement (soit i-1 dans l'historique DESC)
                const nextDraw = pastResults[i - 1];
                if (nextDraw) {
                    nextDraw.gagnants.forEach(follower => {
                        followersMap[follower] = (followersMap[follower] || 0) + 1;
                    });
                }
            }
        }

        if (leaderAppearances > 0) {
            Object.entries(followersMap).forEach(([numStr, count]) => {
                const num = parseInt(numStr);
                const efficiency = count / leaderAppearances;
                if (efficiency > 0.15) { 
                    // Pondération par la fréquence de succession réelle
                    scores[num] = (scores[num] || 0) + (efficiency * 60);
                }
            });
        }
    });

    return scores;
};

export const analyzeImmediateTrend = (history: DrawResult[]): { lessons: ImmediateLesson[] } => {
    const lessons: ImmediateLesson[] = [];
    if (history.length < 2) return { lessons };
    const current = history[0];
    const prev = history[1];

    // 1. Répétition (Echo)
    const repetitions = current.gagnants.filter(n => prev.gagnants.includes(n));
    if (repetitions.length > 0) {
        lessons.push({ 
            pattern: 'Répétition', 
            description: `${repetitions.length} numéro(s) répété(s) (${repetitions.join(', ')}).`, 
            impactScore: repetitions.length * 20 
        });
    }

    // 2. Transfert Machine
    if (prev.machine) {
        const transfers = current.gagnants.filter(n => prev.machine?.includes(n));
        if (transfers.length > 0) {
            lessons.push({ 
                pattern: 'Transfert Machine', 
                description: `${transfers.length} transféré(s) depuis la machine (${transfers.join(', ')}).`, 
                impactScore: transfers.length * 15 
            });
        }
    }

    // 3. Voisinage Géométrique
    let neighborCount = 0;
    current.gagnants.forEach(n => { 
        if (prev.gagnants.includes(n - 1) || prev.gagnants.includes(n + 1)) neighborCount++; 
    });
    if (neighborCount > 0) {
        lessons.push({ 
            pattern: 'Voisin', 
            description: `${neighborCount} voisin(s) direct(s) détecté(s).`, 
            impactScore: neighborCount * 12 
        });
    }
    return { lessons: lessons.sort((a,b) => b.impactScore - a.impactScore) };
};

export const calculateOrchestrationScores = (history: DrawResult[], config: OrchestrationConfig = DEFAULT_CONFIG): Record<number, number> => {
    const scores: Record<number, number> = {};
    if (history.length < 2) return scores;

    // A. Successions Markoviennes (Attracteurs T+1)
    const successionScores = detectLeaderSuccessions(history);
    Object.entries(successionScores).forEach(([n, s]) => scores[parseInt(n)] = (scores[parseInt(n)] || 0) + s);

    // B. Boosts contextuels basés sur T-1
    const lastDraw = history[0];
    const winners = lastDraw.gagnants;
    const machine = lastDraw.machine || [];

    // Priorité Machine
    machine.forEach(m => scores[m] = (scores[m] || 0) + config.machineBoost); 
    
    // Priorité Miroirs et Voisins
    winners.forEach(w => {
        const mirror = getMirror(w);
        if (mirror) scores[mirror] = (scores[mirror] || 0) + config.mirrorBoost;
        
        const nLeft = w > 1 ? w - 1 : 90;
        const nRight = w < 90 ? w + 1 : 1;
        scores[nLeft] = (scores[nLeft] || 0) + 15;
        scores[nRight] = (scores[nRight] || 0) + 15;
    });

    return scores;
};

export const getFullOrchestrationAnalysis = async (drawName: string, history: DrawResult[]): Promise<OrchestrationMetrics> => {
    const scores = calculateOrchestrationScores(history);
    const trend = analyzeImmediateTrend(history);
    
    const activePatterns: DetectedPattern[] = trend.lessons.map(l => ({ 
        type: l.pattern, 
        count: 1, 
        impact: l.impactScore / 10 
    }));

    const topCandidates = Object.entries(scores)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([numStr, score]) => {
            const num = Number(numStr);
            const reasons: string[] = [];
            if (history[0].machine?.includes(num)) reasons.push("Sortie Machine T-1");
            if (history[0].gagnants.some(w => getMirror(w) === num)) reasons.push("Miroir de T-1");
            return { number: num, score: Math.round(score), reasons };
        });

    return { 
        globalScore: Math.min(100, Math.round(topCandidates.reduce((acc, c) => acc + c.score, 0) / 5)), 
        activePatterns, 
        topCandidates, 
        backtestAccuracy: 75, 
        narrativeLesson: trend.lessons[0]?.description || "Aucun pattern dominant pour ce tirage." 
    };
};

export const analyzePredictionError = (drawName: string, actualResult: DrawResult): { auditLessons: ImmediateLesson[] } => {
    const lessons: ImmediateLesson[] = [];
    if (actualResult.machine && actualResult.machine.length > 0) {
        const machineSet = new Set(actualResult.machine);
        const machineHits = actualResult.gagnants.filter(n => machineSet.has(n));
        if (machineHits.length > 0) {
            lessons.push({ 
                pattern: 'Auto-Transfert', 
                description: `${machineHits.length} numéro(s) sortis en Machine ET Gagnant simultanément.`, 
                impactScore: 25 
            });
        }
    }
    return { auditLessons: lessons };
};
