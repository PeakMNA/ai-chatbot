import { NextResponse } from 'next/server';
import { getDatabaseHealth, ensureDatabaseInitialized } from '@/services/initialization';

export async function GET() {
  try {
    // Ensure database is initialized
    await ensureDatabaseInitialized();
    
    // Get database health status
    const dbHealth = getDatabaseHealth();
    
    const healthData = {
      status: dbHealth.healthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      version: '0.1.0',
      service: 'ai-chatbot-ollama',
      database: {
        status: dbHealth.healthy ? 'connected' : 'disconnected',
        stats: dbHealth.stats,
        error: dbHealth.error,
      },
      environment: {
        nodeEnv: process.env.NODE_ENV || 'development',
        databasePath: process.env.DATABASE_PATH || './data/chatbot.db',
        ollamaHost: process.env.OLLAMA_HOST || 'http://localhost:11434',
      },
    };

    const statusCode = dbHealth.healthy ? 200 : 503;
    
    return NextResponse.json(healthData, { status: statusCode });
    
  } catch (error) {
    return NextResponse.json(
      {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        version: '0.1.0',
        service: 'ai-chatbot-ollama',
        error: error instanceof Error ? error.message : 'Unknown error',
        database: {
          status: 'error',
          error: 'Database initialization failed',
        },
      },
      { status: 503 }
    );
  }
}