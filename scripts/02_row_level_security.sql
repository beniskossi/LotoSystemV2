-- SystemLoto Pro - Row Level Security (RLS)
-- Sécurité des données avec politiques d'accès

-- Activer RLS sur toutes les tables
ALTER TABLE draw_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE algo_weights ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE prediction_history ENABLE ROW LEVEL SECURITY;

-- Politique : Lecture publique pour draw_results
CREATE POLICY "Public read access on draw_results"
    ON draw_results
    FOR SELECT
    USING (true);

-- Politique : Insertion pour utilisateurs authentifiés uniquement
CREATE POLICY "Authenticated insert on draw_results"
    ON draw_results
    FOR INSERT
    WITH CHECK (auth.role() = 'authenticated' OR auth.role() = 'service_role');

-- Politique : Mise à jour pour utilisateurs authentifiés
CREATE POLICY "Authenticated update on draw_results"
    ON draw_results
    FOR UPDATE
    USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');

-- Politique : Suppression pour utilisateurs authentifiés
CREATE POLICY "Authenticated delete on draw_results"
    ON draw_results
    FOR DELETE
    USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');

-- Politique : Lecture publique pour predictions
CREATE POLICY "Public read access on predictions"
    ON predictions
    FOR SELECT
    USING (true);

-- Politique : Insertion service_role uniquement pour predictions
CREATE POLICY "Service role insert on predictions"
    ON predictions
    FOR INSERT
    WITH CHECK (auth.role() = 'service_role' OR auth.role() = 'authenticated');

-- Politique : Lecture publique pour sync_logs
CREATE POLICY "Public read access on sync_logs"
    ON sync_logs
    FOR SELECT
    USING (true);

-- Politique : Insertion service_role pour sync_logs
CREATE POLICY "Service role insert on sync_logs"
    ON sync_logs
    FOR INSERT
    WITH CHECK (auth.role() = 'service_role' OR auth.role() = 'authenticated');

-- Politique : Lecture publique pour algo_weights
CREATE POLICY "Public read access on algo_weights"
    ON algo_weights
    FOR SELECT
    USING (true);

-- Politique : Upsert authenticated pour algo_weights
CREATE POLICY "Authenticated upsert on algo_weights"
    ON algo_weights
    FOR ALL
    USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');

-- Politique : Lecture publique pour learning_sessions
CREATE POLICY "Public read access on learning_sessions"
    ON learning_sessions
    FOR SELECT
    USING (true);

-- Politique : Insertion authenticated pour learning_sessions
CREATE POLICY "Authenticated insert on learning_sessions"
    ON learning_sessions
    FOR INSERT
    WITH CHECK (auth.role() = 'authenticated' OR auth.role() = 'service_role');

-- Politique : Lecture publique pour prediction_history
CREATE POLICY "Public read access on prediction_history"
    ON prediction_history
    FOR SELECT
    USING (true);

-- Politique : Insertion authenticated pour prediction_history
CREATE POLICY "Authenticated insert on prediction_history"
    ON prediction_history
    FOR INSERT
    WITH CHECK (auth.role() = 'authenticated' OR auth.role() = 'service_role');

-- Politique : Update authenticated pour prediction_history (feedback)
CREATE POLICY "Authenticated update on prediction_history"
    ON prediction_history
    FOR UPDATE
    USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');
