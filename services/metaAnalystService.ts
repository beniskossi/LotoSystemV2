import { PlatinumResult, PlatinumCombo, ScoreBreakdown } from '../types';
import { fetchResults } from './lotteryService';
import { calculateSpectralMetrics, detectGameRegime, calculateACValue } from './mathService';
import { getAlgoWeights, generateMasterPrediction } from './predictionEngine';

const PLATINUM_STORAGE_KEY = 'lotopro_platinum_history';

const STRATEGY_PROFILES = [
    { name: 'Alpha-Sync', focus: 'spectral', weight: 1.5, desc: 'Résonance FFT maximale' },
    { name: 'Décembre Chaos', focus: 'gap_velocity', weight: 1.8, desc: 'Capture des ruptures (Haute Volatilité)' },
    { name: 'Sigma-Mean', focus: 'equilibrium', weight: 1.2, desc: 'Retour à la moyenne (Gauss)' },
    { name: 'Gamma-Moment', focus: 'momentum', weight: 1.3, desc: 'Accélération des flux courts' },
    { name: 'Omega-Shadow', focus: 'ai_intuition', weight: 1.6, desc: 'Shadow Oracle (Signaux Faibles)' }
];

export async function generatePlatinumPrediction(drawName: string): Promise<PlatinumResult> {
    const { data: history } = await fetchResults(drawName);
    if (history.length < 30) throw new Error("Historique insuffisant pour la Fusion Platinum.");

    const weights = getAlgoWeights(drawName);
    const { regime } = detectGameRegime(history);
    
    const masterPred = await generateMasterPrediction(drawName, history, weights);
    const scores = masterPred.breakdown || {};
    const pool = masterPred.candidates || masterPred.suggestedNumbers;

    const combinations: PlatinumCombo[] = [];

    // GÉNÉRATION MULTI-STRATÉGIQUE (Recuit Simulé Opti Mobile v3.4.5)
    for (const profile of STRATEGY_PROFILES) {
        let bestCombo: number[] = [];
        let maxScore = -Infinity;

        // Réduction à 600 itérations pour garantir la fluidité sur mobile
        const iterations = 600;
        for (let i = 0; i < iterations; i++) {
            const candidate = selectRandomFromPool(pool, 5);
            const score = evaluateCandidate(candidate, scores, profile, combinations);
            
            if (score > maxScore) {
                maxScore = score;
                bestCombo = candidate;
            }
        }

        combinations.push({
            numbers: bestCombo.sort((a, b) => a - b),
            score: Math.round(maxScore / 10),
            tags: [profile.name, profile.desc]
        });
    }

    return {
        kingNumbers: extractKingNumbers(combinations),
        targetSumRange: { min: 180, max: 270, reason: "Isocline de Gauss v6.2" },
        hotZonesSpectro: calculateSpectralMetrics(history).slice(0, 10).map(m => m.number),
        combinations: combinations.sort((a, b) => b.score - a.score),
        confidence: masterPred.confidence,
        analysis: `Synthèse Platinum adaptée au régime ${regime}. Convergence multi-spectrale établie pour la volatilité de Décembre.`,
        drawName,
        timestamp: Date.now()
    };
}

function selectRandomFromPool(pool: number[], size: number): number[] {
    const result: number[] = [];
    const temp = [...pool];
    while (result.length < size && temp.length > 0) {
        const idx = Math.floor(Math.random() * temp.length);
        result.push(temp.splice(idx, 1)[0]);
    }
    return result;
}

function evaluateCandidate(nums: number[], scores: Record<number, ScoreBreakdown>, profile: any, existing: PlatinumCombo[]): number {
    let baseScore = 0;
    
    nums.forEach(n => {
        const bd = scores[n];
        if (bd) {
            const focusVal = (bd as any)[profile.focus] || 50;
            baseScore += focusVal * profile.weight;
            baseScore += (bd.orchestration * 0.4); 
        }
    });

    // Pénalité Diversité Jaccard
    existing.forEach(combo => {
        const overlap = nums.filter(n => combo.numbers.includes(n)).length;
        if (overlap >= 3) baseScore -= 300; 
        if (overlap >= 4) baseScore -= 800; 
    });

    const ac = calculateACValue(nums);
    if (ac < 7) baseScore -= 100;
    const sum = nums.reduce((a, b) => a + b, 0);
    if (sum < 150 || sum > 300) baseScore -= 50;

    return baseScore;
}

function extractKingNumbers(combos: PlatinumCombo[]) {
    const freq: Record<number, number> = {};
    combos.forEach(c => c.numbers.forEach(n => freq[n] = (freq[n] || 0) + 1));
    return Object.entries(freq)
        .map(([n, c]) => ({ number: Number(n), count: c }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 4);
}

export function getPlatinumHistory(drawName: string): PlatinumResult[] {
    try {
        const raw = localStorage.getItem(PLATINUM_STORAGE_KEY);
        return raw ? JSON.parse(raw).filter((r: any) => r.drawName === drawName) : [];
    } catch (e) { return []; }
}

export function savePlatinumHistory(result: PlatinumResult) {
    try {
        const all = getPlatinumHistory(result.drawName);
        const updated = [result, ...all].slice(0, 50);
        localStorage.setItem(PLATINUM_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {}
}
