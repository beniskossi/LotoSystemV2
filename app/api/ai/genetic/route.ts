import { type NextRequest, NextResponse } from "next/server"

export const runtime = "edge"

interface Individual {
  weights: Record<string, number>
  fitness: number
}

interface GeneticResult {
  bestWeights: Record<string, number>
  bestFitness: number
  generations: number
  convergenceHistory: number[]
  populationDiversity: number
}

/**
 * API Route: Optimisation Génétique des Poids d'Algorithmes
 * POST /api/ai/genetic - Optimise les poids via algorithme génétique
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      history,
      currentWeights,
      generations = 50,
      populationSize = 30,
      mutationRate = 0.15,
      crossoverRate = 0.7,
    } = body

    if (!history || history.length < 30) {
      return NextResponse.json(
        { error: "Historique insuffisant (min 30 tirages)" },
        { status: 400 },
      )
    }

    const result = runGeneticOptimization(
      history,
      currentWeights,
      generations,
      populationSize,
      mutationRate,
      crossoverRate,
    )

    return NextResponse.json({
      success: true,
      result,
      metadata: {
        historySize: history.length,
        generations,
        populationSize,
        timestamp: new Date().toISOString(),
      },
    })
  } catch (error: any) {
    console.error("[Genetic API] Error:", error)
    return NextResponse.json({ error: "Erreur d'optimisation génétique" }, { status: 500 })
  }
}

/**
 * Exécute l'algorithme génétique pour optimiser les poids
 */
function runGeneticOptimization(
  history: Array<{ gagnants: number[]; machine?: number[] }>,
  initialWeights: Record<string, number>,
  generations: number,
  populationSize: number,
  mutationRate: number,
  crossoverRate: number,
): GeneticResult {
  const weightKeys = Object.keys(initialWeights)
  const testData = history.slice(0, 30) // Données de test
  const trainingData = history.slice(30) // Données d'entraînement

  // Initialiser la population
  let population: Individual[] = []
  for (let i = 0; i < populationSize; i++) {
    const weights = i === 0 ? { ...initialWeights } : generateRandomWeights(weightKeys)
    population.push({ weights, fitness: 0 })
  }

  const convergenceHistory: number[] = []
  let bestEver: Individual = { weights: { ...initialWeights }, fitness: 0 }

  // Évolution sur plusieurs générations
  for (let gen = 0; gen < generations; gen++) {
    // Évaluer la fitness de chaque individu
    population.forEach((ind) => {
      ind.fitness = evaluateFitness(ind.weights, testData, trainingData)
    })

    // Trier par fitness décroissante
    population.sort((a, b) => b.fitness - a.fitness)

    // Mettre à jour le meilleur
    if (population[0].fitness > bestEver.fitness) {
      bestEver = { weights: { ...population[0].weights }, fitness: population[0].fitness }
    }

    convergenceHistory.push(population[0].fitness)

    // Sélection et reproduction
    const newPopulation: Individual[] = []

    // Élitisme : garder les 2 meilleurs
    newPopulation.push({ weights: { ...population[0].weights }, fitness: population[0].fitness })
    newPopulation.push({ weights: { ...population[1].weights }, fitness: population[1].fitness })

    // Reproduction
    while (newPopulation.length < populationSize) {
      const parent1 = tournamentSelect(population)
      const parent2 = tournamentSelect(population)

      let childWeights: Record<string, number>

      if (Math.random() < crossoverRate) {
        childWeights = crossover(parent1.weights, parent2.weights, weightKeys)
      } else {
        childWeights = { ...(Math.random() < 0.5 ? parent1.weights : parent2.weights) }
      }

      // Mutation
      if (Math.random() < mutationRate) {
        mutate(childWeights, weightKeys)
      }

      // Normaliser les poids
      normalizeWeights(childWeights)

      newPopulation.push({ weights: childWeights, fitness: 0 })
    }

    population = newPopulation
  }

  // Calculer la diversité finale
  const diversity = calculateDiversity(population, weightKeys)

  return {
    bestWeights: bestEver.weights,
    bestFitness: Math.round(bestEver.fitness * 100) / 100,
    generations,
    convergenceHistory,
    populationDiversity: Math.round(diversity * 100) / 100,
  }
}

function generateRandomWeights(keys: string[]): Record<string, number> {
  const weights: Record<string, number> = {}
  keys.forEach((key) => {
    weights[key] = Math.random() * 0.3 + 0.02 // Entre 0.02 et 0.32
  })
  normalizeWeights(weights)
  return weights
}

function normalizeWeights(weights: Record<string, number>): void {
  const total = Object.values(weights).reduce((a, b) => a + b, 0)
  if (total > 0) {
    Object.keys(weights).forEach((key) => {
      weights[key] = weights[key] / total
    })
  }
}

function evaluateFitness(
  weights: Record<string, number>,
  testData: Array<{ gagnants: number[] }>,
  trainingData: Array<{ gagnants: number[] }>,
): number {
  let totalHits = 0

  for (let i = 0; i < Math.min(testData.length, 20); i++) {
    const target = testData[i]
    const training = trainingData.slice(i, i + 50)

    if (training.length < 20) continue

    const predicted = predictWithWeights(weights, training)
    const hits = predicted.filter((n) => target.gagnants.includes(n)).length
    totalHits += hits
  }

  return totalHits
}

function predictWithWeights(weights: Record<string, number>, data: Array<{ gagnants: number[] }>): number[] {
  const scores: Record<number, number> = {}

  for (let i = 1; i <= 90; i++) {
    scores[i] = 0
  }

  // Fréquence pondérée
  const freqWeight = weights.frequency || 0.2
  data.slice(0, 50).forEach((d, idx) => {
    const recency = 1 - idx * 0.02
    d.gagnants.forEach((n) => {
      scores[n] += freqWeight * 10 * recency
    })
  })

  // Momentum
  const momWeight = weights.momentum || 0.15
  data.slice(0, 10).forEach((d, idx) => {
    const weight = (10 - idx) * momWeight
    d.gagnants.forEach((n) => {
      scores[n] += weight
    })
  })

  // Gap velocity
  const gapWeight = weights.gap_velocity || 0.15
  for (let i = 1; i <= 90; i++) {
    let gap = 0
    for (const d of data) {
      if (d.gagnants.includes(i)) break
      gap++
    }
    if (gap >= 10 && gap <= 20) {
      scores[i] += gapWeight * gap * 0.5
    }
  }

  // Sélectionner les 5 meilleurs
  return Object.entries(scores)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([n]) => Number(n))
    .sort((a, b) => a - b)
}

function tournamentSelect(population: Individual[]): Individual {
  const tournamentSize = 3
  let best: Individual = population[Math.floor(Math.random() * population.length)]

  for (let i = 1; i < tournamentSize; i++) {
    const candidate = population[Math.floor(Math.random() * population.length)]
    if (candidate.fitness > best.fitness) {
      best = candidate
    }
  }

  return best
}

function crossover(
  parent1: Record<string, number>,
  parent2: Record<string, number>,
  keys: string[],
): Record<string, number> {
  const child: Record<string, number> = {}
  const crossPoint = Math.floor(Math.random() * keys.length)

  keys.forEach((key, idx) => {
    if (idx < crossPoint) {
      child[key] = parent1[key]
    } else {
      child[key] = parent2[key]
    }
  })

  return child
}

function mutate(weights: Record<string, number>, keys: string[]): void {
  const key = keys[Math.floor(Math.random() * keys.length)]
  const mutation = (Math.random() - 0.5) * 0.1 // ±5%
  weights[key] = Math.max(0.01, Math.min(0.5, weights[key] + mutation))
}

function calculateDiversity(population: Individual[], keys: string[]): number {
  const variances: number[] = []

  keys.forEach((key) => {
    const values = population.map((ind) => ind.weights[key])
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
    variances.push(variance)
  })

  const avgVariance = variances.reduce((a, b) => a + b, 0) / variances.length
  return avgVariance * 100 // Normaliser
}
