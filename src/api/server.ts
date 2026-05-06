import Fastify from "fastify";
import cors from "@fastify/cors";
import { BrainCore } from "../core/BrainCore.js";

export async function createServer(brain: BrainCore) {
  const server = Fastify({ logger: { level: brain.config.logging.level } });

  await server.register(cors, { origin: true });

  // Health check
  server.get("/health", async () => ({
    status: "ok",
    uptime: process.uptime(),
    autonomyLevel: brain.trust.getLevel(),
    trustPoints: brain.trust.getStatus().trustPoints,
    memoryLayers: {
      working: brain.memory.working.keys().length,
      episodic: brain.memory.episodic.getRecent(1).length > 0 ? "active" : "empty",
      semantic: brain.memory.semantic.search("*").length,
      procedural: brain.memory.procedural.listAll().length,
    },
  }));

  // Memory routes
  server.get("/memory/working", async () => brain.memory.working.getAll());

  server.get("/memory/episodic", async (req) => {
    const { source, eventType, since, limit } = req.query as Record<string, string>;
    return brain.memory.episodic.query(
      source,
      eventType,
      since ? parseInt(since) : undefined,
      limit ? parseInt(limit) : 20
    );
  });

  server.get("/memory/semantic/:key", async (req) => {
    const { key } = req.params as { key: string };
    const entry = brain.memory.semantic.get(key);
    return entry ?? { error: "not found" };
  });

  server.get("/memory/semantic", async (req) => {
    const { category, keyword } = req.query as Record<string, string>;
    if (category) return brain.memory.semantic.queryByCategory(category as any);
    if (keyword) return brain.memory.semantic.search(keyword);
    return brain.memory.semantic.search("*");
  });

  server.get("/memory/procedural", async () => brain.memory.procedural.listAll());

  server.get("/memory/procedural/:name", async (req) => {
    const { name } = req.params as { name: string };
    const skill = brain.memory.procedural.getByName(name);
    return skill ?? { error: "not found" };
  });

  // Owner routes (Phase 2 stub)
  server.get("/owner/preferences", async () => ({
    message: "Owner preference model not yet implemented (Phase 2)",
  }));

  // Goal routes (Phase 3 stub)
  server.get("/goals", async () => ({
    message: "Goal generation not yet implemented (Phase 3)",
  }));

  // Reflection routes (Phase 5 stub)
  server.get("/reflection", async () => ({
    message: "Reflection engine not yet implemented (Phase 5)",
  }));

  // Trust status
  server.get("/trust", async () => brain.trust.getStatus());

  // Event injection - allow external events
  server.post("/events", async (req) => {
    const { type, payload } = req.body as { type: string; payload: Record<string, unknown> };
    await brain.eventBus.emit(type, payload);
    return { status: "emitted", type };
  });

  return server;
}