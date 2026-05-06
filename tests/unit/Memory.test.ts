import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { WorkingMemory, EpisodicMemory, SemanticMemory } from "@/memory/MemoryLayers";
import { Database } from "@/storage/Database";
import { ProceduralMemory } from "@/memory/MemoryManager";
import { MarkdownStore } from "@/storage/MarkdownStore";
import { mkdtempSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

function createTempDir(): string {
  return mkdtempSync(join(tmpdir(), "brain-test-"));
}

describe("WorkingMemory", () => {
  it("should store and retrieve values", () => {
    const wm = new WorkingMemory(100, 3600000);
    wm.set("key1", "value1");
    expect(wm.get("key1")).toBe("value1");
  });

  it("should return undefined for missing keys", () => {
    const wm = new WorkingMemory(100, 3600000);
    expect(wm.get("missing")).toBeUndefined();
  });

  it("should delete keys", () => {
    const wm = new WorkingMemory(100, 3600000);
    wm.set("key1", "value1");
    wm.delete("key1");
    expect(wm.get("key1")).toBeUndefined();
  });

  it("should clear all keys", () => {
    const wm = new WorkingMemory(100, 3600000);
    wm.set("key1", "value1");
    wm.set("key2", "value2");
    wm.clear();
    expect(wm.keys()).toHaveLength(0);
  });

  it("should respect max capacity", () => {
    const wm = new WorkingMemory(3, 3600000);
    wm.set("key1", "value1");
    wm.set("key2", "value2");
    wm.set("key3", "value3");
    wm.set("key4", "value4");
    expect(wm.keys().length).toBeLessThanOrEqual(3);
  });
});

describe("Database", () => {
  let tempDir: string;
  let db: Database;

  beforeEach(async () => {
    tempDir = createTempDir();
    db = new Database(tempDir, join(process.cwd(), "src/storage/migrations"));
    await db.init();
  });

  afterEach(() => {
    db.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("should initialize and create tables", () => {
    const tables = db.query("SELECT name FROM sqlite_master WHERE type='table'");
    const tableNames = tables.map((r) => r.name as string);
    expect(tableNames).toContain("episodic_memory");
    expect(tableNames).toContain("semantic_memory");
    expect(tableNames).toContain("procedural_memory");
  });

  it("should run CRUD operations", () => {
    db.run(
      "INSERT INTO episodic_memory (id, timestamp, source, event_type, content) VALUES (:id, :ts, :src, :et, :content)",
      { id: "test-1", ts: Date.now(), src: "test", et: "observation", content: "test content" }
    );
    const result = db.queryOne("SELECT * FROM episodic_memory WHERE id = :id", { id: "test-1" });
    expect(result).not.toBeNull();
    expect(result!.content).toBe("test content");
  });
});

describe("EpisodicMemory", () => {
  let tempDir: string;
  let db: Database;
  let episodic: EpisodicMemory;

  beforeEach(async () => {
    tempDir = createTempDir();
    db = new Database(tempDir, join(process.cwd(), "src/storage/migrations"));
    await db.init();
    episodic = new EpisodicMemory(db);
  });

  afterEach(() => {
    db.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("should store and query episodic entries", () => {
    const entry = episodic.store({
      timestamp: Date.now(),
      source: "feishu",
      event_type: "observation",
      content: "用户在9点发送了消息",
      metadata: { chat_id: "oc_xxx" },
    });

    expect(entry.id).toBeTruthy();

    const results = episodic.query("feishu");
    expect(results.length).toBe(1);
    expect(results[0].content).toBe("用户在9点发送了消息");
  });

  it("should get recent entries", () => {
    for (let i = 0; i < 5; i++) {
      episodic.store({
        timestamp: Date.now() + i,
        source: "test",
        event_type: "observation",
        content: `entry ${i}`,
        metadata: {},
      });
    }

    const recent = episodic.getRecent(3);
    expect(recent.length).toBe(3);
  });
});

describe("SemanticMemory", () => {
  let tempDir: string;
  let db: Database;
  let semantic: SemanticMemory;

  beforeEach(async () => {
    tempDir = createTempDir();
    db = new Database(tempDir, join(process.cwd(), "src/storage/migrations"));
    await db.init();
    semantic = new SemanticMemory(db);
  });

  afterEach(() => {
    db.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("should store and retrieve by key", () => {
    semantic.store({
      key: "owner.language",
      value: "偏好中文简短回复",
      category: "owner_preference",
      confidence: 0.8,
      source: "observation",
    });

    const result = semantic.get("owner.language");
    expect(result).not.toBeNull();
    expect(result!.value).toBe("偏好中文简短回复");
  });

  it("should query by category", () => {
    semantic.store({
      key: "pref1",
      value: "value1",
      category: "owner_preference",
      confidence: 0.7,
      source: "test",
    });
    semantic.store({
      key: "knowledge1",
      value: "knowledge value",
      category: "domain_knowledge",
      confidence: 0.9,
      source: "test",
    });

    const prefs = semantic.queryByCategory("owner_preference");
    expect(prefs.length).toBe(1);
  });
});

describe("MarkdownStore", () => {
  let tempDir: string;
  let md: MarkdownStore;

  beforeEach(() => {
    tempDir = createTempDir();
    md = new MarkdownStore(tempDir);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("should write and read markdown documents", () => {
    md.write("procedural", "test-skill", { name: "Test Skill", version: 1 }, "This is a test skill description.");
    const doc = md.read("procedural", "test-skill");
    expect(doc).not.toBeNull();
    expect(doc!.content).toContain("test skill description");
    expect(doc!.frontmatter.name).toBe("Test Skill");
  });

  it("should list documents in a category", () => {
    md.write("procedural", "skill-a", { name: "A" }, "Content A");
    md.write("procedural", "skill-b", { name: "B" }, "Content B");
    const list = md.list("procedural");
    expect(list.length).toBe(2);
  });

  it("should return null for missing documents", () => {
    const doc = md.read("procedural", "nonexistent");
    expect(doc).toBeNull();
  });
});

describe("ProceduralMemory", () => {
  let tempDir: string;
  let tempMdDir: string;
  let db: Database;
  let md: MarkdownStore;
  let procedural: ProceduralMemory;

  beforeEach(async () => {
    tempDir = createTempDir();
    tempMdDir = createTempDir();
    db = new Database(tempDir, join(process.cwd(), "src/storage/migrations"));
    await db.init();
    md = new MarkdownStore(tempMdDir);
    procedural = new ProceduralMemory(md, db);
  });

  afterEach(() => {
    db.close();
    rmSync(tempDir, { recursive: true, force: true });
    rmSync(tempMdDir, { recursive: true, force: true });
  });

  it("should create and retrieve skills", () => {
    const skill = procedural.create({
      name: "daily-summary",
      description: "生成每日工作总结",
      steps: ["收集今日事件", "按重要性排序", "生成总结"],
      triggers: ["每日 22:00"],
      tags: ["summary", "daily"],
    });

    expect(skill.id).toBeTruthy();
    expect(skill.version).toBe(1);

    const retrieved = procedural.getByName("daily-summary");
    expect(retrieved).not.toBeNull();
    expect(retrieved!.description).toBe("生成每日工作总结");
  });

  it("should record success and failure counts", () => {
    procedural.create({
      name: "test-skill",
      description: "Test",
      steps: ["step1"],
      triggers: ["trigger1"],
      tags: ["test"],
    });

    procedural.recordSuccess("test-skill");
    procedural.recordSuccess("test-skill");
    procedural.recordFailure("test-skill");

    const skill = procedural.getByName("test-skill");
    expect(skill!.success_count).toBe(2);
    expect(skill!.failure_count).toBe(1);
  });
});