import { NextRequest, NextResponse } from 'next/server';
import { DatabaseManager } from '@/lib/database';
import { ollamaService } from '@/services/ollama';

export interface MetricsResponse {
  overview: {
    totalSessions: number;
    totalMessages: number;
    activeModels: number;
    averageResponseTime: number;
    totalTokensGenerated: number;
  };
  performance: {
    responseTime: {
      average: number;
      median: number;
      p95: number;
      p99: number;
    };
    tokensPerSecond: number;
    requestsPerMinute: number;
  };
  usage: {
    modelUsage: Array<{
      model: string;
      messageCount: number;
      totalTokens: number;
      averageResponseTime: number;
    }>;
    dailyActivity: Array<{
      date: string;
      messageCount: number;
      sessionCount: number;
    }>;
  };
  system: {
    database: {
      size: number;
      healthy: boolean;
      stats: {
        sessions: number;
        messages: number;
        models: number;
        metrics: number;
        preferences: number;
      };
    };
    ollama: {
      available: boolean;
      version: string | null;
      modelCount: number;
      responseTime: number;
    };
  };
}

// GET /api/metrics - Get system metrics and performance data
export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const timeRange = url.searchParams.get('range') || '7d'; // 1h, 24h, 7d, 30d
    const includeSystem = url.searchParams.get('system') !== 'false';

    // Get database instance
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    // Calculate time range
    const now = new Date();
    let startTime: Date;
    
    switch (timeRange) {
      case '1h':
        startTime = new Date(now.getTime() - 60 * 60 * 1000);
        break;
      case '24h':
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '7d':
      default:
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }

    // Get overview metrics
    const overview = await getOverviewMetrics(database, startTime);
    
    // Get performance metrics
    const performance = await getPerformanceMetrics(database, startTime);
    
    // Get usage metrics
    const usage = await getUsageMetrics(database, startTime);
    
    // Get system metrics (if requested)
    const system = includeSystem ? await getSystemMetrics(db) : undefined;

    const response: MetricsResponse = {
      overview,
      performance,
      usage,
      system: system!,
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Metrics API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to retrieve metrics',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

async function getOverviewMetrics(database: any, startTime: Date) {
  // Total sessions and messages (all time)
  const totalStats = database.prepare(`
    SELECT 
      (SELECT COUNT(*) FROM sessions) as totalSessions,
      (SELECT COUNT(*) FROM messages) as totalMessages,
      (SELECT COUNT(*) FROM model_configs WHERE is_active = TRUE) as activeModels
  `).get() as { totalSessions: number; totalMessages: number; activeModels: number };

  // Average response time (within time range)
  const avgResponseTime = database.prepare(`
    SELECT AVG(response_time_ms) as average
    FROM messages 
    WHERE response_time_ms IS NOT NULL 
    AND timestamp >= datetime(?)
  `).get(startTime.toISOString()) as { average: number | null };

  // Total tokens generated (within time range)
  const totalTokens = database.prepare(`
    SELECT SUM(tokens_used) as total
    FROM messages 
    WHERE tokens_used IS NOT NULL 
    AND timestamp >= datetime(?)
  `).get(startTime.toISOString()) as { total: number | null };

  return {
    totalSessions: totalStats.totalSessions,
    totalMessages: totalStats.totalMessages,
    activeModels: totalStats.activeModels,
    averageResponseTime: Math.round(avgResponseTime.average || 0),
    totalTokensGenerated: totalTokens.total || 0,
  };
}

async function getPerformanceMetrics(database: any, startTime: Date) {
  // Get all response times within range
  const responseTimes = database.prepare(`
    SELECT response_time_ms
    FROM messages 
    WHERE response_time_ms IS NOT NULL 
    AND timestamp >= datetime(?)
    ORDER BY response_time_ms ASC
  `).all(startTime.toISOString()) as Array<{ response_time_ms: number }>;

  const times = responseTimes.map(r => r.response_time_ms);
  
  // Calculate percentiles
  const average = times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
  const median = times.length > 0 ? Math.round(getPercentile(times, 50)) : 0;
  const p95 = times.length > 0 ? Math.round(getPercentile(times, 95)) : 0;
  const p99 = times.length > 0 ? Math.round(getPercentile(times, 99)) : 0;

  // Calculate tokens per second and requests per minute
  const timeRangeMs = Date.now() - startTime.getTime();
  const timeRangeMinutes = timeRangeMs / (1000 * 60);

  const totalTokens = database.prepare(`
    SELECT SUM(tokens_used) as total
    FROM messages 
    WHERE tokens_used IS NOT NULL 
    AND timestamp >= datetime(?)
  `).get(startTime.toISOString()) as { total: number | null };

  const totalRequests = database.prepare(`
    SELECT COUNT(*) as total
    FROM messages 
    WHERE timestamp >= datetime(?)
  `).get(startTime.toISOString()) as { total: number };

  const tokensPerSecond = totalTokens.total && average > 0 ? 
    Math.round((totalTokens.total / (average / 1000)) / totalRequests.total) : 0;

  const requestsPerMinute = timeRangeMinutes > 0 ? 
    Math.round(totalRequests.total / timeRangeMinutes) : 0;

  return {
    responseTime: {
      average,
      median,
      p95,
      p99,
    },
    tokensPerSecond,
    requestsPerMinute,
  };
}

async function getUsageMetrics(database: any, startTime: Date) {
  // Model usage statistics
  const modelUsage = database.prepare(`
    SELECT 
      model_used as model,
      COUNT(*) as messageCount,
      SUM(tokens_used) as totalTokens,
      AVG(response_time_ms) as averageResponseTime
    FROM messages 
    WHERE model_used IS NOT NULL 
    AND timestamp >= datetime(?)
    GROUP BY model_used
    ORDER BY messageCount DESC
  `).all(startTime.toISOString()) as Array<{
    model: string;
    messageCount: number;
    totalTokens: number | null;
    averageResponseTime: number | null;
  }>;

  const formattedModelUsage = modelUsage.map(usage => ({
    model: usage.model,
    messageCount: usage.messageCount,
    totalTokens: usage.totalTokens || 0,
    averageResponseTime: Math.round(usage.averageResponseTime || 0),
  }));

  // Daily activity (last 7 days)
  const dailyActivity = database.prepare(`
    SELECT 
      DATE(timestamp) as date,
      COUNT(*) as messageCount,
      COUNT(DISTINCT session_id) as sessionCount
    FROM messages 
    WHERE timestamp >= datetime(?)
    GROUP BY DATE(timestamp)
    ORDER BY date ASC
  `).all(startTime.toISOString()) as Array<{
    date: string;
    messageCount: number;
    sessionCount: number;
  }>;

  return {
    modelUsage: formattedModelUsage,
    dailyActivity,
  };
}

async function getSystemMetrics(db: DatabaseManager) {
  // Database metrics
  const dbStats = db.getStats();
  const isHealthy = db.isHealthy();

  // Ollama metrics
  const ollamaHealth = await ollamaService.getHealthStatus();

  return {
    database: {
      size: dbStats.dbSize,
      healthy: isHealthy,
      stats: {
        sessions: dbStats.sessions,
        messages: dbStats.messages,
        models: dbStats.models,
        metrics: dbStats.metrics,
        preferences: dbStats.preferences,
      },
    },
    ollama: {
      available: ollamaHealth.available,
      version: ollamaHealth.version,
      modelCount: ollamaHealth.modelCount,
      responseTime: ollamaHealth.responseTime,
    },
  };
}

// POST /api/metrics - Record custom metrics
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.type || !body.value) {
      return NextResponse.json(
        { error: 'Metric type and value are required' },
        { status: 400 }
      );
    }

    // Validate metric type
    const allowedTypes = [
      'response_time',
      'tokens_generated', 
      'error_rate',
      'user_action',
      'system_resource',
      'custom'
    ];

    if (!allowedTypes.includes(body.type)) {
      return NextResponse.json(
        { error: `Invalid metric type. Allowed types: ${allowedTypes.join(', ')}` },
        { status: 400 }
      );
    }

    // Get database instance
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    // Insert metric
    const insertMetric = database.prepare(`
      INSERT INTO metrics (timestamp, metric_type, value, metadata)
      VALUES (CURRENT_TIMESTAMP, ?, ?, ?)
    `);

    const metadata = body.metadata ? JSON.stringify(body.metadata) : null;
    insertMetric.run(body.type, body.value, metadata);

    return NextResponse.json({
      success: true,
      message: 'Metric recorded successfully',
    }, { status: 201 });

  } catch (error) {
    console.error('Metrics recording API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to record metric',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

/**
 * Calculate percentile from sorted array
 */
function getPercentile(sortedArray: number[], percentile: number): number {
  if (sortedArray.length === 0) return 0;
  
  const index = (percentile / 100) * (sortedArray.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  
  if (lower === upper) {
    return sortedArray[lower];
  }
  
  const weight = index - lower;
  return sortedArray[lower] * (1 - weight) + sortedArray[upper] * weight;
}

// Handle preflight requests for CORS
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}