import { WorkingMemory, EpisodicMemory, SemanticMemory } from "./MemoryLayers.js";
import { MarkdownStore } from "../storage/MarkdownStore.js";
import { ProceduralEntry } from "../core/types.js";
import { Database } from "../storage/Database.js";
import { v4 as uuid } from "uuid";
import { BrainConfig } from "../core/types.js";

export class ProceduralMemory {
  private md: MarkdownStore;
  private db: Database;

  constructor(md: MarkdownStore, db: Database) {
    this.md = md;
    this.db = db;
  }

  create(entry: Omit<ProceduralEntry, "id" | "version" | "success_count" | "failure_count" | "created_at" | "updated_at">): ProceduralEntry {
    const id = uuid();
    const now = Date.now();
    const full: ProceduralEntry = {
      ...entry,
      id,
      version: 1,
      success_count: 0,
      failure_count: 0,
      created_at: now,
      updated_at: now,
    };

    this.db.run(
      `INSERT INTO procedural_memory (id, name, description, steps, triggers, tags, version, success_count, failure_count, created_at, updated_at)
       VALUES (:id, :name, :description, :steps, :triggers, :tags, :version, :success_count, :failure_count, :created_at, :updated_at)`,
      {
        id: full.id,
        name: full.name,
        description: full.description,
        steps: JSON.stringify(full.steps),
        triggers: JSON.stringify(full.triggers),
        tags: JSON.stringify(full.tags),
        version: full.version,
        success_count: full.success_count,
        failure_count: full.failure_count,
        created_at: full.created_at,
        updated_at: full.updated_at,
      }
    );

    this.md.write("procedural", full.name, {
      id: full.id,
      name: full.name,
      version: full.version,
      tags: full.tags,
      created_at: full.created_at,
    }, full.description + "\n\n## Steps\n" + full.steps.map((s, i) => `${i + 1}. ${s}`).join("\n"));

    return full;
  }

  update(name: string, updates: Partial<ProceduralEntry>): ProceduralEntry | null {
    const existing = this.getByName(name);
    if (!existing) return null;

    const updated: ProceduralEntry = {
      ...existing,
      ...updates,
      version: existing.version + 1,
      updated_at: Date.now(),
    };

    this.db.run(
      `UPDATE procedural_memory SET description = :description, steps = :steps, triggers = :triggers, tags = :tags, version = :version, success_count = :success_count, failure_count = :failure_count, updated_at = :updated_at WHERE id = :id`,
      {
        id: updated.id,
        description: updated.description,
        steps: JSON.stringify(updated.steps),
        triggers: JSON.stringify(updated.triggers),
        tags: JSON.stringify(updated.tags),
        version: updated.version,
        success_count: updated.success_count,
        failure_count: updated.failure_count,
        updated_at: updated.updated_at,
      }
    );

    this.md.write("procedural", updated.name, {
      id: updated.id,
      name: updated.name,
      version: updated.version,
      tags: updated.tags,
      created_at: updated.created_at,
    }, updated.description + "\n\n## Steps\n" + updated.steps.map((s, i) => `${i + 1}. ${s}`).join("\n"));

    return updated;
  }

  getByName(name: string): ProceduralEntry | null {
    const row = this.db.queryOne("SELECT * FROM procedural_memory WHERE name = :name", { name });
    if (!row) return null;
    return {
      id: row.id as string,
      name: row.name as string,
      description: row.description as string,
      steps: JSON.parse(row.steps as string || "[]"),
      triggers: JSON.parse(row.triggers as string || "[]"),
      tags: JSON.parse(row.tags as string || "[]"),
      version: row.version as number,
      success_count: row.success_count as number,
      failure_count: row.failure_count as number,
      created_at: row.created_at as number,
      updated_at: row.updated_at as number,
    };
  }

  listAll(): ProceduralEntry[] {
    const rows = this.db.query("SELECT * FROM procedural_memory ORDER BY updated_at DESC");
    return rows.map((row) => ({
      id: row.id as string,
      name: row.name as string,
      description: row.description as string,
      steps: JSON.parse(row.steps as string || "[]"),
      triggers: JSON.parse(row.triggers as string || "[]"),
      tags: JSON.parse(row.tags as string || "[]"),
      version: row.version as number,
      success_count: row.success_count as number,
      failure_count: row.failure_count as number,
      created_at: row.created_at as number,
      updated_at: row.updated_at as number,
    }));
  }

  recordSuccess(name: string): void {
    this.db.run("UPDATE procedural_memory SET success_count = success_count + 1, updated_at = :now WHERE name = :name", {
      name,
      now: Date.now(),
    });
  }

  recordFailure(name: string): void {
    this.db.run("UPDATE procedural_memory SET failure_count = failure_count + 1, updated_at = :now WHERE name = :name", {
      name,
      now: Date.now(),
    });
  }
}

export class MemoryManager {
  working: WorkingMemory;
  episodic: EpisodicMemory;
  semantic: SemanticMemory;
  procedural: ProceduralMemory;

  constructor(db: Database, md: MarkdownStore, config: BrainConfig) {
    this.working = new WorkingMemory(config.memory.working_memory_max, config.memory.working_memory_ttl);
    this.episodic = new EpisodicMemory(db);
    this.semantic = new SemanticMemory(db);
    this.procedural = new ProceduralMemory(md, db);
  }

  async maintain(): Promise<void> {
    // Purge expired episodic memory
    // (Retention days = 0 means never expire)
    // This would be called periodically by BrainCore
  }

  getContextForPrompt(maxEntries: number = 20): string {
    const recentEpisodic = this.episodic.getRecent(maxEntries);
    const workingData = this.working.getAll();
    const relevantSemantic = this.semantic.queryByCategory("owner_preference");

    let context = "## Recent Events\n";
    for (const entry of recentEpisodic) {
      context += `- [${new Date(entry.timestamp).toISOString()}] ${entry.event_type}: ${entry.content}\n`;
    }

    context += "\n## Working Context\n";
    for (const [key, value] of Object.entries(workingData)) {
      context += `- ${key}: ${JSON.stringify(value)}\n`;
    }

    context += "\n## Owner Preferences\n";
    for (const pref of relevantSemantic) {
      context += `- ${pref.key}: ${pref.value} (confidence: ${pref.confidence})\n`;
    }

    return context;
  }
}