# Supabase Edge Functions

Les Edge Functions Supabase ont été supprimées du projet Next.js pour éviter les conflits de build.

## Pourquoi ?

Les Edge Functions Supabase utilisent Deno et des imports HTTP (esm.sh, deno.land) qui ne sont pas compatibles avec le build TypeScript de Next.js/Vercel.

## Alternative

Toutes les fonctionnalités sont maintenant implémentées via les API Routes Next.js :

- `/api/lottery/fetch-results` - Récupération des résultats depuis lotobonheur.ci
- `/api/draws/[name]` - Gestion CRUD des tirages
- `/api/sync` - Synchronisation des données
- `/api/predictions` - Gestion des prédictions
- `/api/analytics/advanced` - Analyses avancées avec Python

## Si vous avez besoin de déployer des Edge Functions Supabase

1. Créez un projet Supabase séparé
2. Utilisez le CLI Supabase : `supabase functions deploy <function-name>`
3. Les Edge Functions doivent utiliser la syntaxe Deno avec imports HTTP

## Exemple de structure

```typescript
// supabase/functions/mon-fonction/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

serve(async (req) => {
  // Votre logique ici
  return new Response(JSON.stringify({ success: true }), {
    headers: { "Content-Type": "application/json" }
  })
})
```

Pour plus d'informations, consultez : https://supabase.com/docs/guides/functions
