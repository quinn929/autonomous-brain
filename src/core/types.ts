export type AutonomyLevel = 0 | 1 | 2 | 3;

export interface BrainConfig {
  brain: {
    heartbeat_interval: number;
    autonomy_level: AutonomyLevel;
  };
  llm: {
    api_key: string;
    base_url: string;
    model: string;
  };
  memory: {
    data_dir: string;
    memory_dir: string;
    working_memory_ttl: number;
    working_memory_max: number;
    episodic_retention_days: number;
    semantic_retention_days: number;
    procedural_retention_days: number;
  };
  feishu: {
    app_id: string;
    app_secret: string;
  };
  trust: {
    initial_level: AutonomyLevel;
    advancement_thresholds: Record<string, number>;
    demotion_on_failure: boolean;
    failure_penalty: number;
  };
  logging: {
    level: string;
    format: string;
  };
  server: {
    port: number;
    host: string;
  };
}

export interface EpisodicEntry {
  id: string;
  timestamp: number;
  source: string;
  event_type: EventType;
  content: string;
  metadata: Record<string, unknown>;
}

export type EventType =
  | "observation"
  | "owner_action"
  | "agent_action"
  | "goal_created"
  | "goal_executed"
  | "goal_reflected"
  | "owner_correction"
  | "system";

export interface SemanticEntry {
  id: string;
  key: string;
  value: string;
  category: SemanticCategory;
  confidence: number;
  source: string;
  created_at: number;
  updated_at: number;
}

export type SemanticCategory =
  | "owner_preference"
  | "domain_knowledge"
  | "rule"
  | "context";

export interface ProceduralEntry {
  id: string;
  name: string;
  description: string;
  steps: string[];
  triggers: string[];
  tags: string[];
  version: number;
  created_at: number;
  updated_at: number;
  success_count: number;
  failure_count: number;
}

export interface Goal {
  id: string;
  source: GoalSource;
  description: string;
  priority: number;
  confidence: number;
  status: GoalStatus;
  autonomy_requirement: AutonomyLevel;
  owner_alignment: number;
  created_at: number;
  deadline: number | null;
  context_snapshot: Record<string, unknown>;
  outcome: GoalOutcome | null;
}

export type GoalSource = "inferred" | "maintenance" | "learning" | "owner_request" | "reflection";

export type GoalStatus = "candidate" | "approved" | "executing" | "completed" | "failed" | "discarded";

export interface GoalOutcome {
  success: boolean;
  result: string;
  lessons: string[];
  timestamp: number;
}

export interface OwnerPreference {
  id: string;
  category: PreferenceCategory;
  statement: string;
  confidence: number;
  evidence_count: number;
  last_observed: number;
  created_at: number;
  verified: boolean;
}

export type PreferenceCategory =
  | "communication_style"
  | "work_pattern"
  | "priority"
  | "topic_interest"
  | "decision_pattern"
  | "correction";

export interface MotivationDecision {
  action: "act_now" | "ask_owner" | "defer" | "discard";
  reasoning: string;
  risk_level: "low" | "medium" | "high";
  autonomy_required: AutonomyLevel;
  current_autonomy: AutonomyLevel;
}

export interface BrainEvent {
  type: string;
  payload: Record<string, unknown>;
  timestamp: number;
}

export interface ReflectionResult {
  period_start: number;
  period_end: number;
  goals_reviewed: number;
  successes: number;
  failures: number;
  patterns: string[];
  skill_updates: SkillUpdate[];
  confidence_adjustments: Record<string, number>;
}

export interface SkillUpdate {
  skill_name: string;
  action: "create" | "update" | "deprecate" | "archive";
  reason: string;
}