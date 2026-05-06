import initSqlJs, { Database as SqlJsDatabase, BindParams } from "sql.js";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";

const MIGRATION_ORDER = ["001_initial.sql", "002_owner_model.sql", "003_goals.sql"];

export class Database {
  private db: SqlJsDatabase | null = null;
  private dbPath: string;
  private migrationDir: string;
  private schemaVersionPath: string;

  constructor(dataDir: string, migrationDir: string) {
    this.dbPath = join(dataDir, "brain.db");
    this.migrationDir = migrationDir;
    this.schemaVersionPath = join(dataDir, "schema_version.json");
  }

  async init(): Promise<void> {
    const SQL = await initSqlJs();

    if (existsSync(this.dbPath)) {
      const fileBuffer = readFileSync(this.dbPath);
      this.db = new SQL.Database(fileBuffer);
    } else {
      this.db = new SQL.Database();
    }

    await this.runMigrations();
    this.save();
  }

  async runMigrations(): Promise<void> {
    const applied = this.getAppliedVersions();

    for (const migrationFile of MIGRATION_ORDER) {
      const version = parseInt(migrationFile.split("_")[0]);
      if (applied.includes(version)) continue;

      const sql = readFileSync(join(this.migrationDir, migrationFile), "utf-8");
      try {
        this.db!.run(sql);
        applied.push(version);
        console.info(`Migration ${migrationFile} applied successfully`);
      } catch (err) {
        console.error(`Migration ${migrationFile} failed:`, err);
        throw err;
      }
    }

    this.saveAppliedVersions(applied);
  }

  private getAppliedVersions(): number[] {
    if (existsSync(this.schemaVersionPath)) {
      return JSON.parse(readFileSync(this.schemaVersionPath, "utf-8"));
    }

    try {
      const result = this.query("SELECT version FROM schema_version ORDER BY version");
      return result.map((row) => row.version as number);
    } catch {
      return [];
    }
  }

  private saveAppliedVersions(versions: number[]): void {
    writeFileSync(this.schemaVersionPath, JSON.stringify(versions));
  }

  private toBindParams(params?: Record<string, unknown>): BindParams | undefined {
    if (!params) return undefined;
    // sql.js bind keys must match SQL prefix format (:param for :param)
    const result: Record<string, string | number | null | Uint8Array> = {};
    for (const [key, value] of Object.entries(params)) {
      const bindKey = `:${key}`;
      if (value === undefined) {
        result[bindKey] = null;
      } else if (typeof value === "string" || typeof value === "number" || value === null || value instanceof Uint8Array) {
        result[bindKey] = value as string | number | null | Uint8Array;
      } else {
        result[bindKey] = String(value);
      }
    }
    return result as BindParams;
  }

  run(sql: string, params?: Record<string, unknown>): void {
    this.db!.run(sql, this.toBindParams(params));
    this.save();
  }

  query(sql: string, params?: Record<string, unknown>): Record<string, unknown>[] {
    const stmt = this.db!.prepare(sql);
    const bindParams = this.toBindParams(params);
    if (bindParams) stmt.bind(bindParams);

    const results: Record<string, unknown>[] = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  }

  queryOne(sql: string, params?: Record<string, unknown>): Record<string, unknown> | null {
    const results = this.query(sql, params);
    return results.length > 0 ? results[0] : null;
  }

  save(): void {
    if (!this.db) return;
    const data = this.db.export();
    const buffer = Buffer.from(data);
    const dir = join(this.dbPath, "..");
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(this.dbPath, buffer);
  }

  close(): void {
    this.save();
    this.db?.close();
    this.db = null;
  }
}