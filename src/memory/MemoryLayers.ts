import { LRUCache } from "lru-cache";
import { EpisodicEntry, EventType, SemanticEntry, SemanticCategory } from "../core/types.js";
import { Database } from "../storage/Database.js";
import { v4 as uuid } from "uuid";

export class WorkingMemory {
  private cache: LRUCache<string, { value: unknown; expiresAt: number }>;

  constructor(max: number, ttlMs: number) {
    this.cache = new LRUCache({ max, ttl: ttlMs });
  }

  set(key: string, value: unknown, ttlMs?: number): void {
    this.cache.set(key, {
      value,
      expiresAt: ttlMs ? Date.now() + ttlMs : Date.now() + 3600000,
    });
  }

  get(key: string): unknown | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt < Date.now()) {
      this.cache.delete(key);
      return undefined;
    }
    return entry.value;
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  keys(): string[] {
    return [...this.cache.keys()];
  }

  getAll(): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const key of this.keys()) {
      const value = this.get(key);
      if (value !== undefined) result[key] = value;
    }
    return result;
  }
}

export class EpisodicMemory {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  store(entry: Omit<EpisodicEntry, "id">): EpisodicEntry {
    const id = uuid();
    this.db.run(
      `INSERT INTO episodic_memory (id, timestamp, source, event_type, content, metadata)
       VALUES (:id, :timestamp, :source, :event_type, :content, :metadata)`,
      {
        id,
        timestamp: entry.timestamp,
        source: entry.source,
        event_type: entry.event_type,
        content: entry.content,
        metadata: JSON.stringify(entry.metadata),
      }
    );
    return { ...entry, id };
  }

  query(source?: string, eventType?: string, since?: number, limit?: number): EpisodicEntry[] {
    let sql = "SELECT * FROM episodic_memory WHERE 1=1";
    const params: Record<string, unknown> = {};

    if (source) {
      sql += " AND source = :source";
      params.source = source;
    }
    if (eventType) {
      sql += " AND event_type = :event_type";
      params.event_type = eventType;
    }
    if (since) {
      sql += " AND timestamp >= :since";
      params.since = since;
    }

    sql += " ORDER BY timestamp DESC";
    if (limit) sql += ` LIMIT ${limit}`;

    const rows = this.db.query(sql, params);
    return rows.map((row) => ({
      id: row.id as string,
      timestamp: row.timestamp as number,
      source: row.source as string,
      event_type: row.event_type as EventType,
      content: row.content as string,
      metadata: JSON.parse(row.metadata as string || "{}"),
    }));
  }

  getRecent(count: number): EpisodicEntry[] {
    return this.query(undefined, undefined, undefined, count);
  }

  purgeOlderThan(days: number): number {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    this.db.run("DELETE FROM episodic_memory WHERE timestamp < :cutoff", { cutoff });
    return 0;
  }
}

export class SemanticMemory {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  store(entry: Omit<SemanticEntry, "id" | "created_at" | "updated_at">): SemanticEntry {
    const id = uuid();
    const now = Date.now();
    this.db.run(
      `INSERT INTO semantic_memory (id, key, value, category, confidence, source, created_at, updated_at)
       VALUES (:id, :key, :value, :category, :confidence, :source, :created_at, :updated_at)`,
      {
        id,
        key: entry.key,
        value: entry.value,
        category: entry.category,
        confidence: entry.confidence,
        source: entry.source,
        created_at: now,
        updated_at: now,
      }
    );
    return { ...entry, id, created_at: now, updated_at: now };
  }

  update(id: string, value: string, confidence: number): void {
    this.db.run(
      "UPDATE semantic_memory SET value = :value, confidence = :confidence, updated_at = :updated_at WHERE id = :id",
      { id, value, confidence, updated_at: Date.now() }
    );
  }

  get(key: string): SemanticEntry | null {
    const row = this.db.queryOne("SELECT * FROM semantic_memory WHERE key = :key", { key });
    if (!row) return null;
    return row as unknown as SemanticEntry;
  }

  queryByCategory(category: SemanticCategory): SemanticEntry[] {
    return this.db.query("SELECT * FROM semantic_memory WHERE category = :category", { category }) as unknown as SemanticEntry[];
  }

  search(keyword: string): SemanticEntry[] {
    return this.db.query(
      "SELECT * FROM semantic_memory WHERE value LIKE :keyword OR key LIKE :keyword",
      { keyword: `%${keyword}%` }
    ) as unknown as SemanticEntry[];
  }

  purgeOlderThan(days: number): number {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    this.db.run("DELETE FROM semantic_memory WHERE updated_at < :cutoff", { cutoff });
    return 0;
  }
}