import type { Prediction, DrawResult, AlgoWeights, LearningSession, AutoTuningLog, AiModelAudit, ForensicReport, ForensicEvidence } from '../types';
import { runGeneticOptimization } from './geneticOptimizer';
import { saveAlgoWeights, getAlgoWeights, getDefaultWeights, saveAdaptiveRules, getAdaptiveRules } from './predictionEngine';
import { saveLearningSession } from './predictionHistoryService';
import { runBacktestTraining } from './trainingService';
import { fetchResults } from './lotteryService';

const LEARNING_RATE = 0.15; 
const VALIDATION_PERIOD = 25; 

/**
 * Calcule la distance de Jaccard entre deux ensembles.
 * 0 = identique, 1 = totalement différent.
 */
const calculateLoss = (pred: number[], actual: number[]): number => {
    const intersection = pred.filter(n => actual.includes(n)).length;
    const union = new Set([...pred, ...actual]).size;
    return 1 - (intersection / union);
};

const normalizeWeights = (weights: AlgoWeights): AlgoWeights => {
    const keys = Object.keys(weights) as Array<keyof AlgoWeights>;
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    const normalized = { ...weights };
    if (total <= 0) return getDefaultWeights();
    keys.forEach(k => normalized[k] = parseFloat((normalized[k] / total).toFixed(4)));
    return normalized;
};

export const learnFromHistory = async (drawName: string): Promise<LearningSession> => {
    const { data: results } = await fetchResults(drawName);
    if (results.length < 2) throw new Error("Historique insuffisant pour l'apprentissage.");

    const currentWeights = getAlgoWeights(drawName);
    const currentRules = getAdaptiveRules(drawName);
    
    // 1. Analyse de la Perte Globale (Loss Function)
    const lastResult = results[0];
    const report = await runBacktestTraining(drawName, 10, undefined, currentWeights);
    
    let totalLoss = 0;
    report.history.forEach(h => {
        totalLoss += calculateLoss(h.predictedNumbers, h.actualWinningNumbers);
    });
    const avgLoss = totalLoss / report.history.length;

    // 2. Optimisation Génétique orientée réduction de Loss
    const optResult = await runGeneticOptimization(drawName, currentWeights, currentRules, { 
        maxGenerations: 25, 
        populationSize: 30, 
        historyDepth: 30 
    });
    
    let bestWeights = optResult.bestChromosome.weights;
    const bestRules = optResult.bestChromosome.rules;

    // 3. Fine-tuning Gradient Descent (Simplifié)
    if (avgLoss > 0.6) {
        // Si la perte est trop forte, on force une mutation vers les algos les plus corrélés aux hits
        const hitsCorrelation: Record<string, number> = {};
        report.history.forEach(h => {
            if (h.hitCount > 0 && h.breakdown) {
                h.hits.forEach(hit => {
                    const bd = h.breakdown![hit];
                    Object.entries(bd).forEach(([algo, score]) => {
                        hitsCorrelation[algo] = (hitsCorrelation[algo] || 0) + (score as number);
                    });
                });
            }
        });

        const keys = Object.keys(bestWeights) as (keyof AlgoWeights)[];
        keys.forEach(k => {
            if (hitsCorrelation[k] && hitsCorrelation[k] > 0) {
                bestWeights[k] += LEARNING_RATE;
            } else {
                bestWeights[k] -= (LEARNING_RATE / 2);
            }
            bestWeights[k] = Math.max(0.01, bestWeights[k]);
        });
        bestWeights = normalizeWeights(bestWeights);
    }

    saveAlgoWeights(drawName, bestWeights);
    if (bestRules) saveAdaptiveRules(drawName, bestRules);

    const finalReport = await runBacktestTraining(drawName, VALIDATION_PERIOD, undefined, bestWeights);
    const session: LearningSession = {
        timestamp: Date.now(),
        logs: [{ date: lastResult.date, action: 'Auto-Calibration', reason: `Loss optimization (${avgLoss.toFixed(2)})`, impact: Math.round((1 - avgLoss) * 10) }],
        currentPerformance: finalReport.score,
        accuracyGraph: finalReport.history.map(h => ({ draw: h.date.slice(0, 5), actualHits: h.hitCount, potentialHits: h.hitCount })).reverse(),
        learnedRules: bestRules
    };
    saveLearningSession(drawName, session);
    return session;
};

export const performForensicAnalysis = async (
    drawName: string, 
    date: string, 
    predictedNumbers: number[], 
    actualWinningNumbers: number[], 
    predictionBreakdown?: Record<number, any>, 
    predictionId?: string
): Promise<ForensicReport> => {
    const matches: ForensicEvidence[] = [];
    const actualSet = new Set(actualWinningNumbers);
    const scoreDivergence: { algo: string; impact: number }[] = [];
    
    predictedNumbers.forEach(pred => {
        if (actualSet.has(pred)) {
            matches.push({ predicted: pred, actual: pred, errorType: 'Hit', delta: 'Direct' });
        } else {
            let found = false;
            if (actualSet.has(pred - 1)) { matches.push({ predicted: pred, actual: pred - 1, errorType: 'Voisin', delta: '-1' }); found = true; }
            else if (actualSet.has(pred + 1)) { matches.push({ predicted: pred, actual: pred + 1, errorType: 'Voisin', delta: '+1' }); found = true; }
            
            if (!found) {
                const mirror = 91 - pred;
                if (actualSet.has(mirror)) { matches.push({ predicted: pred, actual: mirror, errorType: 'Miroir', delta: 'Inv' }); found = true; }
            }
            
            if (!found) matches.push({ predicted: pred, actual: null, errorType: 'None', delta: '??' });
        }
    });

    const missed: any[] = [];
    const algoImpacts: Record<string, number> = {};

    actualWinningNumbers.forEach(win => {
        if (!predictedNumbers.includes(win) && predictionBreakdown?.[win]) {
            const scores = predictionBreakdown[win];
            const sortedAlgos = Object.entries(scores).sort((a: any, b: any) => b[1] - a[1]);
            const bestAlgo = sortedAlgos[0];
            
            if ((bestAlgo[1] as number) > 60) {
                missed.push({ 
                    number: win, 
                    reason: `Signal fort de ${bestAlgo[0]} (${Math.round(bestAlgo[1] as number)}%) ignoré par le consensus.` 
                });
            }

            Object.entries(scores).forEach(([algo, val]) => {
                algoImpacts[algo] = (algoImpacts[algo] || 0) + (val as number);
            });
        }
    });

    const maxImpact = Math.max(...Object.values(algoImpacts), 1);
    Object.entries(algoImpacts).forEach(([algo, val]) => {
        scoreDivergence.push({ algo, impact: Math.round((val / maxImpact) * 100) });
    });

    return { 
        drawName, 
        date, 
        predictionId, 
        matches, 
        missedOpportunities: missed, 
        scoreDivergence: scoreDivergence.sort((a,b) => b.impact - a.impact).slice(0, 8) 
    };
};
