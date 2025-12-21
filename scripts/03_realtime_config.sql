-- SystemLoto Pro - Configuration Realtime
-- Activation des subscriptions en temps réel

-- Activer Realtime pour draw_results
ALTER PUBLICATION supabase_realtime ADD TABLE draw_results;

-- Activer Realtime pour predictions
ALTER PUBLICATION supabase_realtime ADD TABLE predictions;

-- Activer Realtime pour sync_logs
ALTER PUBLICATION supabase_realtime ADD TABLE sync_logs;

-- Fonction trigger pour notifications temps réel
CREATE OR REPLACE FUNCTION notify_new_draw()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM pg_notify(
        'new_draw_result',
        json_build_object(
            'draw_name', NEW.draw_name,
            'date', NEW.date,
            'gagnants', NEW.gagnants
        )::text
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger pour notifier les nouveaux tirages
DROP TRIGGER IF EXISTS on_new_draw_result ON draw_results;
CREATE TRIGGER on_new_draw_result
    AFTER INSERT ON draw_results
    FOR EACH ROW
    EXECUTE FUNCTION notify_new_draw();
