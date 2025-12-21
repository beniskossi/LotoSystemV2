/**
 * Nexus Heavy Math Worker v2.0
 * Traitement tensoriel et analytique déporté
 */

// Cache interne au worker pour éviter les calculs redondants
const COMPUTE_CACHE = new Map<string, any>();

self.onmessage = async (e) => {
    const { task, history, drawName } = e.data;
    if (!history) return;
    
    const cacheKey = `${task}_${drawName}_${history.length}_${history[0]?.id}`;

    if (COMPUTE_CACHE.has(cacheKey)) {
        self.postMessage({ task, result: COMPUTE_CACHE.get(cacheKey), fromCache: true });
        return;
    }

    let result: any;

    switch (task) {
        case 'correlation_matrix':
            result = calculateCorrelation(history);
            break;
        case 'spectral_analysis':
            result = calculateSpectral(history);
            break;
        case 'fractal_memory':
            result = calculateFractal(history);
            break;
        case 'succession_matrix':
            result = calculateSuccession(history);
            break;
        default:
            return;
    }

    COMPUTE_CACHE.set(cacheKey, result);
    // Limiter la taille du cache à 50 entrées
    if (COMPUTE_CACHE.size > 50) {
        const firstKey = COMPUTE_CACHE.keys().next().value;
        if (firstKey) COMPUTE_CACHE.delete(firstKey);
    }

    self.postMessage({ task, result });
};

function calculateCorrelation(history: any[]) {
    const matrix: Record<number, { affinities: Record<number, number> }> = {};
    for (let i = 1; i <= 90; i++) matrix[i] = { affinities: {} };
    const sample = history.slice(0, 300);
    sample.forEach(draw => {
        const nums = draw.gagnants;
        for (let i = 0; i < nums.length; i++) {
            for (let j = 0; j < nums.length; j++) {
                if (i === j) continue;
                matrix[nums[i]].affinities[nums[j]] = (matrix[nums[i]].affinities[nums[j]] || 0) + 1;
            }
        }
    });
    const nTotal = sample.length;
    for (let i = 1; i <= 90; i++) {
        const affs = matrix[i].affinities;
        Object.keys(affs).forEach(k => {
            const key = parseInt(k);
            affs[key] = Math.min(100, Math.round((affs[key] / (nTotal * (5/90) * (5/90))) * 12));
        });
    }
    return matrix;
}

function calculateSpectral(results: any[]) {
    const N = Math.min(128, results.length);
    if (N < 10) return [];
    const data = [];
    for (let num = 1; num <= 90; num++) {
        const signal = results.slice(0, N).map(d => (d.gagnants.includes(num) ? 1 : 0));
        const mean = signal.reduce((a, b) => a + b, 0) / N;
        let maxPower = 0;
        let dominantP = 0;
        const components = [];
        for (let k = 1; k < N / 2; k++) {
            let re = 0, im = 0;
            for (let n = 0; n < N; n++) {
                const angle = (2 * Math.PI * k * n) / N;
                re += (signal[n] - mean) * Math.cos(angle);
                im -= (signal[n] - mean) * Math.sin(angle);
            }
            const power = (re * re + im * im) / N;
            if (power > maxPower) { maxPower = power; dominantP = N / k; }
            components.push({ k, amplitude: (2 * Math.sqrt(re * re + im * im)) / N, phase: Math.atan2(im, re) });
        }
        const projection = [];
        const topHarmonics = components.sort((a,b) => b.amplitude - a.amplitude).slice(0, 4);
        for (let t = N; t < N + 5; t++) {
            let val = 0;
            topHarmonics.forEach(h => val += h.amplitude * Math.cos((2 * Math.PI * h.k * t / N) - h.phase));
            projection.push(parseFloat((val + mean).toFixed(4)));
        }
        data.push({ number: num, energy: Math.min(100, Math.round(maxPower * 320)), dominantPeriod: parseFloat(dominantP.toFixed(1)), waveform: signal.slice(0, 24), lastPeakDistance: signal.indexOf(1), isResonating: maxPower > 0.40, projection });
    }
    return data.sort((a, b) => b.energy - a.energy);
}

function calculateFractal(history: any[]) {
    const results = [];
    for (let num = 1; num <= 90; num++) {
        const signal = history.slice(0, 150).map(d => (d.gagnants.includes(num) ? 1 : 0));
        if (signal.length < 25) {
            results.push({ number: num, hurst: 0.5, regime: 'RANDOM', strength: 0 });
            continue;
        }
        const mean = signal.reduce((a, b) => a + b, 0) / signal.length;
        const deviations = signal.map(s => s - mean);
        const cumulative = [];
        let cur = 0;
        deviations.forEach(d => { cur += d; cumulative.push(cur); });
        const R = Math.max(...cumulative) - Math.min(...cumulative);
        const S = Math.sqrt(deviations.reduce((a, v) => a + v * v, 0) / deviations.length) || 1;
        const hurst = Math.log(R / S) / Math.log(signal.length);
        const h = isNaN(hurst) ? 0.5 : hurst;
        results.push({ number: num, hurst: parseFloat(h.toFixed(2)), regime: h > 0.65 ? 'PERSISTANT' : h < 0.40 ? 'ANTI-PERSISTANT' : 'RANDOM', strength: Math.abs(h - 0.5) * 220 });
    }
    return results;
}

function calculateSuccession(data: any[]) {
    const matrix: Record<number, Record<number, number>> = {};
    for (let i = data.length - 2; i >= 0; i--) {
        const prev = data[i+1].gagnants;
        const current = data[i].gagnants;
        prev.forEach((p: number) => {
            if (!matrix[p]) matrix[p] = {};
            current.forEach((c: number) => { matrix[p][c] = (matrix[p][c] || 0) + 1; });
        });
    }
    return matrix;
}
