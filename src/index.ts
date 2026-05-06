import { BrainCore } from "./core/BrainCore.js";
import { createServer } from "./api/server.js";
import { join } from "path";

async function main() {
  const brain = new BrainCore();
  await brain.start();

  const server = await createServer(brain);
  const { port, host } = brain.config.server;

  try {
    await server.listen({ port, host });
    console.info(`Brain HTTP server listening on ${host}:${port}`);
  } catch (err) {
    console.error("Failed to start server:", err);
    brain.stop();
    process.exit(1);
  }

  const shutdown = async () => {
    console.info("Shutting down...");
    await server.close();
    brain.stop();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Brain failed to start:", err);
  process.exit(1);
});