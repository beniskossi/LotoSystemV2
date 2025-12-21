import { DrawResult, AntColonyPath } from '../types';

/**
 * MOTEUR D'OPTIMISATION PAR COLONIES DE FOURMIS (ACO) v3.4 - Production Final
 * Optimisation de la distribution des phéromones par accumulation tensorielle.
 */
export const runAntColonyOptimization = async (history: DrawResult[]): Promise<AntColonyPath[]> => {
    if (history.length < 20) return [];

    const numNodes = 90;
    const EVAPORATION_RATE = 0.35;
    const antsCount = 2000;
    const winnersLast = history[0].gagnants;

    // 1. Initialisation de la matrice de phéromones (Base neutre)
    const pheromones = Array.from({ length: numNodes + 1 }, () => new Float32Array(numNodes + 1).fill(0.1));

    // 2. Accumulateur de transitions (Suppression du dépôt immédiat)
    // On utilise un tampon pour calculer la masse totale des transitions avant application
    const deltaPheromones = Array.from({ length: numNodes + 1 }, () => new Float32Array(numNodes + 1).fill(0));

    /**
     * FIX: Correction de l'inversion temporelle.
     * history[0] est J-0 (Futur relatif au passé).
     * history[i+1] est J-(i+1) (Passé relatif à J-i).
     * Direction du flux : history[i+1] -> history[i]
     */
    for (let i = 0; i < history.length - 1; i++) {
        const sourceDraw = history[i + 1].gagnants; // Passé (T-1)
        const targetDraw = history[i].gagnants;     // Futur (T)
        
        // Pondération par récence (Décroissance exponentielle)
        const recencyWeight = Math.exp(-0.02 * i);

        sourceDraw.forEach(s => {
            targetDraw.forEach(t => {
                deltaPheromones[s][t] += (1.0 * recencyWeight);
            });
        });
    }

    // 3. Application du batch et Évaporation
    for (let i = 1; i <= numNodes; i++) {
        for (let j = 1; j <= numNodes; j++) {
            // Application de la règle ACO : (1-p) * tau + delta
            pheromones[i][j] = (pheromones[i][j] * (1 - EVAPORATION_RATE)) + deltaPheromones[i][j];
        }
    }

    // 4. Simulation de la colonie (Marche Aléatoire Pondérée)
    const pathResults: { path: number[], score: number }[] = [];

    for (let a = 0; a < antsCount; a++) {
        const path: number[] = [];
        
        // Point de départ : 40% sur le dernier tirage (Inertie), 60% exploration (Entropie)
        let currentPos = Math.random() > 0.6 
            ? winnersLast[Math.floor(Math.random() * 5)] 
            : Math.floor(Math.random() * 90) + 1;
        
        path.push(currentPos);

        while (path.length < 5) {
            const weights = pheromones[currentPos];
            const candidates: { num: number, weight: number }[] = [];
            
            for (let next = 1; next <= numNodes; next++) {
                if (path.includes(next)) continue;
                // Loi de puissance pour accentuer les sentiers à forte densité
                candidates.push({ num: next, weight: Math.pow(weights[next], 2.2) + 0.001 });
            }

            const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
            let r = Math.random() * totalWeight;
            let selected = candidates[0]?.num || Math.floor(Math.random() * 90) + 1;

            for (const cand of candidates) {
                r -= cand.weight;
                if (r <= 0) {
                    selected = cand.num;
                    break;
                }
            }
            currentPos = selected;
            path.push(selected);
        }

        // Évaluation de la cohésion du chemin
        let pathDensity = 0;
        for (let i = 0; i < path.length - 1; i++) {
            pathDensity += pheromones[path[i]][path[i+1]];
        }
        
        pathResults.push({ path: [...path].sort((a, b) => a - b), score: pathDensity });
    }

    // 5. Agrégation Statistique et Sélection Élite
    const uniquePaths: Record<string, { count: number, totalScore: number }> = {};
    pathResults.forEach(res => {
        const key = res.path.join(',');
        if (!uniquePaths[key]) uniquePaths[key] = { count: 0, totalScore: 0 };
        uniquePaths[key].count++;
        uniquePaths[key].totalScore += res.score;
    });

    return Object.entries(uniquePaths)
        .map(([key, data]) => ({
            numbers: key.split(',').map(Number),
            // Normalisation de la densité phéromonale
            pheromoneDensity: (data.totalScore / data.count) / 10,
            confidence: Math.min(99, Math.round((data.count / antsCount) * 400)) // Boost de visibilité pour les consensus
        }))
        .sort((a, b) => b.pheromoneDensity - a.pheromoneDensity)
        .slice(0, 5);
};
