import { DatabaseManager } from '@/lib/database';
import { MigrationManager } from '@/lib/migrations';
import { PreferencesRepository } from './database';

export class InitializationService {
  private static instance: InitializationService;
  private initialized = false;

  private constructor() {}

  public static getInstance(): InitializationService {
    if (!InitializationService.instance) {
      InitializationService.instance = new InitializationService();
    }
    return InitializationService.instance;
  }

  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    console.log('Initializing AI Chatbot database...');

    try {
      // 1. Initialize database connection and schema
      const dbManager = DatabaseManager.getInstance();
      console.log('Database connection established');

      // 2. Run migrations
      const migrationManager = new MigrationManager();
      await migrationManager.runMigrations();

      // 3. Initialize default preferences
      const preferencesRepo = new PreferencesRepository();
      preferencesRepo.initializeDefaults();
      console.log('Default preferences initialized');

      // 4. Seed initial data if needed
      await this.seedInitialData();

      // 5. Verify database health
      if (!dbManager.isHealthy()) {
        throw new Error('Database health check failed');
      }

      console.log('Database initialization completed successfully');
      this.initialized = true;

    } catch (error) {
      console.error('Database initialization failed:', error);
      throw error;
    }
  }

  private async seedInitialData(): Promise<void> {
    // Add any initial data seeding here
    // For example, default model configurations, sample preferences, etc.
    
    console.log('Seeding initial data...');

    // Could add default model configurations here
    // Could add sample chat session for demo purposes
    // Could add default metrics configurations

    console.log('Initial data seeding completed');
  }

  public async reset(): Promise<void> {
    console.log('Resetting database...');

    const dbManager = DatabaseManager.getInstance();
    const db = dbManager.getDatabase();

    // Clear all data
    const transaction = db.transaction(() => {
      db.exec(`
        DELETE FROM preferences;
        DELETE FROM metrics;
        DELETE FROM model_configs;
        DELETE FROM messages;
        DELETE FROM sessions;
      `);
      
      // Reset version to 0
      dbManager.setVersion(0);
    });

    transaction();

    // Re-initialize
    this.initialized = false;
    await this.initialize();

    console.log('Database reset completed');
  }

  public getStatus(): {
    initialized: boolean;
    databaseStats: any;
    migrationStatus: any;
  } {
    const dbManager = DatabaseManager.getInstance();
    const migrationManager = new MigrationManager();

    return {
      initialized: this.initialized,
      databaseStats: this.initialized ? dbManager.getStats() : null,
      migrationStatus: migrationManager.getMigrationStatus(),
    };
  }

  public async cleanup(): Promise<void> {
    console.log('Performing database cleanup...');

    if (!this.initialized) {
      return;
    }

    try {
      // Clean old metrics (older than 7 days)
      const { MetricsRepository } = await import('./database');
      const metricsRepo = new MetricsRepository();
      const deletedMetrics = metricsRepo.cleanOldMetrics();
      console.log(`Cleaned ${deletedMetrics} old metrics records`);

      // Could add more cleanup operations here:
      // - Clean old temporary files
      // - Compress old chat sessions
      // - Remove expired data

      console.log('Database cleanup completed');

    } catch (error) {
      console.error('Database cleanup failed:', error);
      throw error;
    }
  }

  public close(): void {
    if (this.initialized) {
      const dbManager = DatabaseManager.getInstance();
      dbManager.close();
      this.initialized = false;
      console.log('Database connection closed');
    }
  }
}

// Utility function for Next.js API routes to ensure database is initialized
export async function ensureDatabaseInitialized(): Promise<void> {
  const initService = InitializationService.getInstance();
  await initService.initialize();
}

// Helper function to get database statistics for health checks
export function getDatabaseHealth(): {
  healthy: boolean;
  stats?: any;
  error?: string;
} {
  try {
    const dbManager = DatabaseManager.getInstance();
    const healthy = dbManager.isHealthy();
    
    if (healthy) {
      return {
        healthy: true,
        stats: dbManager.getStats(),
      };
    } else {
      return {
        healthy: false,
        error: 'Database health check failed',
      };
    }
  } catch (error) {
    return {
      healthy: false,
      error: error instanceof Error ? error.message : 'Unknown database error',
    };
  }
}