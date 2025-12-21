import type { DrawResult, DecisionNode, ForestVote, ForestWeights } from '../types';
import { fetchResults } from './lotteryService';

const TREE_WEIGHTS_KEY = 'lotopro_forest_weights';

const DEFAULT_WEIGHTS: ForestWeights = {
    temporal: 0.45,
    spatial: 0.35,
    structural: 0.20
};

interface TrainingExample {
    features: Record<string, boolean>;
    label: 0 | 1;
}

const FEATURE_DEFINITIONS = [
    { key: 'isCriticalGap', category: 'temporal', label: 'Sur-Écart' },
    { key: 'isHot', category: 'structural', label: 'Tendance Chaude' }, 
    { key: 'hasNeighborYesterday', category: 'spatial', label: 'Voisinage J-1' },
    { key: 'isInHotZone', category: 'spatial', label: 'Zone Densité' }, 
    { key: 'isRecentRepeat', category: 'temporal', label: 'Echo (Répét.)' }, 
    { key: 'isMirrorPotential', category: 'structural', label: 'Potentiel Miroir' }, 
    { key: 'averageGapLow', category: 'temporal', label: 'Stabilité Temp.' } 
];

const extractFeatures = (num: number, results: DrawResult[]): Record<string, boolean> => {
    if (results.length === 0) return {};
    const recent30 = results.slice(0, 30);
    const lastDraw = results[0];
    const freq30 = recent30.filter(r => r.gagnants.includes(num)).length;
    
    let gap = 0;
    for(let i=0; i<results.length; i++) {
        if(results[i].gagnants.includes(num)) { gap = i; break; }
    }
    
    let gapSum = 0, gapCount = 0, lastIdx = gap;
    for(let i=lastIdx+1; i<Math.min(results.length, 150); i++) {
        if(results[i].gagnants.includes(num)) {
            gapSum += (i - lastIdx); gapCount++; lastIdx = i;
            if(gapCount >= 5) break;
        }
    }
    const avgGap = gapCount > 0 ? gapSum / gapCount : 20;
    const winnersYesterday = lastDraw?.gagnants || [];
    const hasNeighbor = winnersYesterday.includes(num - 1) || winnersYesterday.includes(num + 1);
    const decade = Math.floor((num-1) / 10);
    let decadeCount = 0;
    results.slice(0, 5).forEach(r => { r.gagnants.forEach(n => { if(Math.floor((n-1)/10) === decade) decadeCount++; }); });
    const isInHotZone = decadeCount >= 4;
    const isMirrorPotential = winnersYesterday.includes(91 - num);
    const isRecentRepeat = results.slice(0, 3).some(r => r.gagnants.includes(num));

    return {
        isCriticalGap: gap > (avgGap * 1.5),
        isHot: freq30 >= 5,
        hasNeighborYesterday: hasNeighbor,
        isInHotZone,
        isRecentRepeat,
        isMirrorPotential,
        averageGapLow: avgGap < 12
    };
};

const calculateEntropy = (examples: TrainingExample[]): number => {
    if (examples.length === 0) return 0;
    const positive = examples.filter(e => e.label === 1).length;
    const pPos = positive / examples.length;
    const pNeg = 1 - pPos;
    if (pPos === 0 || pNeg === 0) return 0;
    return - (pPos * Math.log2(pPos) + pNeg * Math.log2(pNeg));
};

const buildTree = (examples: TrainingExample[], features: string[], depth: number = 0): DecisionNode => {
    const positives = examples.filter(e => e.label === 1).length;
    const purity = positives / examples.length;
    const samples = examples.length;

    if (purity > 0.85 || purity < 0.1 || features.length === 0 || depth >= 4 || samples < 5) {
        return {
            id: `leaf_${depth}_${Math.random()}`,
            type: 'result',
            label: purity > 0.3 ? `CIBLE (${Math.round(purity*100)}%)` : 'REJET',
            value: purity > 0.3 ? 1 : 0,
            samples
        };
    }

    let bestFeature = features[0];
    let maxGain = -1;
    const rootEntropy = calculateEntropy(examples);

    features.forEach(f => {
        const trueSet = examples.filter(e => e.features[f] === true);
        const falseSet = examples.filter(e => e.features[f] === false);
        if (trueSet.length === 0 || falseSet.length === 0) return;

        const weightedEntropy = (trueSet.length / samples) * calculateEntropy(trueSet) + 
                                (falseSet.length / samples) * calculateEntropy(falseSet);
        const gain = rootEntropy - weightedEntropy;
        if (gain > maxGain) { maxGain = gain; bestFeature = f; }
    });

    if (maxGain <= 0) {
        return {
            id: `leaf_fallback_${depth}`,
            type: 'result',
            label: purity > 0.2 ? 'PROBABLE' : 'FAIBLE',
            value: purity > 0.2 ? 1 : 0,
            samples
        };
    }

    const featureLabel = FEATURE_DEFINITIONS.find(fd => fd.key === bestFeature)?.label || bestFeature;

    return {
        id: `node_${bestFeature}_${depth}`,
        label: featureLabel,
        type: 'condition',
        feature: bestFeature,
        gain: parseFloat(maxGain.toFixed(4)),
        samples,
        children: [
            buildTree(examples.filter(e => e.features[bestFeature] === true), features.filter(f => f !== bestFeature), depth + 1),
            buildTree(examples.filter(e => e.features[bestFeature] === false), features.filter(f => f !== bestFeature), depth + 1)
        ]
    };
};

export const runDecisionForest = async (drawName: string): Promise<ForestVote[]> => {
    const { data: results } = await fetchResults(drawName);
    if (results.length < 40) return [];

    const trainingData: TrainingExample[] = [];
    results.slice(0, 50).forEach((target, idx) => {
        const context = results.slice(idx + 1);
        if (context.length >= 30) {
            target.gagnants.forEach(n => trainingData.push({ features: extractFeatures(n, context), label: 1 }));
            for(let i=0; i<8; i++) {
                const rnd = Math.floor(Math.random()*90)+1;
                if(!target.gagnants.includes(rnd)) {
                    trainingData.push({ features: extractFeatures(rnd, context), label: 0 });
                }
            }
        }
    });

    const root = buildTree(trainingData, FEATURE_DEFINITIONS.map(f => f.key));
    const candidates: ForestVote[] = [];

    const traverse = (node: DecisionNode, feats: Record<string, boolean>): { score: number } => {
        if (node.type === 'result') return { score: Number(node.value) * (node.samples || 1) };
        const val = feats[node.feature!];
        const next = val ? node.children![0] : node.children![1];
        return traverse(next, feats);
    };

    for (let num = 1; num <= 90; num++) {
        const features = extractFeatures(num, results);
        const { score } = traverse(root, features);
        
        if (score > 0) {
            let t=0, s=0, st=0;
            FEATURE_DEFINITIONS.forEach(fd => {
                if (features[fd.key]) {
                    if (fd.category === 'temporal') t += 20;
                    if (fd.category === 'spatial') s += 20;
                    if (fd.category === 'structural') st += 20;
                }
            });

            candidates.push({
                candidate: num,
                score: Math.round(score),
                votes: { temporal: t, spatial: s, structural: st },
                decisionPath: root,
                features
            });
        }
    }
    return candidates.sort((a,b) => b.score - a.score).slice(0, 20);
};

export const getForestWeights = (drawName: string): ForestWeights => {
    try {
        const raw = localStorage.getItem(TREE_WEIGHTS_KEY);
        if (raw) return JSON.parse(raw)[drawName] || DEFAULT_WEIGHTS;
    } catch (e) {}
    return DEFAULT_WEIGHTS;
};
