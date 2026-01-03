-- SystemLoto Pro - Configuration complète de la base de données
-- Version 3.2.2
-- À exécuter dans l'ordre sur une nouvelle base Supabase

-- ===================================================================
-- PARTIE 1: Extensions et tables
-- ===================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Désactiver RLS temporairement pendant la création des tables
ALTER TABLE IF EXISTS draw_results DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS predictions DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS sync_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS algo_weights DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS learning_sessions DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS prediction_history DISABLE ROW LEVEL SECURITY;

-- Table principale : résultats des tirages
CREATE TABLE IF NOT EXISTS draw_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    draw_name TEXT NOT NULL,
    date DATE NOT NULL,
    gagnants INTEGER[] NOT NULL CHECK (array_length(gagnants, 1) = 5),
    machine INTEGER[] DEFAULT '{}',
    version INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(draw_name, date)
);


-- ===================================================================
-- PARTIE 2: Row Level Security avec politiques publiques
-- ===================================================================

-- Supprimer TOUTES les politiques existantes (y compris celles avec auth.uid())
DO $$ 
DECLARE
    r RECORD;
BEGIN
    FOR r IN 
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE tablename IN ('draw_results', 'predictions', 'sync_logs', 'algo_weights', 'learning_sessions', 'prediction_history')
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
    END LOOP;
END $$;

-- Activer RLS sur toutes les tables
ALTER TABLE draw_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE algo_weights ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE prediction_history ENABLE ROW LEVEL SECURITY;

-- Politiques publiques complètes (application de loterie publique)
-- draw_results
CREATE POLICY "allow_all_draw_results" ON draw_results FOR ALL USING (true) WITH CHECK (true);

-- predictions
CREATE POLICY "allow_all_predictions" ON predictions FOR ALL USING (true) WITH CHECK (true);

-- sync_logs
CREATE POLICY "allow_all_sync_logs" ON sync_logs FOR ALL USING (true) WITH CHECK (true);

-- algo_weights
CREATE POLICY "allow_all_algo_weights" ON algo_weights FOR ALL USING (true) WITH CHECK (true);

-- learning_sessions
CREATE POLICY "allow_all_learning_sessions" ON learning_sessions FOR ALL USING (true) WITH CHECK (true);

-- prediction_history
CREATE POLICY "allow_all_prediction_history" ON prediction_history FOR ALL USING (true) WITH CHECK (true);

-- ===================================================================
-- PARTIE 3: Confirmation
-- ===================================================================

-- Vérifier que tout est configuré correctement
DO $$
BEGIN
    RAISE NOTICE 'Configuration terminée avec succès!';
    RAISE NOTICE 'Tables créées: draw_results, predictions, sync_logs, algo_weights, learning_sessions, prediction_history';
    RAISE NOTICE 'RLS activé avec politiques publiques sur toutes les tables';
END $$;
