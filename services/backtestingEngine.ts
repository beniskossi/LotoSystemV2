import { fetchResults } from './lotteryService';
import { generateMasterPrediction } from './predictionEngine';
import type { AlgoWeights, DrawResult } from '../types';

const PAYOUTS = { 2: 1000, 3: 10000, 4: 100000, 5: 10000000 };
const TICKET_COST = 100;
const INITIAL_BANKROLL = 10000;

export interface BacktestReport {
    drawName: string;
    totalDraws: number;
    netProfit: number;
    roi: number;
    maxDrawdown: number;
    winRate: number; 
    history: { date: string, balance: number, hits: number }[];
}

/**
 * Simule une stratégie de jeu sur une période historique.
 * RÉEL : Utilise un fenêtrage strict (L'IA ne voit que le passé relatif à T).
 */
export const runSurvivalSimulation = async (
    drawName: string, 
    weights: AlgoWeights, 
    depth: number = 40
): Promise<BacktestReport> => {
    // results est DESC (récent -> ancien)
    const { data: allResults } = await fetchResults(drawName);
    if (allResults.length < depth + 20) throw new Error("Historique insuffisant pour simulation de survie (min 60 tirages).");

    let currentBalance = INITIAL_BANKROLL;
    let peakBalance = INITIAL_BANKROLL;
    let maxDD = 0;
    let wins = 0;
    const history: BacktestReport['history'] = [];

    // Fenêtre de test : on prend les 'depth' tirages et on simule chronologiquement (ancien vers récent)
    const testWindow = allResults.slice(0, depth).reverse();

    for (const targetDraw of testWindow) {
        // Pour chaque cible, on isole tout ce qui est strictement PLUS ANCIEN qu'elle
        const targetIdxInAll = allResults.findIndex(r => r.id === targetDraw.id);
        
        // Tout ce qui suit dans l'index DESC est le passé réel de ce tirage
        const historicalContext = allResults.slice(targetIdxInAll + 1);
        
        if (historicalContext.length < 15) continue;

        // Inférence à l'instant T
        const pred = await generateMasterPrediction(drawName, historicalContext, weights, undefined, undefined, { isSimulation: true });
        const suggested = pred.suggestedNumbers.slice(0, 5);
        const actual = targetDraw.gagnants;
        const hits = suggested.filter(n => actual.includes(n)).length;

        // Comptabilité
        currentBalance -= TICKET_COST; 
        if (hits >= 2) {
            currentBalance += (PAYOUTS as any)[hits] || 0;
            wins++;
        }

        // Drawdown Tracking
        if (currentBalance > peakBalance) peakBalance = currentBalance;
        const dd = peakBalance > 0 ? ((peakBalance - currentBalance) / peakBalance) * 100 : 0;
        if (dd > maxDD) maxDD = dd;

        history.push({
            date: targetDraw.date,
            balance: currentBalance,
            hits: hits
        });
    }

    return {
        drawName,
        totalDraws: history.length,
        netProfit: currentBalance - INITIAL_BANKROLL,
        roi: history.length > 0 ? ((currentBalance - INITIAL_BANKROLL) / (history.length * TICKET_COST)) * 100 : 0,
        maxDrawdown: parseFloat(maxDD.toFixed(2)),
        winRate: history.length > 0 ? (wins / history.length) * 100 : 0,
        history
    };
};
