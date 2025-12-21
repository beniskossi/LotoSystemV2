-- SystemLoto Pro - Database Schema
-- Version 3.2.2

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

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

-- Index pour optimiser les requêtes fréquentes
CREATE INDEX IF NOT EXISTS idx_draw_results_draw_name ON draw_results(draw_name);
CREATE INDEX IF NOT EXISTS idx_draw_results_date ON draw_results(date DESC);
CREATE INDEX IF NOT EXISTS idx_draw_results_composite ON draw_results(draw_name, date DESC);

-- Table : prédictions générées par l'IA
CREATE TABLE IF NOT EXISTS predictions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    draw_name TEXT NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    suggested_numbers INTEGER[] NOT NULL,
    confidence NUMERIC(5,2) CHECK (confidence >= 0 AND confidence <= 100),
    analysis TEXT,
    breakdown JSONB,
    brier_score NUMERIC(5,4),
    reliability_metric NUMERIC(5,4),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_predictions_draw_name ON predictions(draw_name);
CREATE INDEX IF NOT EXISTS idx_predictions_timestamp ON predictions(timestamp DESC);

-- Table : logs de synchronisation
CREATE TABLE IF NOT EXISTS sync_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    action TEXT NOT NULL,
    status TEXT CHECK (status IN ('success', 'retry', 'failed', 'info')),
    details TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sync_logs_timestamp ON sync_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_sync_logs_status ON sync_logs(status);

-- Table : poids des algorithmes adaptatifs
CREATE TABLE IF NOT EXISTS algo_weights (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    draw_name TEXT NOT NULL,
    weights JSONB NOT NULL,
    performance_score NUMERIC(5,2),
    last_updated TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(draw_name)
);

CREATE INDEX IF NOT EXISTS idx_algo_weights_draw_name ON algo_weights(draw_name);

-- Table : sessions d'apprentissage
CREATE TABLE IF NOT EXISTS learning_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    draw_name TEXT NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    logs JSONB,
    current_performance NUMERIC(5,2),
    accuracy_graph JSONB,
    learned_rules JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_sessions_draw_name ON learning_sessions(draw_name);
CREATE INDEX IF NOT EXISTS idx_learning_sessions_timestamp ON learning_sessions(timestamp DESC);

-- Table : historique des prédictions pour feedback
CREATE TABLE IF NOT EXISTS prediction_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    draw_name TEXT NOT NULL,
    prediction_timestamp TIMESTAMPTZ NOT NULL,
    prediction JSONB NOT NULL,
    actual_result INTEGER[],
    hits INTEGER DEFAULT 0,
    feedback JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_prediction_history_draw_name ON prediction_history(draw_name);
CREATE INDEX IF NOT EXISTS idx_prediction_history_timestamp ON prediction_history(prediction_timestamp DESC);

-- Fonction : mise à jour automatique de updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger pour draw_results
DROP TRIGGER IF EXISTS set_updated_at ON draw_results;
CREATE TRIGGER set_updated_at
    BEFORE UPDATE ON draw_results
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Fonction : calcul des statistiques de fréquence
CREATE OR REPLACE FUNCTION calculate_frequency_stats(
    p_draw_name TEXT,
    p_limit INTEGER DEFAULT 100
)
RETURNS TABLE(number INTEGER, count BIGINT) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        unnest(gagnants) AS number,
        COUNT(*) AS count
    FROM draw_results
    WHERE draw_name = p_draw_name
    ORDER BY date DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Fonction : récupération des derniers numéros gagnants
CREATE OR REPLACE FUNCTION get_latest_winners(
    p_draw_name TEXT,
    p_count INTEGER DEFAULT 5
)
RETURNS TABLE(date DATE, gagnants INTEGER[]) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        dr.date,
        dr.gagnants
    FROM draw_results dr
    WHERE dr.draw_name = p_draw_name
    ORDER BY dr.date DESC
    LIMIT p_count;
END;
$$ LANGUAGE plpgsql;

-- Vue : statistiques globales par tirage
CREATE OR REPLACE VIEW draw_statistics AS
SELECT 
    draw_name,
    COUNT(*) AS total_draws,
    MAX(date) AS last_draw_date,
    MIN(date) AS first_draw_date
FROM draw_results
GROUP BY draw_name;

COMMENT ON TABLE draw_results IS 'Stockage des résultats de tirages de loterie avec numéros gagnants et machine';
COMMENT ON TABLE predictions IS 'Prédictions IA avec scores de confiance et métriques de performance';
COMMENT ON TABLE sync_logs IS 'Journal des opérations de synchronisation avec providers externes';
COMMENT ON TABLE algo_weights IS 'Poids adaptatifs des algorithmes de prédiction par tirage';
COMMENT ON TABLE learning_sessions IS 'Sessions d''apprentissage automatique pour optimisation des modèles';
COMMENT ON TABLE prediction_history IS 'Historique complet des prédictions avec feedback utilisateur';
