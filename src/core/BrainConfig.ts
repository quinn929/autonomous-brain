import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { parse as yamlParse } from "yaml";
import { BrainConfig, AutonomyLevel } from "./types.js";

export class BrainConfigLoader {
  static load(configPath?: string): BrainConfig {
    const defaults = BrainConfigLoader.loadYaml(
      join(import.meta.dirname ?? ".", "../../config/default.yaml")
    );

    if (configPath && existsSync(configPath)) {
      const overrides = BrainConfigLoader.loadYaml(configPath);
      return BrainConfigLoader.merge(defaults, overrides);
    }

    const envOverrides = BrainConfigLoader.loadFromEnv();
    return BrainConfigLoader.merge(defaults, envOverrides);
  }

  private static loadYaml(filePath: string): Record<string, unknown> {
    const content = readFileSync(filePath, "utf-8");
    return yamlParse(content) as Record<string, unknown>;
  }

  private static loadFromEnv(): Record<string, unknown> {
    const overrides: Record<string, unknown> = {};

    if (process.env.LLM_API_KEY) overrides.llm = { api_key: process.env.LLM_API_KEY };
    if (process.env.LLM_BASE_URL) overrides.llm = { ...overrides.llm as object, base_url: process.env.LLM_BASE_URL };
    if (process.env.LLM_MODEL) overrides.llm = { ...overrides.llm as object, model: process.env.LLM_MODEL };
    if (process.env.FEISHU_APP_ID) overrides.feishu = { app_id: process.env.FEISHU_APP_ID };
    if (process.env.FEISHU_APP_SECRET) overrides.feishu = { ...overrides.feishu as object, app_secret: process.env.FEISHU_APP_SECRET };

    return overrides;
  }

  private static merge(base: Record<string, unknown>, override: Record<string, unknown>): BrainConfig {
    const result = { ...base };
    for (const key of Object.keys(override)) {
      if (typeof override[key] === "object" && !Array.isArray(override[key]) && typeof result[key] === "object") {
        result[key] = BrainConfigLoader.merge(result[key] as Record<string, unknown>, override[key] as Record<string, unknown>);
      } else {
        result[key] = override[key];
      }
    }
    return result as unknown as BrainConfig;
  }
}

export class TrustManager {
  private level: AutonomyLevel;
  private trustPoints: number;
  private thresholds: Record<string, number>;
  private failurePenalty: number;
  private demotionOnFailure: boolean;

  constructor(config: BrainConfig) {
    this.level = config.trust.initial_level;
    this.trustPoints = 0;
    this.thresholds = config.trust.advancement_thresholds;
    this.failurePenalty = config.trust.failure_penalty;
    this.demotionOnFailure = config.trust.demotion_on_failure;
  }

  getLevel(): AutonomyLevel {
    return this.level;
  }

  recordSuccess(): AutonomyLevel {
    this.trustPoints += 1;
    return this.checkAdvancement();
  }

  recordFailure(): AutonomyLevel {
    this.trustPoints -= this.failurePenalty;
    if (this.trustPoints < 0) this.trustPoints = 0;
    if (this.demotionOnFailure) return this.checkDemotion();
    return this.level;
  }

  private checkAdvancement(): AutonomyLevel {
    const nextLevel = (this.level + 1) as AutonomyLevel;
    if (nextLevel > 3) return this.level;

    const thresholdKey = `level_${nextLevel}`;
    const threshold = this.thresholds[thresholdKey];
    if (threshold && this.trustPoints >= threshold) {
      this.level = nextLevel;
      console.info(`Autonomy advanced to Level ${this.level} (${this.trustPoints} trust points)`);
    }
    return this.level;
  }

  private checkDemotion(): AutonomyLevel {
    const prevLevel = (this.level - 1) as AutonomyLevel;
    if (prevLevel < 0) return this.level;

    const thresholdKey = `level_${this.level}`;
    const threshold = this.thresholds[thresholdKey];
    if (threshold && this.trustPoints < threshold * 0.5) {
      this.level = prevLevel;
      console.info(`Autonomy demoted to Level ${this.level} (${this.trustPoints} trust points)`);
    }
    return this.level;
  }

  canAct(requiredLevel: AutonomyLevel): boolean {
    return this.level >= requiredLevel;
  }

  getStatus(): { level: AutonomyLevel; trustPoints: number; nextThreshold: number | null } {
    const nextLevel = Math.min(this.level + 1, 3) as AutonomyLevel;
    const thresholdKey = `level_${nextLevel}`;
    const nextThreshold = this.thresholds[thresholdKey] ?? null;
    return { level: this.level, trustPoints: this.trustPoints, nextThreshold };
  }
}