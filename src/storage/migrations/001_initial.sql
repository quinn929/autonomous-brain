-- Initial schema for autonomous-brain memory system

CREATE TABLE IF NOT EXISTS episodic_memory (
  id TEXT PRIMARY KEY,
  timestamp INTEGER NOT NULL,
  source TEXT NOT NULL,
  event_type TEXT NOT NULL,
  content TEXT NOT NULL,
  metadata TEXT DEFAULT '{}',
  created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);

CREATE INDEX IF NOT EXISTS idx_episodic_timestamp ON episodic_memory(timestamp);
CREATE INDEX IF NOT EXISTS idx_episodic_source ON episodic_memory(source);
CREATE INDEX IF NOT EXISTS idx_episodic_event_type ON episodic_memory(event_type);

CREATE TABLE IF NOT EXISTS semantic_memory (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  category TEXT NOT NULL,
  confidence REAL DEFAULT 0.5,
  source TEXT NOT NULL,
  created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
  updated_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);

CREATE INDEX IF NOT EXISTS idx_semantic_key ON semantic_memory(key);
CREATE INDEX IF NOT EXISTS idx_semantic_category ON semantic_memory(category);

CREATE TABLE IF NOT EXISTS procedural_memory (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  steps TEXT DEFAULT '[]',
  triggers TEXT DEFAULT '[]',
  tags TEXT DEFAULT '[]',
  version INTEGER DEFAULT 1,
  success_count INTEGER DEFAULT 0,
  failure_count INTEGER DEFAULT 0,
  created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
  updated_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);

CREATE INDEX IF NOT EXISTS idx_procedural_name ON procedural_memory(name);
CREATE INDEX IF NOT EXISTS idx_procedural_tags ON procedural_memory(tags);