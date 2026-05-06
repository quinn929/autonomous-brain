import { join } from "path";
import { Database } from "../storage/Database.js";
import { MarkdownStore } from "../storage/MarkdownStore.js";
import { MemoryManager } from "../memory/MemoryManager.js";
import { EventBus } from "./EventBus.js";
import { BrainConfigLoader, TrustManager } from "./BrainConfig.js";
import { BrainConfig } from "./types.js";
import cron from "node-cron";

export class BrainCore {
  config: BrainConfig;
  db: Database;
  md: MarkdownStore;
  memory: MemoryManager;
  eventBus: EventBus;
  trust: TrustManager;
  private running: boolean = false;
  private heartbeatTask: cron.ScheduledTask | null = null;

  constructor() {
    const configPath = process.env.BRAIN_CONFIG;
    this.config = BrainConfigLoader.load(configPath);

    const dataDir = this.config.memory.data_dir;
    const memoryDir = this.config.memory.memory_dir;

    this.db = new Database(dataDir, this.getMigrationDir());
    this.md = new MarkdownStore(memoryDir);
    this.memory = new MemoryManager(this.db, this.md, this.config);
    this.eventBus = new EventBus();
    this.trust = new TrustManager(this.config);
  }

  private getMigrationDir(): string {
    // In development: src/storage/migrations
    // In production (Docker): dist/storage/migrations
    return import.meta.dirname
      ? join(import.meta.dirname, "../storage/migrations")
      : join(process.cwd(), "dist/storage/migrations");
  }

  async start(): Promise<void> {
    console.info("Initializing Autonomous Brain...");
    await this.db.init();
    console.info("Database initialized, migrations applied");

    this.registerEventHandlers();
    this.startHeartbeat();
    this.running = true;
    console.info(`Brain started. Autonomy Level: ${this.trust.getLevel()}. Heartbeat: every ${this.config.brain.heartbeat_interval / 1000}s`);
  }

  private registerEventHandlers(): void {
    this.eventBus.on("observation", async (event) => {
      this.memory.episodic.store({
        timestamp: event.timestamp,
        source: event.payload.source as string ?? "unknown",
        event_type: "observation",
        content: JSON.stringify(event.payload),
        metadata: event.payload,
      });
    });

    this.eventBus.on("owner_action", async (event) => {
      this.memory.episodic.store({
        timestamp: event.timestamp,
        source: event.payload.source as string ?? "unknown",
        event_type: "owner_action",
        content: JSON.stringify(event.payload),
        metadata: event.payload,
      });
    });

    this.eventBus.on("goal_created", async (event) => {
      this.memory.episodic.store({
        timestamp: event.timestamp,
        source: "goal_generator",
        event_type: "goal_created",
        content: JSON.stringify(event.payload),
        metadata: event.payload,
      });
    });
  }

  private startHeartbeat(): void {
    const intervalSeconds = Math.max(60, this.config.brain.heartbeat_interval / 1000);
    const cronExpr = `*/${Math.floor(intervalSeconds / 60)} * * * *`;

    this.heartbeatTask = cron.schedule(cronExpr, async () => {
      await this.tick();
    });
  }

  async tick(): Promise<void> {
    console.info(`Brain tick at ${new Date().toISOString()}. Autonomy: Level ${this.trust.getLevel()}`);

    this.eventBus.emit("heartbeat", { timestamp: Date.now(), level: this.trust.getLevel() });

    // Phase 1: just observe and store - autonomous behavior comes in Phase 3+
  }

  stop(): void {
    this.running = false;
    this.heartbeatTask?.stop();
    this.db.close();
    console.info("Brain stopped.");
  }

  isRunning(): boolean {
    return this.running;
  }
}