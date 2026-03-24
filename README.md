# 🎯 LotoPro System V6.2

[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=for-the-badge&logo=vercel)](https://vercel.com/beniskossis-projects/v0-systemlotopro)
[![Built with v0](https://img.shields.io/badge/Built%20with-v0.app-black?style=for-the-badge)](https://v0.app/chat/P51Su9p5G4U)

**Système d'analyse avancée pour loteries avec IA et synchronisation temps réel**

## 🚀 Fonctionnalités

### ✨ Core Features
- 🎲 **28 Tirages Quotidiens** - Analyse complète de tous les tirages Côte d'Ivoire
- 📊 **Statistiques Avancées** - Fréquences, écarts, régularité et patterns
- 🧮 **Algorithmes Mathématiques** - Runs Test, Spectral Analysis, Markov Chains
- 🧬 **Optimisation Génétique** - IA pour prédictions optimales
- ☁️ **Synchronisation Cloud** - Supabase avec Realtime subscriptions
- 📱 **PWA** - Installation sur mobile et mode hors ligne
- 🌓 **Dark Mode** - Thème clair/sombre avec détection automatique
- 🔄 **Auto-Sync** - Récupération automatique depuis lotobonheur.ci

### 🛠️ Technologies
- **Framework**: Next.js 16 (App Router)
- **Styling**: Tailwind CSS v4 + tw-animate-css
- **Database**: Supabase (PostgreSQL + Realtime)
- **State**: React Hooks + SWR
- **Workers**: Web Workers pour calculs intensifs
- **TypeScript**: Mode strict

## 📦 Installation

### Prérequis
\`\`\`bash
Node.js 18+ 
pnpm (recommandé) ou npm
\`\`\`

### Configuration
\`\`\`bash
# Cloner le repo
git clone https://github.com/beniskossi/LotoSystemV2.git
cd LotoSystemV2

# Installer les dépendances
pnpm install

# Configurer les variables d'environnement
cp .env.example .env.local
\`\`\`

### Variables d'Environnement
\`\`\`env
# Supabase (REQUIS)
NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=votre-cle-anonyme

# Développement (OPTIONNEL)
NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL=http://localhost:3000
\`\`\`

### Lancer en Local
\`\`\`bash
# Mode développement
pnpm dev

# Build production
pnpm build

# Démarrer en production
pnpm start
\`\`\`

## 🗄️ Configuration Base de Données

### 1. Créer un Projet Supabase
1. Aller sur [supabase.com](https://supabase.com)
2. Créer un nouveau projet
3. Copier l'URL et la clé anonyme

### 2. Exécuter les Scripts SQL (dans l'ordre)
\`\`\`sql
-- 1. Créer les tables
scripts/01_create_tables.sql

-- 2. Configurer RLS (accès public)
scripts/02_row_level_security.sql

-- 3. Activer Realtime
scripts/03_realtime_config.sql

-- 4. Données de test (optionnel)
scripts/04_seed_data.sql
\`\`\`

### 3. Vérification
\`\`\`sql
-- Vérifier les tables
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public';

-- Vérifier les politiques RLS
SELECT tablename, policyname FROM pg_policies 
WHERE schemaname = 'public';
\`\`\`

## 🎨 Structure du Projet

\`\`\`
LotoSystemV2/
├── app/                      # Next.js App Router
│   ├── page.tsx             # Page principale
│   ├── layout.tsx           # Layout global
│   ├── globals.css          # Styles Tailwind v4
│   └── api/                 # API Routes
│       ├── draws/           # Gestion des tirages
│       ├── predictions/     # Prédictions
│       ├── analytics/       # Analyses avancées
│       └── lottery/         # Récupération externe
├── components/              # Composants React
│   ├── admin/              # Interface admin
│   ├── tabs/               # Onglets d'analyse
│   └── ui/                 # Composants UI réutilisables
├── services/               # Services métier
│   ├── lotteryService.ts   # Logique principale
│   ├── syncManager.ts      # Synchronisation
│   ├── mathService.ts      # Calculs mathématiques
│   └── workers/            # Web Workers
├── scripts/                # Scripts SQL et Python
├── lib/                    # Utilitaires
└── types.ts                # Types TypeScript
\`\`\`

## 📱 Fonctionnalités Détaillées

### 🎯 Dashboard Principal
- Sélection de tirages par jour
- Historique complet avec pagination
- Visualisation des boules gagnantes
- Statistiques en temps réel

### 📊 Analyse de Données
- **Fréquences**: Numéros les plus/moins sortis
- **Écarts**: Retard de chaque numéro
- **Régularité**: Patterns de sortie
- **Math Report**: Analyses statistiques avancées

### 🔮 Prédictions
- Algorithmes multiples (Frequency, Hot/Cold, Markov)
- Optimisation génétique
- Historique des prédictions
- Taux de réussite

### 🧪 Laboratoire Quantique
- Tests de patterns avancés
- Corrélation entre numéros
- Analyse spectrale
- Chaînes de Markov

### ⚙️ Administration
- Ajout/modification manuelle
- Import CSV/JSON
- Synchronisation externe
- Monitoring d'intégrité

## 🔧 API Endpoints

### Tirages
\`\`\`typescript
GET  /api/draws/[name]          # Récupérer les tirages
POST /api/draws/[name]          # Ajouter un tirage
DELETE /api/draws/[name]        # Supprimer un tirage

POST /api/draws/fetch-external  # Sync API externe
POST /api/draws/bulk-import     # Import massif
\`\`\`

### Prédictions
\`\`\`typescript
GET  /api/predictions           # Lister les prédictions
POST /api/predictions           # Créer une prédiction
\`\`\`

### Analytics
\`\`\`typescript
POST /api/analytics/advanced    # Analyses Python
GET  /api/health               # Health check
\`\`\`

### Externe
\`\`\`typescript
GET /api/lottery/fetch-all      # Tous les résultats
GET /api/lottery/fetch-results  # Par mois
\`\`\`

## 🎨 Personnalisation

### Thèmes
Modifiez `app/globals.css` pour personnaliser les couleurs:
\`\`\`css
:root {
  --background: oklch(1 0 0);
  --foreground: oklch(0.15 0 0);
  --primary: oklch(0.5 0.25 250);
}

.dark {
  --background: oklch(0.15 0 0);
  --foreground: oklch(0.95 0 0);
}
\`\`\`

### Couleurs de Boules
\`\`\`css
@theme {
  --color-num-white: oklch(1 0 0);
  --color-num-blue: oklch(0.55 0.2 250);
  --color-num-red: oklch(0.6 0.25 25);
  --color-num-green: oklch(0.65 0.2 140);
  --color-num-yellow: oklch(0.8 0.2 90);
}
\`\`\`

## 🐛 Debugging

### Logs Console
L'application utilise `console.log("[v0] ...")` pour tracer:
- Récupération des résultats
- Synchronisation Supabase
- Calculs des Workers
- État de la connexion

### Mode Debug
\`\`\`typescript
// Dans les composants
console.log("[v0] Component mounted:", componentName)
console.log("[v0] State updated:", newState)
\`\`\`

## 🚀 Déploiement

### Vercel (Recommandé)
1. Connecter le repo GitHub
2. Configurer les variables d'environnement
3. Déployer automatiquement

### Configuration Build
\`\`\`json
{
  "buildCommand": "pnpm run build",
  "outputDirectory": ".next",
  "installCommand": "pnpm install"
}
\`\`\`

## 📚 Documentation Complète

- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) - Guide de déploiement
- [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) - Configuration Supabase
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) - Documentation API
- [PYTHON_ANALYTICS.md](./PYTHON_ANALYTICS.md) - Analyses Python

## 🤝 Contribution

Les contributions sont les bienvenues ! Pour contribuer:
1. Fork le projet
2. Créer une branche (`git checkout -b feature/AmazingFeature`)
3. Commit vos changements (`git commit -m 'Add AmazingFeature'`)
4. Push vers la branche (`git push origin feature/AmazingFeature`)
5. Ouvrir une Pull Request

## 📄 Licence

Ce projet est sous licence MIT.

## 🔗 Liens

- **Déploiement**: [vercel.com/beniskossis-projects/v0-systemlotopro](https://vercel.com/beniskossis-projects/v0-systemlotopro)
- **v0 Chat**: [v0.app/chat/P51Su9p5G4U](https://v0.app/chat/P51Su9p5G4U)
- **Supabase**: [supabase.com](https://supabase.com)
- **API Externe**: [lotobonheur.ci](https://lotobonheur.ci)

## 👨‍💻 Auteur

**LotoPro Engineering Team**

---

**Version**: 6.2.0  
**Date**: Janvier 2025  
**Status**: ✅ Production Ready
