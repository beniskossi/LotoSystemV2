-- Migration: Create predictions and feedback tables for Supabase
-- Run this script against your Supabase database

-- Predictions table
CREATE TABLE IF NOT EXISTS predictions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    draw_name TEXT NOT NULL,
    suggested_numbers INTEGER[] NOT NULL,
    confidence REAL NOT NULL DEFAULT 0,
    analysis TEXT,
    is_oracle BOOLEAN DEFAULT FALSE,
    breakdown JSONB,
    volatility_adjustment JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_predictions_draw_name ON predictions(draw_name);
CREATE INDEX IF NOT EXISTS idx_predictions_created_at ON predictions(created_at DESC);

-- Prediction feedback table (RLHF)
CREATE TABLE IF NOT EXISTS prediction_feedback (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    prediction_id UUID REFERENCES predictions(id) ON DELETE CASCADE,
    draw_name TEXT NOT NULL,
    user_rating TEXT NOT NULL CHECK (user_rating IN ('Visionnaire', 'Standard', 'Incohérente')),
    user_comment TEXT,
    actual_hits INTEGER DEFAULT 0,
    processing_status TEXT DEFAULT 'pending' CHECK (processing_status IN ('pending', 'processed', 'applied')),
    weight_adjustments JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feedback_draw ON prediction_feedback(draw_name);
CREATE INDEX IF NOT EXISTS idx_feedback_status ON prediction_feedback(processing_status);

-- Orchestration patterns table
CREATE TABLE IF NOT EXISTS orchestration_patterns (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    draw_name TEXT NOT NULL,
    pattern_type TEXT NOT NULL,
    week_number INTEGER NOT NULL,
    count INTEGER DEFAULT 1,
    last_detected_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(draw_name, pattern_type, week_number)
);

-- Algorithm weights history for auditing
CREATE TABLE IF NOT EXISTS algo_weights_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    draw_name TEXT NOT NULL,
    weights JSONB NOT NULL,
    rules JSONB,
    source TEXT DEFAULT 'manual' CHECK (source IN ('manual', 'genetic', 'rlhf', 'auto-learn')),
    performance_score REAL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weights_draw ON algo_weights_history(draw_name);
CREATE INDEX IF NOT EXISTS idx_weights_created ON algo_weights_history(created_at DESC);

-- User watchlist (persisted across sessions)
CREATE TABLE IF NOT EXISTS user_watchlist (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    draw_name TEXT NOT NULL,
    numbers INTEGER[] NOT NULL,
    label TEXT,
    alert_threshold REAL DEFAULT 0.7,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_watchlist_draw ON user_watchlist(draw_name);

-- Enable Row Level Security
ALTER TABLE predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE prediction_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE orchestration_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE algo_weights_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_watchlist ENABLE ROW LEVEL SECURITY;

-- Public access policies (since no auth required for this app)
CREATE POLICY "Allow public read predictions" ON predictions FOR SELECT USING (true);
CREATE POLICY "Allow public insert predictions" ON predictions FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update predictions" ON predictions FOR UPDATE USING (true);

CREATE POLICY "Allow public read feedback" ON prediction_feedback FOR SELECT USING (true);
CREATE POLICY "Allow public insert feedback" ON prediction_feedback FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow public read patterns" ON orchestration_patterns FOR SELECT USING (true);
CREATE POLICY "Allow public insert patterns" ON orchestration_patterns FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update patterns" ON orchestration_patterns FOR UPDATE USING (true);

CREATE POLICY "Allow public read weights" ON algo_weights_history FOR SELECT USING (true);
CREATE POLICY "Allow public insert weights" ON algo_weights_history FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow public all watchlist" ON user_watchlist FOR ALL USING (true);
