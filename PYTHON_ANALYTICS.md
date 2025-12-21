# Analyse Python Avancée - SystemLoto Pro

## Vue d'ensemble

Le système d'analyse avancée utilise Python avec pandas, numpy et scipy pour effectuer des analyses statistiques sophistiquées sur les résultats de loterie.

## Scripts Python

### `scripts/loto_analyzer.py`

Moteur d'analyse stochastique qui combine plusieurs approches :

- **Analyse de fréquence** : Compte les apparitions de chaque numéro
- **Probabilités de Poisson** : Calcule la probabilité de sortie au prochain tirage
- **Détection de cycles FFT** : Utilise la transformée de Fourier pour détecter les cycles cachés
- **Analyse Hot/Cold** : Identifie les numéros chauds et froids
- **Analyse des écarts** : Calcule les intervalles moyens entre apparitions

#### Installation des dépendances

\`\`\`bash
pip install pandas numpy scipy
\`\`\`

#### Utilisation en ligne de commande

\`\`\`bash
python3 scripts/loto_analyzer.py '[{"date":"01/01/2024","gagnants":[12,45,67,89,2]}]'
\`\`\`

#### Format de sortie JSON

\`\`\`json
{
  "total_draws": 100,
  "frequency_report": {"12": 15, "45": 14, ...},
  "poisson_probabilities": {"12": 8.5, "45": 7.2, ...},
  "elite_prediction": [
    {
      "number": 12,
      "score": 12.75,
      "poisson_prob": 8.5,
      "detected_period": 5.4
    }
  ],
  "hot_cold": {
    "hot": {"12": 8, "45": 7},
    "cold": {"90": 1, "89": 1}
  },
  "gap_analysis": {
    "12": {"avg_gap": 5.2, "last_seen": 3}
  }
}
\`\`\`

## API Routes

### POST `/api/analytics/advanced`

Exécute l'analyse Python avancée sur les données d'un tirage.

**Body :**
\`\`\`json
{
  "drawName": "Loto National",
  "limit": 100
}
\`\`\`

**Réponse :**
\`\`\`json
{
  "success": true,
  "drawName": "Loto National",
  "analyzedDraws": 100,
  "analytics": {
    "total_draws": 100,
    "frequency_report": {...},
    "poisson_probabilities": {...},
    "elite_prediction": [...],
    "hot_cold": {...},
    "gap_analysis": {...}
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
\`\`\`

### GET `/api/analytics/advanced?drawName=Loto%20National&limit=100`

Alternative GET avec paramètres d'URL.

## Intégration dans l'application

\`\`\`typescript
// Exemple d'utilisation dans un composant
const fetchAdvancedAnalytics = async (drawName: string) => {
  const response = await fetch('/api/analytics/advanced', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ drawName, limit: 100 })
  })
  
  const data = await response.json()
  return data.analytics
}
\`\`\`

## Méthodes d'analyse

### 1. Loi de Poisson
Calcule la probabilité qu'un numéro sorte au prochain tirage basé sur sa fréquence historique.

### 2. Transformée de Fourier (FFT)
Détecte les cycles périodiques dans l'apparition des numéros.

### 3. Analyse Hot/Cold
Identifie les numéros en tendance (chauds) et les numéros en retard (froids).

### 4. Analyse des écarts
Calcule l'intervalle moyen entre deux apparitions d'un numéro et le temps écoulé depuis sa dernière sortie.

## Performance

- Analyse de 100 tirages : ~1-2 secondes
- Analyse de 500 tirages : ~3-5 secondes
- Analyse de 1000 tirages : ~5-10 secondes

## Limitations

- Nécessite Python 3.8+ avec scipy installé
- L'exécution est synchrone (bloque le thread Node.js)
- Pour de meilleures performances en production, considérez l'utilisation de workers ou de queues

## Prochaines étapes

- Implémenter un système de cache pour les analyses fréquentes
- Ajouter des analyses de corrélation entre numéros
- Implémenter le Machine Learning pour les prédictions
