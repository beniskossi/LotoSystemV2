import { ALL_DRAWS } from '../constants';
import { fetchResults } from './lotteryService';
import type { DrawResult } from '../types';

export interface InterGameHeat {
    sourceGame: string;
    targetGame: string;
    correlationFactor: number; 
    migratingNumbers: number[];
}

/**
 * Analyse si les résultats d'un jeu influencent mathématiquement le suivant dans la même journée.
 * Version v3.3 : Utilise la similarité de Jaccard pour une corrélation réelle.
 */
export const analyzeMigrationFlux = async (targetDrawName: string): Promise<InterGameHeat | null> => {
    const draws = ALL_DRAWS;
    const currentIndex = draws.findIndex(d => d.name === targetDrawName);
    if (currentIndex <= 0) return null;

    const prevDrawDef = draws[currentIndex - 1];
    
    try {
        const [{ data: targetHist }, { data: sourceHist }] = await Promise.all([
            fetchResults(targetDrawName),
            fetchResults(prevDrawDef.name)
        ]);

        if (targetHist.length < 20 || sourceHist.length < 20) return null;

        let totalJaccard = 0;
        let intersectionCount = 0;
        const migrationFreq: Record<number, number> = {};

        targetHist.forEach(tDraw => {
            const sameDaySource = sourceHist.find(s => s.date === tDraw.date);
            if (sameDaySource) {
                intersectionCount++;
                const intersection = tDraw.gagnants.filter(n => sameDaySource.gagnants.includes(n));
                const unionSize = new Set([...tDraw.gagnants, ...sameDaySource.gagnants]).size;
                
                // Jaccard Index = Intersection / Union
                totalJaccard += (intersection.length / unionSize);
                
                intersection.forEach(n => migrationFreq[n] = (migrationFreq[n] || 0) + 1);
            }
        });

        if (intersectionCount === 0) return null;

        // Facteur de corrélation basé sur Jaccard (normalisé pour être visible entre 0-100)
        // Une similarité de Jaccard de 0.1 (1 numéro commun sur 9) est déjà significative.
        const avgJaccard = totalJaccard / intersectionCount;
        const factor = Math.min(100, Math.round(avgJaccard * 400)); 
        
        // Seuil de bruit : un numéro n'est "migrant" que s'il apparaît dans au moins 10% des intersections
        const minThreshold = Math.max(2, Math.round(intersectionCount * 0.1));

        const hotMigrators = Object.entries(migrationFreq)
            .filter(([, count]) => count >= minThreshold)
            .sort((a,b) => b[1] - a[1])
            .slice(0, 5)
            .map(e => Number(e[0]));

        return {
            sourceGame: prevDrawDef.name,
            targetGame: targetDrawName,
            correlationFactor: factor,
            migratingNumbers: hotMigrators
        };
    } catch (e) {
        return null;
    }
};
