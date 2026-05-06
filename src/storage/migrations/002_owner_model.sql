CREATE TABLE IF NOT EXISTS schema_version (
  version INTEGER PRIMARY KEY,
  applied_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);

CREATE TABLE IF NOT EXISTS owner_preferences (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  statement TEXT NOT NULL,
  confidence REAL DEFAULT 0.5,
  evidence_count INTEGER DEFAULT 1,
  last_observed INTEGER DEFAULT (strftime('%s', 'now') * 1000),
  created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
  verified INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_owner_preferences_category ON owner_preferences(category);

CREATE TABLE IF NOT EXISTS behavior_observations (
  id TEXT PRIMARY KEY,
  timestamp INTEGER NOT NULL,
  source TEXT NOT NULL,
  observation_type TEXT NOT NULL,
  content TEXT NOT NULL,
  processed INTEGER DEFAULT 0,
  created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);

CREATE INDEX IF NOT EXISTS idx_behavior_observations_timestamp ON behavior_observations(timestamp);
CREATE INDEX IF NOT EXISTS idx_behavior_observations_processed ON behavior_observations(processed);

CREATE TABLE IF NOT EXISTS preference_inferences (
  id TEXT PRIMARY KEY,
  observation_ids TEXT NOT NULL,
  inferred_preference TEXT NOT NULL,
  confidence REAL DEFAULT 0.5,
  category TEXT NOT NULL,
  created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);