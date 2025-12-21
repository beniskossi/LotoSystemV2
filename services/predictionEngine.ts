import type { DrawResult, Prediction, AlgoWeights, ScoreBreakdown, AdaptiveRules, TicketAnalysisResult, ForensicReport } from '../types';
import { fetchResults } from './lotteryService';
import { savePredictionToHistory, getPredictionHistory } from './predictionHistoryService';
import { calculateOrchestrationScores } from './orchestrationService'; 
import { 
    calculateVolatility, getSpectralScores, calculateMarkovProbabilities, 
    getDigitalRootScores, getVelocityScores, calculateACValue, getPoissonScores, 
    detectGameRegime, calculateBayesianProbability, calculateSequenceAttention,
    calculateCorrelationMatrix, calculateEquilibriumScores, calculateAssociativeScores,
    calculateSpectralMetrics, calculateBrierCalibration, calculateMachineLeakage,
    calculateShannonEntropy
} from './mathService';
import { getSpatialScores } from './spatialService';
import { getTemporalScores } from './temporalAnalysisService';
import { analyzeDrawLogic } from './geminiService';

const DRAW_STRATEGY_MAP: Record<string, Partial<AlgoWeights>> = {
    'National': { spectral: 0.28, temporal: 0.22, orchestration: 0.15, equilibrium: 0.12 },
    'Lucky Tuesday': { gap_velocity: 0.26, poisson: 0.20, momentum: 0.16, frequency: 0.12 },
    'Fortune Thursday': { gap_velocity: 0.26, poisson: 0.20, momentum: 0.16, frequency: 0.12 },
    'Friday Bonanza': { association: 0.26, markov: 0.22, transformer: 0.16, bayes: 0.12 },
    'Midweek': { orchestration: 0.22, transformer: 0.22, spectral: 0.16, digital_root: 0.16 },
    'Monday Special': { momentum: 0.28, frequency: 0.22, leader_succession: 0.16, spatial: 0.12 }
};

export const getDefaultWeights = (drawName?: string): AlgoWeights => {
    const base = {
        orchestration: 0.08, momentum: 0.08, spectral: 0.08, temporal: 0.08, transformer: 0.06,
        spatial: 0.05, markov: 0.06, frequency: 0.06, association: 0.05, bayes: 0.05,
        equilibrium: 0.05, ai_intuition: 0.05, digital_root: 0.05, gap_velocity: 0.08, poisson: 0.06,
        leader_succession: 0.06
    };
    if (drawName && DRAW_STRATEGY_MAP[drawName]) return { ...base, ...DRAW_STRATEGY_MAP[drawName] } as AlgoWeights;
    return base;
};

export const getDefaultRules = (): AdaptiveRules => ({
    hotGapMin: 5, hotGapMax: 15, criticalZoneMin: 12, criticalZoneMax: 18,
    lambdaDecay: 0.12, machineBoost: 35, mirrorBoost: 25, echoDecay: 0.12
});

export const getAdaptiveRules = (drawName: string): AdaptiveRules => {
    try {
        const raw = localStorage.getItem('lotopro_adaptive_rules');
        if (raw) {
            const all = JSON.parse(raw);
            if (all[drawName]) return all[drawName];
        }
    } catch (e) {}
    return getDefaultRules();
};

export const saveAdaptiveRules = async (drawName: string, rules: AdaptiveRules) => {
    const raw = localStorage.getItem('lotopro_adaptive_rules');
    const all = raw ? JSON.parse(raw) : {};
    all[drawName] = rules;
    localStorage.setItem('lotopro_adaptive_rules', JSON.stringify(all));
};

export const getAlgoWeights = (drawName: string): AlgoWeights => {
    try {
        const raw = localStorage.getItem('lotopro_algo_weights');
        if (raw) {
            const all = JSON.parse(raw);
            if (all[drawName]) return { ...getDefaultWeights(drawName), ...all[drawName] };
        }
    } catch (e) {}
    return getDefaultWeights(drawName);
};

export const saveAlgoWeights = async (drawName: string, weights: AlgoWeights) => {
    const raw = localStorage.getItem('lotopro_algo_weights');
    const all = raw ? JSON.parse(raw) : {};
    all[drawName] = weights;
    localStorage.setItem('lotopro_algo_weights', JSON.stringify(all));
};

const calculateRankFusion = (breakdowns: Record<number, ScoreBreakdown>, weights: AlgoWeights): Record<number, number> => {
    const finalScores: Record<number, number> = {};
    const algos = Object.keys(weights) as (keyof AlgoWeights)[];
    const algoRanks: Record<string, number[]> = {};
    
    algos.forEach(algo => {
        algoRanks[algo] = Array.from({ length: 90 }, (_, i) => i + 1)
            .sort((a, b) => (breakdowns[b][algo] || 0) - (breakdowns[a][algo] || 0));
    });

    for (let n = 1; n <= 90; n++) {
        let weightedRankSum = 0;
        algos.forEach(algo => {
            const rank = algoRanks[algo].indexOf(n);
            if (rank !== -1) {
                const rankScore = Math.pow(90 - rank, 1.4); 
                weightedRankSum += rankScore * (weights[algo] || 0);
            }
        });
        finalScores[n] = weightedRankSum;
    }
    return finalScores;
};

export const generateMasterPrediction = async (
    drawName: string, 
    customHistory?: DrawResult[],
    customWeights?: AlgoWeights,
    _rules?: AdaptiveRules,
    _metadata?: any,
    options?: { isSimulation: boolean }
): Promise<Prediction> => {
  const { data } = customHistory ? { data: customHistory } : await fetchResults(drawName);
  if (data.length < 15) return { analysis: "Flux insuffisant.", suggestedNumbers: [], confidence: 0 };

  const { regime, hurst } = detectGameRegime(data);
  const entropy = calculateShannonEntropy(data);
  const weights = customWeights || getAlgoWeights(drawName);
  
  const adjustedWeights = { ...weights };
  const isHighEntropy = entropy.normalized > 0.92;

  if (isHighEntropy) {
      adjustedWeights.momentum *= 1.5;
      adjustedWeights.gap_velocity *= 1.5;
      adjustedWeights.spectral *= 0.5;
  } else if (regime === 'PERSISTANT') {
      adjustedWeights.spectral *= 1.4;
      adjustedWeights.markov *= 1.2;
  }

  const [
      orchestration, spectral, markov, poisson, spatial, temporal, 
      digitalRoot, velocity, bayesian, attention, equilibrium, machineLeakage, aiReasoning
  ] = await Promise.all([
      calculateOrchestrationScores(data), getSpectralScores(data), Promise.resolve(Object.fromEntries(calculateMarkovProbabilities(data))), 
      getPoissonScores(data), getSpatialScores(data), getTemporalScores(drawName, data),
      getDigitalRootScores(data), getVelocityScores(data), calculateBayesianProbability(data),
      calculateSequenceAttention(data), calculateEquilibriumScores(data), 
      Promise.resolve(calculateMachineLeakage(data)),
      options?.isSimulation ? Promise.resolve(null) : analyzeDrawLogic(drawName, data)
  ]);

  const matrix = calculateCorrelationMatrix(data);
  const anchors = Object.entries(spectral).sort((a,b) => (b[1] as number) - (a[1] as number)).slice(0, 3).map(e => parseInt(e[0]));
  const associative = calculateAssociativeScores(anchors, matrix);

  const breakdown: Record<number, ScoreBreakdown> = {};
  const aiIntuitionScores: Record<number, number> = {};
  if (aiReasoning?.suggestedFocus) aiReasoning.suggestedFocus.forEach(n => aiIntuitionScores[n] = 100);

  for (let n = 1; n <= 90; n++) {
      breakdown[n] = {
          frequency: (getVelocityScores(data)[n] || 0),
          markov: Math.round((markov[n] || 0) * 100),
          association: associative[n] || 0,
          bayes: (bayesian[n] || 0),
          orchestration: (orchestration[n] || 0) + (machineLeakage[n] || 0),
          transformer: (attention[n] || 0),
          spectral: (spectral[n] || 0),
          spatial: (spatial[n] || 0),
          temporal: (temporal[n] || 0),
          equilibrium: equilibrium[n] || 0,
          momentum: (getMomentumScores(data)[n] || 0),
          ai_intuition: (aiIntuitionScores[n] || 0),
          digital_root: (digitalRoot[n] || 0),
          gap_velocity: (velocity[n] || 0),
          poisson: (poisson[n] || 0),
          leader_succession: (orchestration[n] || 0)
      };
  }

  const finalScores = calculateRankFusion(breakdown, adjustedWeights);
  const sorted = Object.entries(finalScores).sort((a, b) => (b[1] as number) - (a[1] as number));
  
  const poolSize = isHighEntropy ? 25 : 15;
  const suggested = sorted.slice(0, 5).map(c => parseInt(c[0])).sort((a,b) => a-b);
  
  let confidence = 50;
  if (sorted.length > 0) {
      confidence = Math.min(99, Math.max(10, Math.round((sorted[0][1] as number) / 1.7)));
  }
  
  if (isHighEntropy) confidence *= 0.8;

  const hist = getPredictionHistory(drawName);
  if (hist.length >= 5) {
      const calib = calculateBrierCalibration(hist);
      if (calib.reliability < 70) confidence *= (calib.reliability / 100);
  }
  confidence = Math.round(confidence);

  const result: Prediction = {
      analysis: isHighEntropy 
        ? `Alerte Chaos : Signal stochastique instable (${(entropy.normalized * 100).toFixed(1)}%). Stratégie de couverture large activée.`
        : `Consensus Nexus Platinum validé sur régime ${regime}. L'indice de Hurst ${hurst.toFixed(2)} confirme une trajectoire stable.`,
      suggestedNumbers: suggested,
      candidates: sorted.slice(0, poolSize).map(c => parseInt(c[0])),
      confidence: confidence,
      breakdown: breakdown,
      volatilityAdjustment: isHighEntropy ? "MAX_DILUTION" : "NOMINAL"
  };

  if (!options?.isSimulation) savePredictionToHistory(drawName, result);
  return result;
};

export const getMomentumScores = (data: DrawResult[]) => {
    const scores: Record<number, number> = {};
    data.slice(0, 12).forEach((d, idx) => {
        const weight = (12 - idx) * 10;
        d.gagnants.forEach(n => scores[n] = (scores[n] || 0) + weight);
    });
    return scores;
};

export const getStrategyName = (weights: AlgoWeights): string => {
    const sorted = Object.entries(weights).sort((a,b) => (b[1] as number) - (a[1] as number));
    if (sorted[0][1] > 0.25) return `Focus ${sorted[0][0].toUpperCase()}`;
    return "Nexus Fusion Master";
};

export const analyzeTicketStrength = async (numbers: number[], drawName: string): Promise<TicketAnalysisResult> => {
    const sum = numbers.reduce((a, b) => a + b, 0);
    const ac = calculateACValue(numbers);
    let score = 50;
    if (sum > 185 && sum < 265) score += 20;
    if (ac >= 7) score += 15;
    return {
        score: Math.min(100, score),
        verdict: score > 80 ? "Robuste" : score > 50 ? "Standard" : "Instable",
        metrics: { sum, parityRatio: 'N/A', acValue: ac, algoScore: score },
        warnings: score < 45 ? ["Convergence stochastique faible"] : [],
        strengths: score > 85 ? ["Structure à haute résonance"] : []
    };
};

export const calculateCorrectionsFromForensics = (
    currentWeights: AlgoWeights, 
    currentRules: AdaptiveRules, 
    report: ForensicReport
): { newWeights: AlgoWeights, newRules: AdaptiveRules, reasoning: string[] } => {
    const newWeights = { ...currentWeights };
    const newRules = { ...currentRules };
    const reasoning: string[] = [];

    const hits = report.matches.filter(m => m.errorType === 'Hit').length;
    
    if (hits < 2) {
        reasoning.push("Réglage : Performance infra-critique détectée.");
        report.scoreDivergence.forEach(div => {
            if (div.impact > 60) {
                const k = div.algo as keyof AlgoWeights;
                if (newWeights[k] !== undefined) {
                    newWeights[k] = (newWeights[k] || 0) + 0.05;
                    reasoning.push(`Boost : Algorithme ${div.algo} renforcé (+5%).`);
                }
            }
        });
    }

    const mirrors = report.matches.filter(m => m.errorType === 'Miroir').length;
    if (mirrors >= 1) {
        newRules.mirrorBoost = Math.min(100, (newRules.mirrorBoost || 25) + 12);
        reasoning.push("Adaptation : Corrélation miroir détectée.");
    }

    const keys = Object.keys(newWeights) as (keyof AlgoWeights)[];
    const total = keys.reduce((sum, k) => sum + (newWeights[k] || 0), 0);
    if (total > 0) keys.forEach(k => newWeights[k] = parseFloat(((newWeights[k] || 0) / total).toFixed(4)));

    return { newWeights, newRules, reasoning };
};
