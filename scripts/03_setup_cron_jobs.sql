-- LotoPro: Configuration des Cron Jobs
-- Ce script configure les tâches automatiques pour synchroniser les résultats

-- Activer les extensions nécessaires
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Table pour les logs de synchronisation
CREATE TABLE IF NOT EXISTS sync_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  action TEXT NOT NULL,
  status TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table pour l'analyse des prédictions
CREATE TABLE IF NOT EXISTS prediction_analysis (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  prediction_id UUID REFERENCES predictions(id) ON DELETE CASCADE,
  draw_name TEXT NOT NULL,
  target_date DATE NOT NULL,
  predicted_numbers INTEGER[] NOT NULL,
  actual_numbers INTEGER[] NOT NULL,
  exact_matches INTEGER NOT NULL DEFAULT 0,
  proximity_score DECIMAL(5,2) NOT NULL DEFAULT 0,
  overall_score DECIMAL(6,2) NOT NULL DEFAULT 0,
  algo_weights_used JSONB,
  confidence_at_prediction DECIMAL(5,2),
  analyzed_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(prediction_id)
);

-- Table pour le suivi des performances des algorithmes
CREATE TABLE IF NOT EXISTS algo_performance (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  weights_hash TEXT NOT NULL UNIQUE,
  total_predictions INTEGER DEFAULT 0,
  successful_predictions INTEGER DEFAULT 0,
  avg_matches DECIMAL(3,2) DEFAULT 0,
  last_used TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index pour les performances
CREATE INDEX IF NOT EXISTS idx_sync_logs_created_at ON sync_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_prediction_analysis_draw ON prediction_analysis(draw_name, target_date);
CREATE INDEX IF NOT EXISTS idx_algo_performance_success ON algo_performance(successful_predictions DESC);

-- Supprimer les anciens cron jobs s'ils existent
SELECT cron.unschedule('sync-morning') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sync-morning');
SELECT cron.unschedule('sync-afternoon') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sync-afternoon');
SELECT cron.unschedule('sync-evening-1') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sync-evening-1');
SELECT cron.unschedule('sync-evening-2') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sync-evening-2');
SELECT cron.unschedule('analyze-predictions') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'analyze-predictions');
SELECT cron.unschedule('cleanup-old-logs') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-old-logs');

-- Note: Remplacez <project-ref> et <service-role-key> par vos vraies valeurs
-- Vous pouvez trouver ces valeurs dans votre dashboard Supabase > Settings > API

-- Cron Job: Sync après tirages du matin (10:30 UTC - ajustez selon votre timezone)
-- SELECT cron.schedule(
--   'sync-morning',
--   '30 10 * * *',
--   $$SELECT net.http_post(
--     url := 'https://<project-ref>.supabase.co/functions/v1/sync-results',
--     headers := '{"Authorization": "Bearer <service-role-key>", "Content-Type": "application/json"}'::jsonb,
--     body := '{}'::jsonb
--   )$$
-- );

-- Cron Job: Sync après tirages de l'après-midi (13:30 UTC)
-- SELECT cron.schedule(
--   'sync-afternoon',
--   '30 13 * * *',
--   $$SELECT net.http_post(
--     url := 'https://<project-ref>.supabase.co/functions/v1/sync-results',
--     headers := '{"Authorization": "Bearer <service-role-key>", "Content-Type": "application/json"}'::jsonb,
--     body := '{}'::jsonb
--   )$$
-- );

-- Cron Job: Sync après tirages de 16h (16:30 UTC)
-- SELECT cron.schedule(
--   'sync-evening-1',
--   '30 16 * * *',
--   $$SELECT net.http_post(
--     url := 'https://<project-ref>.supabase.co/functions/v1/sync-results',
--     headers := '{"Authorization": "Bearer <service-role-key>", "Content-Type": "application/json"}'::jsonb,
--     body := '{}'::jsonb
--   )$$
-- );

-- Cron Job: Sync après tirages de 18h15 (18:45 UTC)
-- SELECT cron.schedule(
--   'sync-evening-2',
--   '45 18 * * *',
--   $$SELECT net.http_post(
--     url := 'https://<project-ref>.supabase.co/functions/v1/sync-results',
--     headers := '{"Authorization": "Bearer <service-role-key>", "Content-Type": "application/json"}'::jsonb,
--     body := '{}'::jsonb
--   )$$
-- );

-- Cron Job: Analyse des prédictions quotidienne (19:00 UTC)
-- SELECT cron.schedule(
--   'analyze-predictions',
--   '0 19 * * *',
--   $$SELECT net.http_post(
--     url := 'https://<project-ref>.supabase.co/functions/v1/analyze-prediction',
--     headers := '{"Authorization": "Bearer <service-role-key>", "Content-Type": "application/json"}'::jsonb,
--     body := '{"analyzeAll": true}'::jsonb
--   )$$
-- );

-- Cron Job: Nettoyage des anciens logs (tous les dimanches à 3:00 UTC)
SELECT cron.schedule(
  'cleanup-old-logs',
  '0 3 * * 0',
  $$DELETE FROM sync_logs WHERE created_at < NOW() - INTERVAL '30 days'$$
);

-- RLS pour les nouvelles tables
ALTER TABLE sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE prediction_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE algo_performance ENABLE ROW LEVEL SECURITY;

-- Politiques d'accès public (ajustez selon vos besoins de sécurité)
DROP POLICY IF EXISTS "Public access on sync_logs" ON sync_logs;
CREATE POLICY "Public access on sync_logs" ON sync_logs FOR ALL USING (true);

DROP POLICY IF EXISTS "Public access on prediction_analysis" ON prediction_analysis;
CREATE POLICY "Public access on prediction_analysis" ON prediction_analysis FOR ALL USING (true);

DROP POLICY IF EXISTS "Public access on algo_performance" ON algo_performance;
CREATE POLICY "Public access on algo_performance" ON algo_performance FOR ALL USING (true);

-- Fonction utilitaire pour obtenir les stats de sync
CREATE OR REPLACE FUNCTION get_sync_stats(days_back INTEGER DEFAULT 7)
RETURNS TABLE (
  total_syncs BIGINT,
  successful_syncs BIGINT,
  failed_syncs BIGINT,
  last_sync TIMESTAMPTZ,
  avg_results_per_sync NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT as total_syncs,
    COUNT(*) FILTER (WHERE status = 'success')::BIGINT as successful_syncs,
    COUNT(*) FILTER (WHERE status != 'success')::BIGINT as failed_syncs,
    MAX(created_at) as last_sync,
    AVG((details->>'synced_count')::NUMERIC) as avg_results_per_sync
  FROM sync_logs
  WHERE created_at > NOW() - (days_back || ' days')::INTERVAL;
END;
$$ LANGUAGE plpgsql;

-- Fonction pour obtenir les performances des prédictions
CREATE OR REPLACE FUNCTION get_prediction_performance(draw_name_filter TEXT DEFAULT NULL)
RETURNS TABLE (
  draw_name TEXT,
  total_predictions BIGINT,
  avg_matches NUMERIC,
  best_score NUMERIC,
  hit_rate_2plus NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    pa.draw_name,
    COUNT(*)::BIGINT as total_predictions,
    ROUND(AVG(exact_matches), 2) as avg_matches,
    MAX(overall_score) as best_score,
    ROUND(COUNT(*) FILTER (WHERE exact_matches >= 2)::NUMERIC / NULLIF(COUNT(*), 0) * 100, 1) as hit_rate_2plus
  FROM prediction_analysis pa
  WHERE draw_name_filter IS NULL OR pa.draw_name = draw_name_filter
  GROUP BY pa.draw_name
  ORDER BY avg_matches DESC;
END;
$$ LANGUAGE plpgsql;

COMMENT ON TABLE sync_logs IS 'Logs de synchronisation automatique des résultats';
COMMENT ON TABLE prediction_analysis IS 'Analyse de précision des prédictions après tirage';
COMMENT ON TABLE algo_performance IS 'Suivi des performances des configurations algorithmiques';
