CREATE TABLE IF NOT EXISTS scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  wave INTEGER NOT NULL,
  turns INTEGER NOT NULL DEFAULT 0,
  kills INTEGER NOT NULL DEFAULT 0,
  damage_dealt INTEGER NOT NULL DEFAULT 0,
  damage_taken INTEGER NOT NULL DEFAULT 0,
  heroes_json TEXT NOT NULL DEFAULT '[]',
  breakdown_json TEXT NOT NULL DEFAULT '[]',
  build_version TEXT NOT NULL DEFAULT 'dev',
  score_version TEXT NOT NULL DEFAULT 'v1',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_scores_rank
ON scores (score DESC, wave DESC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_scores_created_at
ON scores (created_at DESC);
