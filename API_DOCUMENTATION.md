# API Documentation - Système Loto Pro

## Récupération des Résultats Officiels

### 1. Via Proxy Supabase Edge Function

**Endpoint**: Edge Function Supabase `proxy-results`

**Utilisation côté client**:
\`\`\`typescript
import { supabase } from '@/lib/supabase';

const { data, error } = await supabase.functions.invoke('proxy-results', {
  body: { month: 'Janvier 2025' }
});
\`\`\`

**Paramètres**:
- `month` (optionnel): Format "Janvier 2025" - Si non fourni, utilise le mois courant

**Réponse**:
\`\`\`json
{
  "success": true,
  "drawsResultsWeekly": [
    {
      "startDate": "06/01/2025",
      "endDate": "12/01/2025",
      "drawResultsDaily": [...]
    }
  ]
}
\`\`\`

### 2. Via API Route Next.js

**Endpoint**: `GET /api/lottery/fetch-all`

**Paramètres URL**:
- `month` (optionnel): Format "Janvier 2025"

**Exemple**:
\`\`\`bash
curl "http://localhost:3000/api/lottery/fetch-all?month=Janvier%202025"
\`\`\`

**Réponse**:
\`\`\`json
{
  "success": true,
  "data": [...],
  "month": "Janvier 2025"
}
\`\`\`

### 3. Service TypeScript

**Utilisation**:
\`\`\`typescript
import { ExternalProviderService } from '@/services/lotobonheurService';

// Récupérer tous les résultats du mois
const results = await ExternalProviderService.fetchResultsByMonth('Janvier 2025');

// Récupérer les résultats pour un tirage spécifique
const revelResults = await ExternalProviderService.fetchLatestResults('Reveil');
\`\`\`

## Calendrier des Tirages

Tous les tirages sont définis dans `DRAW_SCHEDULE`:

| Jour | 10:00 | 13:00 | 16:00 | 18:15 |
|------|-------|-------|-------|-------|
| Lundi | Reveil | Etoile | Akwaba | Monday Special |
| Mardi | La Matinale | Emergence | Sika | Lucky Tuesday |
| Mercredi | Premiere Heure | Fortune | Baraka | Midweek |
| Jeudi | Kado | Privilege | Monni | Fortune Thursday |
| Vendredi | Cash | Solution | Wari | Friday Bonanza |
| Samedi | Soutra | Diamant | Moaye | National |
| Dimanche | Benediction | Prestige | Awale | Espoir |

## Formats de Données

### DrawResult
\`\`\`typescript
{
  id?: number,           // ID Supabase (auto-généré)
  date: string,          // Format: "DD/MM/YYYY"
  gagnants: number[],    // 5 numéros gagnants
  machine?: number[],    // 5 numéros machine (optionnel)
  version: number        // Version du tirage
}
\`\`\`

## Debugging

L'application utilise des logs préfixés `[v0]` pour le debugging:
- Console du navigateur pour les opérations client
- Logs serveur pour les API routes et Edge Functions

Activez les logs dans les DevTools pour suivre le flux de données.
