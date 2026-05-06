CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  description TEXT NOT NULL,
  priority REAL DEFAULT 0.5,
  confidence REAL DEFAULT 0.5,
  status TEXT DEFAULT 'candidate',
  autonomy_requirement INTEGER DEFAULT 0,
  owner_alignment REAL DEFAULT 0.5,
  created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
  deadline INTEGER,
  context_snapshot TEXT DEFAULT '{}',
  outcome TEXT
);

CREATE INDEX IF NOT EXISTS idx_goals_status ON goals(status);
CREATE INDEX IF NOT EXISTS idx_goals_priority ON goals(priority);
CREATE INDEX IF NOT EXISTS idx_goals_source ON goals(source);