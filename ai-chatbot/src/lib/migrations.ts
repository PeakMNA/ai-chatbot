import { DatabaseManager } from './database';

export interface Migration {
  version: number;
  description: string;
  up: (db: any) => void;
  down: (db: any) => void;
}

export class MigrationManager {
  private dbManager: DatabaseManager;
  private migrations: Migration[] = [];

  constructor() {
    this.dbManager = DatabaseManager.getInstance();
    this.loadMigrations();
  }

  private loadMigrations(): void {
    // Migration 1: Initial schema (already handled by DatabaseManager)
    this.migrations.push({
      version: 1,
      description: 'Initial schema creation',
      up: () => {
        // Schema is created in DatabaseManager.initializeSchema()
      },
      down: (db) => {
        db.exec(`
          DROP TABLE IF EXISTS preferences;
          DROP TABLE IF EXISTS metrics;
          DROP TABLE IF EXISTS model_configs;
          DROP TABLE IF EXISTS messages;
          DROP TABLE IF EXISTS sessions;
        `);
      },
    });

    // Migration 2: Add session metadata support
    this.migrations.push({
      version: 2,
      description: 'Add enhanced session metadata',
      up: (db) => {
        // Check if column already exists
        const tableInfo = db.prepare("PRAGMA table_info(sessions)").all();
        const hasMetadata = tableInfo.some((col: any) => col.name === 'metadata');
        
        if (!hasMetadata) {
          db.exec('ALTER TABLE sessions ADD COLUMN metadata JSON');
        }
      },
      down: (db) => {
        // SQLite doesn't support DROP COLUMN, so we'd need to recreate the table
        // For now, just leave the column
      },
    });

    // Migration 3: Add performance indexes
    this.migrations.push({
      version: 3,
      description: 'Add performance optimization indexes',
      up: (db) => {
        db.exec(`
          CREATE INDEX IF NOT EXISTS idx_messages_role ON messages(role);
          CREATE INDEX IF NOT EXISTS idx_messages_model ON messages(model_used);
          CREATE INDEX IF NOT EXISTS idx_sessions_title ON sessions(title);
          CREATE INDEX IF NOT EXISTS idx_preferences_updated ON preferences(updated_at);
        `);
      },
      down: (db) => {
        db.exec(`
          DROP INDEX IF EXISTS idx_messages_role;
          DROP INDEX IF EXISTS idx_messages_model;
          DROP INDEX IF EXISTS idx_sessions_title;
          DROP INDEX IF EXISTS idx_preferences_updated;
        `);
      },
    });

    // Migration 4: Add model performance tracking
    this.migrations.push({
      version: 4,
      description: 'Enhanced model performance tracking',
      up: (db) => {
        const tableInfo = db.prepare("PRAGMA table_info(model_configs)").all();
        const columns = tableInfo.map((col: any) => col.name);
        
        if (!columns.includes('average_response_time')) {
          db.exec(`
            ALTER TABLE model_configs ADD COLUMN average_response_time REAL DEFAULT 0;
            ALTER TABLE model_configs ADD COLUMN total_requests INTEGER DEFAULT 0;
            ALTER TABLE model_configs ADD COLUMN error_count INTEGER DEFAULT 0;
          `);
        }
      },
      down: (db) => {
        // SQLite doesn't support DROP COLUMN easily
      },
    });
  }

  public async runMigrations(): Promise<void> {
    const db = this.dbManager.getDatabase();
    const currentVersion = this.dbManager.getCurrentVersion();

    console.log(`Current database version: ${currentVersion}`);

    const pendingMigrations = this.migrations.filter(
      (migration) => migration.version > currentVersion
    );

    if (pendingMigrations.length === 0) {
      console.log('No pending migrations');
      return;
    }

    console.log(`Running ${pendingMigrations.length} migrations...`);

    const transaction = db.transaction(() => {
      for (const migration of pendingMigrations) {
        console.log(`Running migration ${migration.version}: ${migration.description}`);
        
        try {
          migration.up(db);
          this.dbManager.setVersion(migration.version);
          console.log(`Migration ${migration.version} completed successfully`);
        } catch (error) {
          console.error(`Migration ${migration.version} failed:`, error);
          throw error;
        }
      }
    });

    transaction();
    console.log('All migrations completed successfully');
  }

  public async rollbackMigration(targetVersion: number): Promise<void> {
    const db = this.dbManager.getDatabase();
    const currentVersion = this.dbManager.getCurrentVersion();

    if (targetVersion >= currentVersion) {
      console.log('Target version is not lower than current version');
      return;
    }

    const migrationsToRollback = this.migrations
      .filter((migration) => migration.version > targetVersion && migration.version <= currentVersion)
      .sort((a, b) => b.version - a.version); // Rollback in reverse order

    console.log(`Rolling back ${migrationsToRollback.length} migrations...`);

    const transaction = db.transaction(() => {
      for (const migration of migrationsToRollback) {
        console.log(`Rolling back migration ${migration.version}: ${migration.description}`);
        
        try {
          migration.down(db);
          console.log(`Migration ${migration.version} rolled back successfully`);
        } catch (error) {
          console.error(`Migration ${migration.version} rollback failed:`, error);
          throw error;
        }
      }
      
      this.dbManager.setVersion(targetVersion);
    });

    transaction();
    console.log(`Rollback completed. Database version: ${targetVersion}`);
  }

  public getMigrationStatus(): {
    currentVersion: number;
    latestVersion: number;
    pendingMigrations: number;
  } {
    const currentVersion = this.dbManager.getCurrentVersion();
    const latestVersion = Math.max(...this.migrations.map(m => m.version));
    const pendingMigrations = this.migrations.filter(m => m.version > currentVersion).length;

    return {
      currentVersion,
      latestVersion,
      pendingMigrations,
    };
  }

  public listMigrations(): Array<{
    version: number;
    description: string;
    applied: boolean;
  }> {
    const currentVersion = this.dbManager.getCurrentVersion();
    
    return this.migrations.map(migration => ({
      version: migration.version,
      description: migration.description,
      applied: migration.version <= currentVersion,
    }));
  }
}