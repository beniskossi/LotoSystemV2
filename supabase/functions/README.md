# Supabase Edge Functions - LotoPro

Ce dossier contient les Edge Functions Supabase pour les calculs intensifs et tâches automatisées.

## Fonctions disponibles

### 1. `sync-results` (Cron Job)
Synchronise automatiquement les résultats de loterie depuis l'API externe.
- **Trigger**: Cron (après chaque tirage: 10:30, 13:30, 16:30, 18:45)
- **Endpoint**: `POST /functions/v1/sync-results`

### 2. `proxy-results`
Proxy pour contourner les restrictions CORS lors de la récupération des résultats.
- **Endpoint**: `POST /functions/v1/proxy-results`
- **Body**: `{ "month": "janvier 2026" }` (optionnel)

### 3. `ask-oracle`
Analyse IA des patterns de loterie avec Gemini.
- **Endpoint**: `POST /functions/v1/ask-oracle`
- **Body**: 
\`\`\`json
{
  "task": "narrative" | "analyze",
  "drawName": "Reveil",
  "history": [...],
  "metrics": { "entropy": 0.85, "chiSquare": 12.5, "hurst": 0.52 }
}
\`\`\`

### 4. `genetic-optimizer`
Optimisation génétique des poids algorithmiques.
- **Endpoint**: `POST /functions/v1/genetic-optimizer`
- **Body**:
\`\`\`json
{
  "history": [...],
  "baseWeights": { "frequency": 0.2, "markov": 0.3, "equilibrium": 0.5 },
  "config": { "generations": 25, "populationSize": 20 }
}
\`\`\`

### 5. `heavy-math`
Calculs mathématiques intensifs (entropie, complexité AC, features).
- **Endpoint**: `POST /functions/v1/heavy-math`
- **Body**:
\`\`\`json
{
  "task": "platinum_heuristic" | "full_audit",
  "data": [1, 15, 27, 45, 89],
  "history": [...]
}
\`\`\`

### 6. `analyze-prediction`
Analyse post-tirage de la précision des prédictions.
- **Endpoint**: `POST /functions/v1/analyze-prediction`
- **Body**: `{ "predictionId": "uuid" }` ou `{ "drawName": "Reveil", "date": "2026-01-19" }`

## Déploiement

### Prérequis
1. [Supabase CLI](https://supabase.com/docs/guides/cli)
2. Projet Supabase configuré

### Commandes

\`\`\`bash
# Connexion au projet
supabase login
supabase link --project-ref <your-project-ref>

# Déployer toutes les fonctions
supabase functions deploy

# Déployer une fonction spécifique
supabase functions deploy sync-results
supabase functions deploy proxy-results
supabase functions deploy ask-oracle
supabase functions deploy genetic-optimizer
supabase functions deploy heavy-math
supabase functions deploy analyze-prediction

# Configurer les secrets (pour ask-oracle)
supabase secrets set API_KEY=your-gemini-api-key
\`\`\`

## Configuration Cron

Les cron jobs sont configurés dans `supabase/cron.json`. Pour les activer:

1. Allez dans le Dashboard Supabase > Database > Extensions
2. Activez l'extension `pg_cron`
3. Exécutez le script SQL suivant:

\`\`\`sql
-- Activer pg_cron
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Sync après tirages du matin (10:30)
SELECT cron.schedule(
  'sync-morning',
  '30 10 * * *',
  $$SELECT net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/sync-results',
    headers := '{"Authorization": "Bearer <service-role-key>"}'::jsonb
  )$$
);

-- Sync après tirages de 13h (13:30)
SELECT cron.schedule(
  'sync-afternoon',
  '30 13 * * *',
  $$SELECT net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/sync-results',
    headers := '{"Authorization": "Bearer <service-role-key>"}'::jsonb
  )$$
);

-- Sync après tirages de 16h (16:30)
SELECT cron.schedule(
  'sync-evening-1',
  '30 16 * * *',
  $$SELECT net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/sync-results',
    headers := '{"Authorization": "Bearer <service-role-key>"}'::jsonb
  )$$
);

-- Sync après tirages de 18h15 (18:45)
SELECT cron.schedule(
  'sync-evening-2',
  '45 18 * * *',
  $$SELECT net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/sync-results',
    headers := '{"Authorization": "Bearer <service-role-key>"}'::jsonb
  )$$
);

-- Analyse des prédictions quotidienne (19:00)
SELECT cron.schedule(
  'analyze-predictions',
  '0 19 * * *',
  $$SELECT net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/analyze-prediction',
    headers := '{"Authorization": "Bearer <service-role-key>"}'::jsonb,
    body := '{"analyzeAll": true}'::jsonb
  )$$
);
\`\`\`

## Variables d'environnement requises

- `SUPABASE_URL` - URL du projet Supabase (automatique)
- `SUPABASE_SERVICE_ROLE_KEY` - Clé service role (automatique)
- `API_KEY` - Clé API Gemini (pour ask-oracle uniquement)

## Notes importantes

- Les Edge Functions sont déployées séparément de l'application Next.js
- Elles n'affectent pas le build Vercel
- Utilisez `supabase functions serve` pour le développement local
