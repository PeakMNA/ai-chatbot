import Database from 'better-sqlite3';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';

export class DatabaseManager {
  private static instance: DatabaseManager;
  private db: Database.Database;

  private constructor() {
    const dbPath = this.getDatabasePath();
    this.ensureDataDirectory(dbPath);
    this.db = new Database(dbPath);
    this.configurePragmas();
    this.initializeSchema();
  }

  public static getInstance(): DatabaseManager {
    if (!DatabaseManager.instance) {
      DatabaseManager.instance = new DatabaseManager();
    }
    return DatabaseManager.instance;
  }

  private getDatabasePath(): string {
    const dataDir = process.env.DATABASE_PATH || join(process.cwd(), 'data');
    return join(dataDir, 'chatbot.db');
  }

  private ensureDataDirectory(dbPath: string): void {
    const dataDir = join(dbPath, '..');
    if (!existsSync(dataDir)) {
      mkdirSync(dataDir, { recursive: true });
    }
  }

  private configurePragmas(): void {
    // Performance optimizations
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.db.pragma('cache_size = -64000'); // 64MB cache
    this.db.pragma('temp_store = MEMORY');
    this.db.pragma('foreign_keys = ON');
  }

  private initializeSchema(): void {
    const schema = `
      -- Chat Sessions Table
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        metadata JSON
      );

      -- Messages Table
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        role TEXT CHECK(role IN ('user', 'assistant', 'system')) NOT NULL,
        content TEXT NOT NULL,
        image_urls JSON,
        model_used TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        tokens_used INTEGER,
        response_time_ms INTEGER,
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
      );

      -- Models Configuration Table
      CREATE TABLE IF NOT EXISTS model_configs (
        name TEXT PRIMARY KEY,
        parameters JSON,
        is_active BOOLEAN DEFAULT FALSE,
        last_used DATETIME,
        total_tokens_used INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- Performance Metrics Table
      CREATE TABLE IF NOT EXISTS metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        metric_type TEXT NOT NULL,
        value REAL NOT NULL,
        metadata JSON
      );

      -- User Preferences Table
      CREATE TABLE IF NOT EXISTS preferences (
        key TEXT PRIMARY KEY,
        value JSON NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- Indexes for performance
      CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);
      CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp);
      CREATE INDEX IF NOT EXISTS idx_sessions_updated ON sessions(updated_at);
      CREATE INDEX IF NOT EXISTS idx_metrics_type_timestamp ON metrics(metric_type, timestamp);
      CREATE INDEX IF NOT EXISTS idx_model_configs_active ON model_configs(is_active);

      -- Triggers for updated_at timestamps
      CREATE TRIGGER IF NOT EXISTS update_sessions_timestamp 
      AFTER UPDATE ON sessions
      BEGIN
        UPDATE sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
      END;

      CREATE TRIGGER IF NOT EXISTS update_model_configs_timestamp 
      AFTER UPDATE ON model_configs
      BEGIN
        UPDATE model_configs SET updated_at = CURRENT_TIMESTAMP WHERE name = NEW.name;
      END;
    `;

    this.db.exec(schema);
  }

  public getDatabase(): Database.Database {
    return this.db;
  }

  public close(): void {
    this.db.close();
  }

  public beginTransaction(): Database.Transaction {
    return this.db.transaction(() => {});
  }

  // Health check method
  public isHealthy(): boolean {
    try {
      this.db.prepare('SELECT 1').get();
      return true;
    } catch {
      return false;
    }
  }

  // Migration support
  public getCurrentVersion(): number {
    try {
      const result = this.db.prepare('PRAGMA user_version').get() as { user_version: number };
      return result.user_version;
    } catch {
      return 0;
    }
  }

  public setVersion(version: number): void {
    this.db.pragma(`user_version = ${version}`);
  }

  // Database statistics
  public getStats(): {
    sessions: number;
    messages: number;
    models: number;
    metrics: number;
    preferences: number;
    dbSize: number;
  } {
    const stats = {
      sessions: this.db.prepare('SELECT COUNT(*) as count FROM sessions').get() as { count: number },
      messages: this.db.prepare('SELECT COUNT(*) as count FROM messages').get() as { count: number },
      models: this.db.prepare('SELECT COUNT(*) as count FROM model_configs').get() as { count: number },
      metrics: this.db.prepare('SELECT COUNT(*) as count FROM metrics').get() as { count: number },
      preferences: this.db.prepare('SELECT COUNT(*) as count FROM preferences').get() as { count: number },
    };

    const dbSizeResult = this.db.prepare('PRAGMA page_count').get() as { page_count: number };
    const pageSizeResult = this.db.prepare('PRAGMA page_size').get() as { page_size: number };
    const dbSize = dbSizeResult.page_count * pageSizeResult.page_size;

    return {
      sessions: stats.sessions.count,
      messages: stats.messages.count,
      models: stats.models.count,
      metrics: stats.metrics.count,
      preferences: stats.preferences.count,
      dbSize,
    };
  }
}