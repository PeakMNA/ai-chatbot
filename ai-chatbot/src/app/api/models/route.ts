import { NextRequest, NextResponse } from 'next/server';
import { ollamaService } from '@/services/ollama';
import { DatabaseManager } from '@/lib/database';

export interface ModelInfo {
  name: string;
  size: number;
  digest: string;
  modified_at: string;
  details?: {
    format: string;
    family: string;
    families: string[] | null;
    parameter_size: string;
    quantization_level: string;
  };
  isActive?: boolean;
  lastUsed?: string;
  totalTokensUsed?: number;
}

export interface ModelListResponse {
  models: ModelInfo[];
  total: number;
  ollamaStatus: {
    available: boolean;
    version: string | null;
    responseTime: number;
  };
}

// GET /api/models - List all available models
export async function GET(request: NextRequest) {
  try {
    // Get database instance
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    // Get Ollama health status
    const healthStatus = await ollamaService.getHealthStatus();

    if (!healthStatus.available) {
      return NextResponse.json({
        models: [],
        total: 0,
        ollamaStatus: {
          available: false,
          version: null,
          responseTime: healthStatus.responseTime,
          error: healthStatus.error,
        }
      }, { status: 503 });
    }

    // Get models from Ollama
    const ollamaModels = await ollamaService.listModels();

    // Get model configurations from database
    const getModelConfigs = database.prepare(`
      SELECT name, is_active, last_used, total_tokens_used
      FROM model_configs
    `);
    const modelConfigs = getModelConfigs.all() as Array<{
      name: string;
      is_active: number;
      last_used: string | null;
      total_tokens_used: number;
    }>;

    // Create a map for quick lookup
    const configMap = new Map(
      modelConfigs.map(config => [config.name, {
        isActive: Boolean(config.is_active),
        lastUsed: config.last_used,
        totalTokensUsed: config.total_tokens_used,
      }])
    );

    // Merge Ollama models with database configurations
    const modelsWithConfig: ModelInfo[] = ollamaModels.map(model => ({
      ...model,
      isActive: configMap.get(model.name)?.isActive || false,
      lastUsed: configMap.get(model.name)?.lastUsed || undefined,
      totalTokensUsed: configMap.get(model.name)?.totalTokensUsed || 0,
    }));

    const response: ModelListResponse = {
      models: modelsWithConfig,
      total: modelsWithConfig.length,
      ollamaStatus: {
        available: true,
        version: healthStatus.version,
        responseTime: healthStatus.responseTime,
      },
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Models API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to retrieve models',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined,
        models: [],
        total: 0,
        ollamaStatus: {
          available: false,
          version: null,
          responseTime: 0,
        },
      },
      { status: 500 }
    );
  }
}

// POST /api/models - Pull a new model
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    if (!body.model?.trim()) {
      return NextResponse.json(
        { error: 'Model name is required' },
        { status: 400 }
      );
    }

    // Validate model name format (basic validation)
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*[a-zA-Z0-9]$/.test(body.model) && body.model.length > 1) {
      return NextResponse.json(
        { error: 'Invalid model name format' },
        { status: 400 }
      );
    }

    // Check if Ollama is available
    const isAvailable = await ollamaService.isAvailable();
    if (!isAvailable) {
      return NextResponse.json(
        { error: 'Ollama service is not available' },
        { status: 503 }
      );
    }

    // Check if model already exists
    const existingModels = await ollamaService.listModels();
    const modelExists = existingModels.some(model => model.name === body.model);

    if (modelExists) {
      return NextResponse.json(
        { error: 'Model already exists' },
        { status: 409 }
      );
    }

    // Handle streaming model pull
    const encoder = new TextEncoder();
    
    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Send initial status
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'start',
            model: body.model,
            status: 'Starting model download...',
          })}\n\n`));

          // Pull model with progress updates
          await ollamaService.pullModel(body.model, (progress) => {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({
              type: 'progress',
              model: body.model,
              status: progress.status,
              completed: progress.completed,
              total: progress.total,
              percentage: progress.total ? Math.round((progress.completed || 0) / progress.total * 100) : undefined,
            })}\n\n`));
          });

          // Store model configuration in database
          const db = DatabaseManager.getInstance();
          const database = db.getDatabase();

          const insertModelConfig = database.prepare(`
            INSERT OR REPLACE INTO model_configs (name, parameters, is_active, created_at, updated_at)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          `);

          insertModelConfig.run(body.model, '{}', false);

          // Send completion status
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'complete',
            model: body.model,
            status: 'Model successfully downloaded',
          })}\n\n`));

        } catch (error) {
          console.error('Model pull error:', error);
          
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            model: body.model,
            error: error instanceof Error ? error.message : 'Failed to pull model',
          })}\n\n`));
        } finally {
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      },
    });

  } catch (error) {
    console.error('Model pull API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to pull model',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

// DELETE /api/models?model=name - Delete a model
export async function DELETE(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const modelName = url.searchParams.get('model');

    if (!modelName?.trim()) {
      return NextResponse.json(
        { error: 'Model name is required' },
        { status: 400 }
      );
    }

    // Check if Ollama is available
    const isAvailable = await ollamaService.isAvailable();
    if (!isAvailable) {
      return NextResponse.json(
        { error: 'Ollama service is not available' },
        { status: 503 }
      );
    }

    // Check if model exists
    const existingModels = await ollamaService.listModels();
    const modelExists = existingModels.some(model => model.name === modelName);

    if (!modelExists) {
      return NextResponse.json(
        { error: 'Model not found' },
        { status: 404 }
      );
    }

    // Delete model from Ollama
    await ollamaService.deleteModel(modelName);

    // Remove model configuration from database
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    const deleteModelConfig = database.prepare(`
      DELETE FROM model_configs WHERE name = ?
    `);

    deleteModelConfig.run(modelName);

    return NextResponse.json({
      success: true,
      message: `Model '${modelName}' has been deleted successfully`,
    });

  } catch (error) {
    console.error('Model delete API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to delete model',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

// PATCH /api/models - Update model configuration
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.model?.trim()) {
      return NextResponse.json(
        { error: 'Model name is required' },
        { status: 400 }
      );
    }

    // Get database instance
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    // Check if model exists in Ollama
    const existingModels = await ollamaService.listModels();
    const modelExists = existingModels.some(model => model.name === body.model);

    if (!modelExists) {
      return NextResponse.json(
        { error: 'Model not found in Ollama' },
        { status: 404 }
      );
    }

    // Update model configuration
    const updateModelConfig = database.prepare(`
      INSERT OR REPLACE INTO model_configs (name, parameters, is_active, last_used, updated_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    `);

    const parameters = body.parameters ? JSON.stringify(body.parameters) : '{}';
    const isActive = body.isActive !== undefined ? body.isActive : false;
    const lastUsed = body.markAsUsed ? new Date().toISOString() : null;

    updateModelConfig.run(body.model, parameters, isActive, lastUsed);

    // If setting as active, deactivate all other models
    if (isActive) {
      const deactivateOthers = database.prepare(`
        UPDATE model_configs SET is_active = FALSE WHERE name != ?
      `);
      deactivateOthers.run(body.model);
    }

    return NextResponse.json({
      success: true,
      message: `Model '${body.model}' configuration updated successfully`,
      model: body.model,
      isActive,
    });

  } catch (error) {
    console.error('Model update API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to update model configuration',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

// Handle preflight requests for CORS
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, PATCH, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}