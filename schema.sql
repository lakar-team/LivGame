-- Cloudflare D1 schema for visitor counting. Run once (see README "Visitor counts").
CREATE TABLE IF NOT EXISTS visitors (vid TEXT PRIMARY KEY, first_seen INTEGER NOT NULL, country TEXT);
-- Already ran an older version of this file? Run just this once:  ALTER TABLE visitors ADD COLUMN country TEXT;
CREATE TABLE IF NOT EXISTS sessions (vid TEXT NOT NULL, game TEXT NOT NULL, last_seen INTEGER NOT NULL, PRIMARY KEY (vid, game));
CREATE INDEX IF NOT EXISTS idx_sessions_seen ON sessions (last_seen);
CREATE TABLE IF NOT EXISTS visits (day TEXT NOT NULL, game TEXT NOT NULL, vid TEXT NOT NULL, PRIMARY KEY (day, game, vid));
