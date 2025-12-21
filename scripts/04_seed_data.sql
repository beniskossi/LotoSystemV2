-- SystemLoto Pro - Données de test
-- Seed data pour développement et tests

-- Insertion de tirages de test pour "Reveil"
INSERT INTO draw_results (draw_name, date, gagnants, machine, version)
VALUES 
    ('Reveil', '2024-01-15', ARRAY[12, 23, 45, 67, 89], ARRAY[5, 18, 32, 44, 71], 1),
    ('Reveil', '2024-01-14', ARRAY[7, 19, 38, 52, 74], ARRAY[11, 25, 39, 56, 82], 1),
    ('Reveil', '2024-01-13', ARRAY[3, 28, 41, 63, 85], ARRAY[9, 22, 47, 59, 78], 1),
    ('Reveil', '2024-01-12', ARRAY[15, 31, 48, 66, 81], ARRAY[2, 26, 43, 61, 87], 1),
    ('Reveil', '2024-01-11', ARRAY[8, 24, 37, 55, 79], ARRAY[14, 29, 46, 68, 90], 1)
ON CONFLICT (draw_name, date) DO NOTHING;

-- Insertion de tirages de test pour "Midi"
INSERT INTO draw_results (draw_name, date, gagnants, machine, version)
VALUES 
    ('Midi', '2024-01-15', ARRAY[4, 17, 33, 58, 76], ARRAY[10, 21, 40, 62, 84], 1),
    ('Midi', '2024-01-14', ARRAY[11, 27, 42, 64, 88], ARRAY[6, 19, 35, 53, 77], 1),
    ('Midi', '2024-01-13', ARRAY[9, 23, 38, 57, 72], ARRAY[13, 28, 45, 60, 83], 1)
ON CONFLICT (draw_name, date) DO NOTHING;

-- Log de synchronisation initial
INSERT INTO sync_logs (action, status, details)
VALUES 
    ('Initial seed', 'success', 'Base de données initialisée avec données de test'),
    ('System startup', 'info', 'SystemLoto Pro v3.2.2 démarré');

-- Poids d'algorithmes par défaut
INSERT INTO algo_weights (draw_name, weights, performance_score)
VALUES 
    ('Reveil', '{"frequency": 0.15, "markov": 0.12, "association": 0.10, "bayes": 0.08, "orchestration": 0.07, "transformer": 0.06, "spectral": 0.06, "spatial": 0.05, "temporal": 0.05, "equilibrium": 0.05, "momentum": 0.05, "ai_intuition": 0.04, "digital_root": 0.04, "gap_velocity": 0.04, "poisson": 0.03, "leader_succession": 0.01}'::jsonb, 65.5),
    ('Midi', '{"frequency": 0.15, "markov": 0.12, "association": 0.10, "bayes": 0.08, "orchestration": 0.07, "transformer": 0.06, "spectral": 0.06, "spatial": 0.05, "temporal": 0.05, "equilibrium": 0.05, "momentum": 0.05, "ai_intuition": 0.04, "digital_root": 0.04, "gap_velocity": 0.04, "poisson": 0.03, "leader_succession": 0.01}'::jsonb, 62.3),
    ('Soir', '{"frequency": 0.15, "markov": 0.12, "association": 0.10, "bayes": 0.08, "orchestration": 0.07, "transformer": 0.06, "spectral": 0.06, "spatial": 0.05, "temporal": 0.05, "equilibrium": 0.05, "momentum": 0.05, "ai_intuition": 0.04, "digital_root": 0.04, "gap_velocity": 0.04, "poisson": 0.03, "leader_succession": 0.01}'::jsonb, 68.1)
ON CONFLICT (draw_name) DO NOTHING;
