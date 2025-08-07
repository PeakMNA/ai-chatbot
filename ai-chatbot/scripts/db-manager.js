#!/usr/bin/env node

// Database management CLI tool
const { program } = require('commander');
const { DatabaseManager } = require('../src/lib/database.ts');
const { MigrationManager } = require('../src/lib/migrations.ts');
const { InitializationService } = require('../src/services/initialization.ts');

program
  .name('db-manager')
  .description('AI Chatbot Database Management Tool')
  .version('1.0.0');

// Status command
program
  .command('status')
  .description('Show database status and statistics')
  .action(async () => {
    try {
      const dbManager = DatabaseManager.getInstance();
      const migrationManager = new MigrationManager();
      
      console.log('📊 Database Status\n');
      
      // Health check
      const healthy = dbManager.isHealthy();
      console.log(`Health: ${healthy ? '✅ Healthy' : '❌ Unhealthy'}`);
      
      // Version info
      const currentVersion = dbManager.getCurrentVersion();
      const migrationStatus = migrationManager.getMigrationStatus();
      console.log(`Version: ${currentVersion} (latest: ${migrationStatus.latestVersion})`);
      
      if (migrationStatus.pendingMigrations > 0) {
        console.log(`Pending Migrations: ${migrationStatus.pendingMigrations}`);
      }
      
      // Statistics
      const stats = dbManager.getStats();
      console.log('\nStatistics:');
      console.log(`  Sessions: ${stats.sessions}`);
      console.log(`  Messages: ${stats.messages}`);
      console.log(`  Models: ${stats.models}`);
      console.log(`  Metrics: ${stats.metrics}`);
      console.log(`  Preferences: ${stats.preferences}`);
      console.log(`  DB Size: ${(stats.dbSize / 1024).toFixed(2)} KB`);
      
    } catch (error) {
      console.error('❌ Error:', error.message);
      process.exit(1);
    }
  });

// Migration commands
program
  .command('migrate')
  .description('Run pending database migrations')
  .action(async () => {
    try {
      const migrationManager = new MigrationManager();
      await migrationManager.runMigrations();
    } catch (error) {
      console.error('❌ Migration failed:', error.message);
      process.exit(1);
    }
  });

program
  .command('rollback')
  .description('Rollback to a specific migration version')
  .argument('<version>', 'Target version number')
  .action(async (version) => {
    try {
      const migrationManager = new MigrationManager();
      await migrationManager.rollbackMigration(parseInt(version));
    } catch (error) {
      console.error('❌ Rollback failed:', error.message);
      process.exit(1);
    }
  });

program
  .command('migrations')
  .description('List all migrations and their status')
  .action(async () => {
    try {
      const migrationManager = new MigrationManager();
      const migrations = migrationManager.listMigrations();
      
      console.log('📋 Migration Status\n');
      migrations.forEach(migration => {
        const status = migration.applied ? '✅' : '⏳';
        console.log(`${status} v${migration.version}: ${migration.description}`);
      });
    } catch (error) {
      console.error('❌ Error:', error.message);
      process.exit(1);
    }
  });

// Initialization commands
program
  .command('init')
  .description('Initialize database with schema and default data')
  .action(async () => {
    try {
      const initService = InitializationService.getInstance();
      await initService.initialize();
      console.log('✅ Database initialized successfully');
    } catch (error) {
      console.error('❌ Initialization failed:', error.message);
      process.exit(1);
    }
  });

program
  .command('reset')
  .description('Reset database (WARNING: This will delete all data)')
  .option('--confirm', 'Confirm the reset operation')
  .action(async (options) => {
    if (!options.confirm) {
      console.log('❌ Please use --confirm flag to confirm database reset');
      console.log('⚠️  WARNING: This will delete ALL data!');
      process.exit(1);
    }
    
    try {
      const initService = InitializationService.getInstance();
      await initService.reset();
      console.log('✅ Database reset successfully');
    } catch (error) {
      console.error('❌ Reset failed:', error.message);
      process.exit(1);
    }
  });

program
  .command('cleanup')
  .description('Clean up old data and optimize database')
  .action(async () => {
    try {
      const initService = InitializationService.getInstance();
      await initService.cleanup();
      console.log('✅ Database cleanup completed');
    } catch (error) {
      console.error('❌ Cleanup failed:', error.message);
      process.exit(1);
    }
  });

// Backup and restore (placeholder for future implementation)
program
  .command('backup')
  .description('Create database backup')
  .argument('<filename>', 'Backup filename')
  .action((filename) => {
    console.log('📦 Backup functionality coming soon...');
    console.log(`Would backup to: ${filename}`);
  });

program
  .command('restore')
  .description('Restore database from backup')
  .argument('<filename>', 'Backup filename')
  .action((filename) => {
    console.log('📦 Restore functionality coming soon...');
    console.log(`Would restore from: ${filename}`);
  });

program.parse();