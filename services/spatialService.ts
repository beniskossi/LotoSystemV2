import { fetchResults } from './lotteryService';
import type { SpatialMetrics, SpatialPattern, DrawResult } from '../types';

// Grille de Loto : 90 numéros
// 10 colonnes (1-10, 11-20...) sur 9 lignes
const GRID_COLS = 10;
const GRID_ROWS = 9;

export interface BarycenterPoint {
    x: number;
    y: number;
    drawIndex: number; // 0 = plus récent
}

export const calculateSpatialMetrics = async (drawName: string): Promise<SpatialMetrics> => {
    const { data: results } = await fetchResults(drawName);
    return computeSpatialData(results);
};

// Nouvelle fonction pour calculer l'historique du barycentre
export const getBarycenterTrajectory = (results: DrawResult[], limit: number = 10): BarycenterPoint[] => {
    const trajectory: BarycenterPoint[] = [];
    const subset = results.slice(0, limit);

    subset.forEach((draw, index) => {
        let sumX = 0, sumY = 0;
        const count = draw.gagnants.length;
        
        if (count === 0) return;

        draw.gagnants.forEach(n => {
            // Conversion N (1-90) en Coordonnées Matricielles (0-9, 0-8)
            const nAdj = n - 1;
            const x = nAdj % GRID_COLS;
            const y = Math.floor(nAdj / GRID_COLS);
            sumX += x;
            sumY += y;
        });

        trajectory.push({
            x: parseFloat((sumX / count).toFixed(2)),
            y: parseFloat((sumY / count).toFixed(2)),
            drawIndex: index
        });
    });

    return trajectory;
};

// Helper interne qui travaille sur les données brutes
const computeSpatialData = (results: DrawResult[]): SpatialMetrics => {
    // 1. Calcul de la densité (Heatmap) sur les 50 derniers tirages
    const gridDensity = new Array(91).fill(0);
    const recentResults = results.slice(0, 50);
    
    recentResults.forEach(draw => {
        draw.gagnants.forEach(num => {
            if (num >= 1 && num <= 90) gridDensity[num]++;
        });
    });

    // 2. Détection de patterns géométriques sur le DERNIER tirage
    const detectedPatterns: SpatialPattern[] = [];
    if (results.length > 0) {
        const lastDraw = results[0].gagnants;
        const numSet = new Set(lastDraw);

        // A. Lignes Horizontales
        for (let row = 0; row < GRID_ROWS; row++) {
            const start = row * 10 + 1;
            const end = start + 9;
            const matches = lastDraw.filter(n => n >= start && n <= end);
            if (matches.length >= 3) {
                detectedPatterns.push({
                    name: `Ligne Horizontale (${start}-${end})`,
                    numbers: matches,
                    score: matches.length * 20
                });
            }
        }

        // B. Colonnes Verticales
        for (let col = 1; col <= 10; col++) {
            const colDigit = col % 10;
            const matches = lastDraw.filter(n => n % 10 === colDigit || (col === 10 && n % 10 === 0));
            if (matches.length >= 3) {
                detectedPatterns.push({
                    name: `Colonne Verticale (Finale ${colDigit === 0 ? 0 : colDigit})`,
                    numbers: matches,
                    score: matches.length * 25
                });
            }
        }

        // C. Clusters (Zone compacte)
        let clusterPoints: number[] = [];
        lastDraw.forEach(n => {
            const neighbors = [n-1, n+1, n-10, n+10, n-11, n-9, n+9, n+11];
            if (neighbors.some(neighbor => numSet.has(neighbor))) {
                clusterPoints.push(n);
            }
        });
        if (clusterPoints.length >= 3) {
            detectedPatterns.push({
                name: "Cluster (Zone Dense)",
                numbers: [...new Set(clusterPoints)],
                score: clusterPoints.length * 15
            });
        }
    }

    // 3. Calcul du Barycentre du DERNIER tirage
    const traj = getBarycenterTrajectory(results, 1);
    const barycenter = traj.length > 0 ? { x: traj[0].x, y: traj[0].y } : { x: 4.5, y: 4 };

    return {
        gridDensity,
        detectedPatterns,
        barycenter
    };
};

export const getSpatialScores = (data: DrawResult[]): Record<number, number> => {
    const metrics = computeSpatialData(data);
    const scores: Record<number, number> = {};
    const maxDensity = Math.max(...metrics.gridDensity);
    
    for(let i=1; i<=90; i++) {
        const density = metrics.gridDensity[i] || 0;
        scores[i] = maxDensity > 0 ? (density / maxDensity) * 100 : 0;
    }
    
    return scores;
};
