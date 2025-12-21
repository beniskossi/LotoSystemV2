# SystemLoto Pro - Configuration Supabase

## Configuration Next.js

### Variables d'environnement

Ajoutez ces variables dans votre projet Vercel ou dans `.env.local` :

\`\`\`bash
NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=votre-cle-anon
\`\`\`

## Scripts SQL à exécuter

Les scripts SQL se trouvent dans le dossier `scripts/` :

1. **01_create_tables.sql** - Création des tables principales
2. **02_row_level_security.sql** - Configuration RLS pour la sécurité
3. **03_realtime_config.sql** - Activation du temps réel
4. **04_seed_data.sql** - Données de test (optionnel)

### Exécution depuis v0

Vous pouvez exécuter ces scripts directement depuis v0 en cliquant sur le bouton "Run" dans l'interface.

### Exécution depuis Supabase Dashboard

1. Allez dans votre projet Supabase
2. Cliquez sur "SQL Editor"
3. Copiez-collez chaque script dans l'ordre
4. Exécutez-les un par un

## API Routes Edge Functions

L'application utilise les Edge Functions Next.js pour communiquer avec Supabase :

### Endpoints disponibles

- **POST /api/sync** - Synchronisation manuelle des données
- **GET /api/sync** - Récupère les logs de synchronisation
- **GET /api/draws/[name]** - Récupère les résultats d'un tirage
- **POST /api/draws/[name]** - Ajoute un résultat de tirage
- **POST /api/predictions** - Sauvegarde une prédiction
- **GET /api/predictions** - Récupère les prédictions
- **GET /api/health** - Health check système

### Utilisation

\`\`\`typescript
// Exemple: Récupérer les résultats
const response = await fetch('/api/draws/Reveil?limit=100')
const { data } = await response.json()

// Exemple: Ajouter un résultat
await fetch('/api/draws/Reveil', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    date: '15/01/2024',
    gagnants: [12, 23, 45, 67, 89],
    machine: [5, 18, 32, 44, 71]
  })
})
\`\`\`

## Synchronisation automatique

Le `SyncManager` gère automatiquement :

- **Mise en file d'attente** si hors ligne
- **Tentatives automatiques** avec retry exponentiel
- **Synchronisation globale** lors de la reconnexion
- **Logs détaillés** de toutes les opérations

## Realtime

Les changements dans la base de données sont propagés en temps réel à tous les clients connectés via Supabase Realtime.

### Activation

Le realtime est automatiquement activé pour :
- `draw_results`
- `predictions`
- `sync_logs`

## Sécurité (RLS)

Row Level Security est activé sur toutes les tables avec les politiques suivantes :

- **Lecture publique** pour tous les résultats et prédictions
- **Écriture authentifiée** pour modifier les données
- **Service role** pour les opérations administratives

## Migration depuis Vite

Les anciens fichiers utilisant `VITE_PUBLIC_*` ont été mis à jour pour utiliser `NEXT_PUBLIC_*`.

Le client Supabase utilise maintenant le pattern singleton recommandé par Next.js avec `@supabase/ssr`.
