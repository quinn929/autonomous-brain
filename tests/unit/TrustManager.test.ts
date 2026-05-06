import { describe, it, expect } from "vitest";
import { TrustManager } from "@/core/BrainConfig";
import { BrainConfig, AutonomyLevel } from "@/core/types";

function createConfig(level: AutonomyLevel = 0): BrainConfig {
  return {
    brain: { heartbeat_interval: 300000, autonomy_level: level },
    llm: { api_key: "", base_url: "", model: "" },
    memory: {
      data_dir: "/tmp", memory_dir: "/tmp",
      working_memory_ttl: 3600000, working_memory_max: 100,
      episodic_retention_days: 90, semantic_retention_days: 365,
      procedural_retention_days: 0,
    },
    feishu: { app_id: "", app_secret: "" },
    trust: {
      initial_level: level,
      advancement_thresholds: { level_1: 50, level_2: 100, level_3: 200 },
      demotion_on_failure: true,
      failure_penalty: 5,
    },
    logging: { level: "info", format: "json" },
    server: { port: 3000, host: "0.0.0.0" },
  };
}

describe("TrustManager", () => {
  it("should start at initial level", () => {
    const trust = new TrustManager(createConfig(0));
    expect(trust.getLevel()).toBe(0);
  });

  it("should not advance until threshold met", () => {
    const trust = new TrustManager(createConfig(0));
    for (let i = 0; i < 49; i++) trust.recordSuccess();
    expect(trust.getLevel()).toBe(0);
  });

  it("should advance when threshold met", () => {
    const trust = new TrustManager(createConfig(0));
    for (let i = 0; i < 50; i++) trust.recordSuccess();
    expect(trust.getLevel()).toBe(1);
  });

  it("should demote on repeated failures", () => {
    const trust = new TrustManager(createConfig(1));
    expect(trust.getLevel()).toBe(1);
    for (let i = 0; i < 15; i++) trust.recordFailure();
    expect(trust.getLevel()).toBe(0);
  });

  it("should check if action is allowed at current level", () => {
    const trust = new TrustManager(createConfig(1));
    expect(trust.canAct(0)).toBe(true);
    expect(trust.canAct(1)).toBe(true);
    expect(trust.canAct(2)).toBe(false);
  });

  it("should report status correctly", () => {
    const trust = new TrustManager(createConfig(0));
    trust.recordSuccess();
    const status = trust.getStatus();
    expect(status.level).toBe(0);
    expect(status.trustPoints).toBe(1);
    expect(status.nextThreshold).toBe(50);
  });
});