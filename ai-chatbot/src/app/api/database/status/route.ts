import { NextResponse } from 'next/server';
import { InitializationService } from '@/services/initialization';
import { DatabaseManager } from '@/lib/database';
import { MigrationManager } from '@/lib/migrations';

export async function GET() {
  try {
    const initService = InitializationService.getInstance();
    const dbManager = DatabaseManager.getInstance();
    const migrationManager = new MigrationManager();

    const status = initService.getStatus();
    const migrationStatus = migrationManager.getMigrationStatus();
    const migrations = migrationManager.listMigrations();

    return NextResponse.json({
      success: true,
      data: {
        ...status,
        migrations: {
          ...migrationStatus,
          list: migrations,
        },
        health: dbManager.isHealthy(),
      },
    });

  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { action } = await request.json();

    const initService = InitializationService.getInstance();

    switch (action) {
      case 'initialize':
        await initService.initialize();
        return NextResponse.json({
          success: true,
          message: 'Database initialized successfully',
        });

      case 'reset':
        await initService.reset();
        return NextResponse.json({
          success: true,
          message: 'Database reset successfully',
        });

      case 'cleanup':
        await initService.cleanup();
        return NextResponse.json({
          success: true,
          message: 'Database cleanup completed',
        });

      default:
        return NextResponse.json(
          {
            success: false,
            error: 'Invalid action. Use: initialize, reset, or cleanup',
          },
          { status: 400 }
        );
    }

  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}