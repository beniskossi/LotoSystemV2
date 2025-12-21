import { fetchResults } from './lotteryService';
import { generateMasterPrediction, saveAlgoWeights, getAlgoWeights, getAdaptiveRules } from './predictionEngine';
import { runGeneticOptimization } from './geneticOptimizer';
import { detectGameRegime } from './mathService';
import type { AlgoWeights, ScoreBreakdown, AdaptiveRules } from '../types';

export interface TrainingResult {
    date: string;
    drawName: string;
    predictedNumbers: number[];
    actualWinningNumbers: number[];
    actualMachineNumbers: number[];
    hits: number[]; 
    hitCount: number; 
    isJackpot: boolean;
    confidence: number;
    breakdown?: Record<number, ScoreBreakdown>; 
}

export interface TrainingReport {
    totalTests: number;
    totalHits: number;
    averageHits: number;
    successRate: number;
    stabilityScore: number;
    stabilityLabel: 'Rocher' | 'Stable' | 'Volatile' | 'Chaos';
    winDistribution: { zero: number; one: number; two: number; three: number; four: number; five: number; };
    history: TrainingResult[];
    score: number;
    learnedPatternsSummary: Record<string, number>; 
    regimeInfo?: { regime: string; hurst: number };
}

export const runBacktestTraining = async (
    drawName: string, 
    requestedSampleSize: number = 30,
    onProgress?: (progress: number) => void,
    customWeights?: AlgoWeights
): Promise<TrainingReport> => {
    const { data: allResults } = await fetchResults(drawName, true);
    if (allResults.length < 25) throw new Error("Historique insuffisant pour backtest.");
    
    const regime = detectGameRegime(allResults);
    const actualSampleSize = Math.min(requestedSampleSize, allResults.length - 15);

    const trainingResults: TrainingResult[] = [];
    const distribution = { zero: 0, one: 0, two: 0, three: 0, four: 0, five: 0 };
    let totalHitsAcc = 0;
    let atLeastOneHitCount = 0;
    const hitCountsArray: number[] = [];
    
    // Suivi des patterns réels
    const patternSummary: Record<string, number> = {
        'Répétitions': 0,
        'Voisinages': 0,
        'Miroirs': 0
    };

    const weightsToUse = customWeights || getAlgoWeights(drawName);
    
    for (let i = actualSampleSize - 1; i >= 0; i--) {
        const targetDraw = allResults[i];
        const historyAtThatTime = allResults.slice(i + 1); 
        const prevDraw = historyAtThatTime[0];
        
        // Inférence réelle à l'instant T
        const prediction = await generateMasterPrediction(drawName, historyAtThatTime, weightsToUse, undefined, undefined, { isSimulation: true });
        const predicted = prediction.suggestedNumbers;
        const actual = targetDraw.gagnants;
        const hits = predicted.filter(n => actual.includes(n));
        const hitCount = hits.length;
        
        hitCountsArray.push(hitCount);
        totalHitsAcc += hitCount;
        if (hitCount > 0) atLeastOneHitCount++;
        
        if (hitCount === 0) distribution.zero++;
        else if (hitCount === 1) distribution.one++;
        else if (hitCount === 2) distribution.two++;
        else if (hitCount === 3) distribution.three++;
        else if (hitCount === 4) distribution.four++;
        else if (hitCount >= 5) distribution.five++;

        // Comptage des patterns réels dans le succès
        if (prevDraw) {
            hits.forEach(n => {
                if (prevDraw.gagnants.includes(n)) patternSummary['Répétitions']++;
                if (prevDraw.gagnants.includes(n-1) || prevDraw.gagnants.includes(n+1)) patternSummary['Voisinages']++;
                if (prevDraw.gagnants.includes(91-n)) patternSummary['Miroirs']++;
            });
        }

        trainingResults.unshift({
            date: targetDraw.date,
            drawName,
            predictedNumbers: predicted,
            actualWinningNumbers: actual,
            actualMachineNumbers: targetDraw.machine || [],
            hits,
            hitCount,
            isJackpot: hitCount === 5,
            confidence: prediction.confidence,
            breakdown: prediction.breakdown
        });

        if (onProgress) onProgress(Math.round(((actualSampleSize - i) / actualSampleSize) * 100));
        if (i % 5 === 0) await new Promise(r => setTimeout(r, 0));
    }

    const totalTests = trainingResults.length;
    const avg = totalTests > 0 ? totalHitsAcc / totalTests : 0;
    const variance = hitCountsArray.reduce((acc, val) => acc + Math.pow(val - avg, 2), 0) / totalTests;
    const stabilityScore = Math.sqrt(variance);

    return {
        totalTests,
        totalHits: totalHitsAcc,
        averageHits: parseFloat(avg.toFixed(2)),
        successRate: totalTests > 0 ? Math.round((atLeastOneHitCount / totalTests) * 100) : 0,
        stabilityScore: parseFloat(stabilityScore.toFixed(2)),
        stabilityLabel: stabilityScore < 0.7 ? 'Rocher' : stabilityScore > 1.8 ? 'Chaos' : 'Stable',
        winDistribution: distribution,
        history: trainingResults,
        score: Math.min(100, Math.round((distribution.two * 25 + distribution.three * 100 + distribution.four * 500 + distribution.five * 2500) / totalTests)),
        learnedPatternsSummary: patternSummary,
        regimeInfo: { regime: regime.regime, hurst: regime.hurst }
    };
};

export const optimizeAlgorithms = async (
    drawName: string, 
    onStatus: (status: string) => void,
    options: { generations: number; sampleSize: number } = { generations: 15, sampleSize: 30 },
    onTelemetry?: (data: any) => void
): Promise<{ bestWeights: AlgoWeights, improvement: number, generations: number, oldWeights: AlgoWeights }> => {
    onStatus(`[CORE] Initialisation du Darwin Worker pour ${drawName}...`);
    
    const currentWeights = getAlgoWeights(drawName);
    const rules = getAdaptiveRules(drawName);
    
    const result = await runGeneticOptimization(
        drawName, 
        currentWeights, 
        rules,
        { 
            maxGenerations: options.generations, 
            historyDepth: options.sampleSize, 
            populationSize: 35,
            mutationRate: 0.4,
            eliteSize: 5
        },
        (data) => {
            if (onTelemetry) onTelemetry(data);
            onStatus(`[GEN ${data.gen}] Fitness Max: ${data.bestFitness} | Diversité: ${Math.round(data.diversity * 100)}%`);
        }
    );

    const oldReport = await runBacktestTraining(drawName, options.sampleSize, undefined, currentWeights);
    const newReport = await runBacktestTraining(drawName, options.sampleSize, undefined, result.bestChromosome.weights);
    
    const improvement = parseFloat((newReport.score - oldReport.score).toFixed(2));

    return {
        bestWeights: result.bestChromosome.weights,
        improvement,
        generations: options.generations,
        oldWeights: currentWeights
    };
};
