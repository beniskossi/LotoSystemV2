// TYPES GLOBAUX - SYSTEMLOTO v3.2.2
export interface Draw { day: string; time: string; name: string; }
export interface DrawResult { id: string; date: string; gagnants: number[]; machine?: number[]; version?: number; }
export interface HitMatch { date: string; numbers: number[]; drawName?: string; }
export interface NumberFrequency { number: number; count: number; }
export interface NumberGap { number: number; gap: number; }

export interface SyncLog {
    id: string;
    timestamp: number;
    action: string;
    // Fix: added 'info' to status type to allow informational logs
    status: 'success' | 'retry' | 'failed' | 'info';
    details: string;
}

export interface SystemHealth {
    database: 'online' | 'offline' | 'degraded';
    cacheSize: string;
    apiLatency: number;
    lastGlobalSync: number;
}

export interface NumberRegularity {
    number: number;
    avgGap: number;       
    stdDev: number;       
    lastGaps: number[];   
    currentGap: number;   
    nextExpectedIn: number; 
}

export interface ScoreBreakdown {
    frequency: number; markov: number; association: number; bayes: number; orchestration: number;
    transformer: number; spectral: number; spatial: number; temporal: number; equilibrium: number; 
    momentum: number; ai_intuition: number; digital_root: number; gap_velocity: number; poisson: number;
    leader_succession: number;
}

export interface Prediction {
  analysis: string;
  suggestedNumbers: number[];
  candidates?: number[]; 
  confidence: number;
  breakdown?: Record<number, ScoreBreakdown>; 
  brierScore?: number; 
  volatilityAdjustment?: string;
  reliabilityMetric?: number;
  spectralProjections?: Record<number, number[]>;
}

export interface AlgoWeights {
    frequency: number; markov: number; association: number; bayes: number; orchestration: number;
    transformer: number; spectral: number; spatial: number; temporal: number; equilibrium: number; 
    momentum: number; ai_intuition: number; digital_root: number; gap_velocity: number; poisson: number;
    leader_succession: number;
}

export interface AdaptiveRules {
    hotGapMin: number; hotGapMax: number; criticalZoneMin: number; criticalZoneMax: number;
    lambdaDecay?: number; machineBoost?: number; mirrorBoost?: number; lastUpdated?: number;
    echoDecay?: number;
}

export interface ForensicReport {
    drawName: string; date: string;
    predictionId?: string;
    matches: ForensicEvidence[]; 
    missedOpportunities: Array<{ number: number; reason: string }>; 
    scoreDivergence: Array<{ algo: string; impact: number }>; 
}

export interface ForensicEvidence {
    predicted: number;
    actual: number | null;
    errorType: 'Hit' | 'Voisin' | 'Miroir' | 'Shadow' | 'SuccessionFail' | 'None';
    delta: string;
}

export interface FractalMetric {
    number: number; hurst: number; regime: 'PERSISTANT' | 'ANTI-PERSISTANT' | 'RANDOM'; strength: number;
}

export interface NarrativeReport {
    summary: string; technicalVerdict: string; riskAssessment: string; confidence: number;
}

export interface TicketAnalysisResult {
    score: number; verdict: string;
    metrics: { sum: number; parityRatio: string; acValue: number; algoScore: number; };
    warnings: string[]; strengths: string[];
}

export interface BrierCalibration {
    overallScore: number; 
    reliability: number; 
    bias: 'OPTIMIST' | 'PESSIMIST' | 'NEUTRAL';
    sampleSize: number;
}

export interface PlatinumResult {
    kingNumbers: { number: number, count: number }[];
    targetSumRange: { min: number, max: number, reason: string };
    hotZonesSpectro: number[]; 
    combinations: PlatinumCombo[];
    confidence: number;
    analysis: string;
    drawName: string;
    acValueTarget?: { min: number, max: number };
    stickyPairs?: any[];
    timestamp?: number;
}

export interface PlatinumCombo {
    numbers: number[]; score: number; tags: string[]; 
}

export interface EntropyMetric {
    value: number; normalized: number; maxEntropy: number; interpretation: string;
}

export interface ChiSquareMetric {
    score: number; criticalValue: number; degreesOfFreedom: number; isBiased: boolean; pValue: number;
}

export interface DeviationMetric {
    number: number; deviation: number;
}

export interface LearningSession {
    timestamp: number;
    logs: any[];
    currentPerformance: number;
    accuracyGraph: Array<{ draw: string; actualHits: number; potentialHits: number }>;
    learnedRules?: AdaptiveRules;
}

export interface OrchestrationPattern {
    type: PatternType;
    count: number;
    lastDetected: string;
    weekNumber: number;
}

export type PatternType = 'Répétition' | 'Voisin' | 'Miroir' | 'Transfert Machine' | 'Auto-Transfert' | 'Shadow' | 'SuccessionFail' | 'Leurre Machine' | 'Suite' | 'Finale' | 'Dizaine';

export interface SpectralMetric {
    number: number; energy: number; dominantPeriod: number; waveform: number[]; lastPeakDistance: number; isResonating: boolean;
    projection?: number[]; 
}

export interface RunsTestMetrics {
    n1: number; n2: number; runs: number; expectedRuns: number; variance: number; zScore: number; pValue: number; isRandom: boolean; interpretation: string;
}

export interface ClusterPoint {
    number: number; x: number; y: number; cluster: ClusterType;
}

export type ClusterType = 'Sprinter' | 'Marathonien' | 'Dormeur' | 'Neutre';

export interface SpatialMetrics {
    gridDensity: number[]; detectedPatterns: SpatialPattern[]; barycenter: { x: number; y: number };
}

export interface ForestVote {
    candidate: number; score: number; votes: { temporal: number; spatial: number; structural: number };
    decisionPath: DecisionNode;
    features: Record<string, boolean>;
}

export interface ForestWeights {
    temporal: number; spatial: number; structural: number;
}

export interface GeminiReasoning {
    logicalAnalysis: string; patternType: string; nextSequence: string; anomalies: string[]; strategicAdvice: string; intuitionScore: number; suggestedFocus: number[];
}

export interface SmartInsight {
    id: string; type: 'opportunity' | 'risk' | 'info'; title: string; description: string; score: number; icon: string;
}

export interface ShadowNumbers {
    sumModulo: number; firstCompliment: number; lastCompliment: number; gapLink: number; goldenNumber: number;
}

export interface MathAnalysisReport {
    parity: { odd: number; even: number };
    lowHigh: { low: number; high: number };
    sumHistory: Array<{ date: string; sum: number; avg: number }>;
    finales: Array<{ digit: number; count: number }>;
    consecutiveStats: { count: number; percentage: number };
    runsTest: RunsTestMetrics;
}

export interface PredictionHistoryItem {
    id: string;
    timestamp: number;
    drawName: string;
    prediction: Prediction;
    feedback?: PredictionFeedback;
}

export interface TopFollowerAnalysis {
    leader: { number: number; count: number };
    followers: { number: number; count: number; efficiency: number }[];
}

export interface TriggerChain {
    triggerNumber: number;
    responses: { source: number; target: number; probability: number; lift: number; occurrences: number }[];
    totalImpact: number;
}

export interface AiModelAudit {
    missedCorrelations: string[];
    weightAdjustments: Partial<AlgoWeights>;
    justification: string;
}

export interface PredictionFeedback {
    keyLearning: string;
    actualHits?: number;
    userRating?: 'Visionnaire' | 'Standard' | 'Incohérente';
    userComment?: string;
}

export interface SpatialPattern {
    name: string;
    numbers: number[];
    score: number;
}

export interface DecisionNode {
    id: string;
    type: 'condition' | 'result';
    label: string;
    feature?: string;
    value?: number | boolean;
    gain?: number;
    samples?: number;
    children?: DecisionNode[];
}

export interface ConsensusLayer {
    name: string;
    weight: number;
    scores: Record<number, number>;
}

export interface DetectedPattern {
    type: PatternType;
    count: number;
    impact: number;
}

export interface OrchestrationMetrics {
    globalScore: number;
    activePatterns: DetectedPattern[];
    topCandidates: { number: number; score: number; reasons: string[] }[];
    backtestAccuracy: number;
    narrativeLesson: string;
}

export interface EvolutionTelemetry {
    gen: number;
    bestFitness: number;
    avgFitness: number;
    diversity: number;
    topGenome: AlgoWeights;
}

export interface FinancialMetrics {
    totalCost: number;
    totalEarnings: number;
    netProfit: number;
    roi: number;
    maxDrawdown: number;
    sharpeRatio: number;
    bankrollHistory: { date: string; balance: number }[];
}

export interface AutoTuningLog {
    date: string;
    action: string;
    reason: string;
    impact: number;
}

export interface MonthStats {
    monthIndex: number;
    topNumbers: { number: number; count: number }[];
}

export interface ClusterSummary {
    type: ClusterType;
    count: number;
    description: string;
    color: string;
    icon: string;
}

export interface AntColonyPath {
    numbers: number[];
    pheromoneDensity: number;
    confidence: number;
}
