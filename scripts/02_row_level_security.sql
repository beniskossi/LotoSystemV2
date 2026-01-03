-- SystemLoto Pro - Row Level Security (RLS)
-- Sécurité des données avec politiques d'accès

-- Activer RLS sur toutes les tables
ALTER TABLE draw_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE algo_weights ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE prediction_history ENABLE ROW LEVEL SECURITY;

-- NOTE: Il est recommandé d'utiliser scripts/00_setup_complete.sql
-- Ce fichier est conservé pour la compatibilité mais peut causer des erreurs si des politiques existent déjà

-- Supprimer TOUTES les politiques existantes de manière sécurisée
DO $$ 
DECLARE
    r RECORD;
BEGIN
    -- Supprimer toutes les politiques existantes sur nos tables
    FOR r IN 
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE tablename IN ('draw_results', 'predictions', 'sync_logs', 'algo_weights', 'learning_sessions', 'prediction_history')
          AND schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
        RAISE NOTICE 'Supprimé: % sur %.%', r.policyname, r.schemaname, r.tablename;
    END LOOP;
END $$;

-- Politiques publiques pour draw_results (application publique de loterie)
CREATE POLICY "Public read access on draw_results"
    ON draw_results
    FOR SELECT
    USING (true);

CREATE POLICY "Public insert on draw_results"
    ON draw_results
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Public update on draw_results"
    ON draw_results
    FOR UPDATE
    USING (true);

CREATE POLICY "Public delete on draw_results"
    ON draw_results
    FOR DELETE
    USING (true);

-- Politiques publiques pour predictions
CREATE POLICY "Public read access on predictions"
    ON predictions
    FOR SELECT
    USING (true);

CREATE POLICY "Public insert on predictions"
    ON predictions
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Public update on predictions"
    ON predictions
    FOR UPDATE
    USING (true);

-- Politiques publiques pour sync_logs
CREATE POLICY "Public read access on sync_logs"
    ON sync_logs
    FOR SELECT
    USING (true);

CREATE POLICY "Public insert on sync_logs"
    ON sync_logs
    FOR INSERT
    WITH CHECK (true);

-- Politiques publiques pour algo_weights
CREATE POLICY "Public read access on algo_weights"
    ON algo_weights
    FOR SELECT
    USING (true);

CREATE POLICY "Public upsert on algo_weights"
    ON algo_weights
    FOR ALL
    USING (true);

-- Politiques publiques pour learning_sessions
CREATE POLICY "Public read access on learning_sessions"
    ON learning_sessions
    FOR SELECT
    USING (true);

CREATE POLICY "Public insert on learning_sessions"
    ON learning_sessions
    FOR INSERT
    WITH CHECK (true);

-- Politiques publiques pour prediction_history
CREATE POLICY "Public read access on prediction_history"
    ON prediction_history
    FOR SELECT
    USING (true);

CREATE POLICY "Public insert on prediction_history"
    ON prediction_history
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Public update on prediction_history"
    ON prediction_history
    FOR UPDATE
    USING (true);
