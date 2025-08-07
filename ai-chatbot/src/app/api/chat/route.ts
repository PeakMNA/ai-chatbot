import { NextRequest, NextResponse } from 'next/server';
import { ollamaService, OllamaMessage } from '@/services/ollama';
import { DatabaseManager } from '@/lib/database';
import { v4 as uuidv4 } from 'uuid';

export interface ChatRequest {
  message: string;
  model: string;
  sessionId?: string;
  images?: string[]; // Base64 encoded images
  options?: {
    temperature?: number;
    top_p?: number;
    top_k?: number;
    max_tokens?: number;
  };
}

export interface ChatResponse {
  id: string;
  sessionId: string;
  message: {
    role: 'assistant';
    content: string;
  };
  model: string;
  timestamp: string;
  tokensUsed?: number;
  responseTime: number;
}

export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    // Parse request body
    const body: ChatRequest = await request.json();
    
    // Validate required fields
    if (!body.message?.trim()) {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    if (!body.model?.trim()) {
      return NextResponse.json(
        { error: 'Model is required' },
        { status: 400 }
      );
    }

    // Validate message length (prevent extremely long messages)
    if (body.message.length > 50000) {
      return NextResponse.json(
        { error: 'Message too long. Maximum 50,000 characters allowed.' },
        { status: 400 }
      );
    }

    // Check if Ollama is available
    const isOllamaAvailable = await ollamaService.isAvailable();
    if (!isOllamaAvailable) {
      return NextResponse.json(
        { error: 'Ollama service is not available. Please make sure Ollama is running.' },
        { status: 503 }
      );
    }

    // Check if the requested model is available
    const isModelAvailable = await ollamaService.isModelAvailable(body.model);
    if (!isModelAvailable) {
      return NextResponse.json(
        { error: `Model '${body.model}' is not available. Please pull the model first or select a different model.` },
        { status: 404 }
      );
    }

    // Get database instance
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    // Generate IDs
    const messageId = uuidv4();
    const sessionId = body.sessionId || uuidv4();

    // Create session if it doesn't exist
    if (!body.sessionId) {
      const createSession = database.prepare(`
        INSERT OR IGNORE INTO sessions (id, title, created_at, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `);
      
      createSession.run(sessionId, `Chat with ${body.model}`);
    }

    // Store user message
    const insertUserMessage = database.prepare(`
      INSERT INTO messages (id, session_id, role, content, image_urls, model_used, timestamp)
      VALUES (?, ?, 'user', ?, ?, ?, CURRENT_TIMESTAMP)
    `);

    const userMessageId = uuidv4();
    insertUserMessage.run(
      userMessageId,
      sessionId,
      body.message,
      body.images ? JSON.stringify(body.images) : null,
      body.model
    );

    // Prepare messages for Ollama with thinking prompt
    const ollamaMessages: OllamaMessage[] = [
      {
        role: 'system',
        content: 'You are a helpful AI assistant. When answering questions, first show your thinking process by starting with "🤔 **Thinking:** " followed by your reasoning, then provide your final answer after a line break. Be thorough in explaining your thought process.'
      },
      {
        role: 'user',
        content: body.message,
        images: body.images,
      }
    ];

    // Validate multimodal request if images are present
    if (body.images && body.images.length > 0) {
      try {
        ollamaService.validateMultimodalRequest(ollamaMessages);
      } catch (validationError) {
        return NextResponse.json(
          { error: validationError instanceof Error ? validationError.message : 'Invalid image data' },
          { status: 400 }
        );
      }
    }

    // Check if streaming is requested
    const isStreaming = request.headers.get('accept') === 'text/event-stream';

    if (isStreaming) {
      // Handle streaming response
      return handleStreamingResponse(body, ollamaMessages, sessionId, messageId, startTime);
    } else {
      // Handle non-streaming response
      return handleNonStreamingResponse(body, ollamaMessages, sessionId, messageId, startTime, database);
    }

  } catch (error) {
    console.error('Chat API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Internal server error occurred while processing your request.',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

async function handleNonStreamingResponse(
  body: ChatRequest,
  ollamaMessages: OllamaMessage[],
  sessionId: string,
  messageId: string,
  startTime: number,
  database: any
) {
  try {
    // Send request to Ollama
    const ollamaResponse = await ollamaService.chatCompletion({
      model: body.model,
      messages: ollamaMessages,
      options: body.options,
    });

    const responseTime = Date.now() - startTime;

    // Store assistant message
    const insertAssistantMessage = database.prepare(`
      INSERT INTO messages (id, session_id, role, content, model_used, timestamp, tokens_used, response_time_ms)
      VALUES (?, ?, 'assistant', ?, ?, CURRENT_TIMESTAMP, ?, ?)
    `);

    insertAssistantMessage.run(
      messageId,
      sessionId,
      ollamaResponse.message.content,
      body.model,
      ollamaResponse.eval_count || null,
      responseTime
    );

    // Update session timestamp
    const updateSession = database.prepare(`
      UPDATE sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `);
    updateSession.run(sessionId);

    // Store performance metrics
    const insertMetric = database.prepare(`
      INSERT INTO metrics (timestamp, metric_type, value, metadata)
      VALUES (CURRENT_TIMESTAMP, ?, ?, ?)
    `);

    insertMetric.run('response_time', responseTime, JSON.stringify({ model: body.model, sessionId }));
    
    if (ollamaResponse.eval_count) {
      insertMetric.run('tokens_generated', ollamaResponse.eval_count, JSON.stringify({ model: body.model, sessionId }));
    }

    // Prepare response
    const chatResponse: ChatResponse = {
      id: messageId,
      sessionId,
      message: {
        role: 'assistant',
        content: ollamaResponse.message.content,
      },
      model: body.model,
      timestamp: new Date().toISOString(),
      tokensUsed: ollamaResponse.eval_count,
      responseTime,
    };

    return NextResponse.json(chatResponse);

  } catch (error) {
    console.error('Non-streaming response error:', error);
    throw error;
  }
}

async function handleStreamingResponse(
  body: ChatRequest,
  ollamaMessages: OllamaMessage[],
  sessionId: string,
  messageId: string,
  startTime: number
) {
  const encoder = new TextEncoder();
  let fullResponse = '';
  let tokensGenerated = 0;

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // Get database instance for storing the final message
        const db = DatabaseManager.getInstance();
        const database = db.getDatabase();

        // Send initial event
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'start',
          sessionId,
          messageId,
          model: body.model,
        })}\n\n`));

        // Stream from Ollama
        for await (const chunk of ollamaService.chatCompletionStream({
          model: body.model,
          messages: ollamaMessages,
          options: body.options,
        })) {
          // Accumulate the full response
          if (chunk.message?.content) {
            fullResponse += chunk.message.content;
          }

          // Send chunk to client
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'chunk',
            content: chunk.message?.content || '',
            done: chunk.done,
          })}\n\n`));

          if (chunk.done) {
            const responseTime = Date.now() - startTime;

            // Store the complete assistant message
            const insertAssistantMessage = database.prepare(`
              INSERT INTO messages (id, session_id, role, content, model_used, timestamp, tokens_used, response_time_ms)
              VALUES (?, ?, 'assistant', ?, ?, CURRENT_TIMESTAMP, ?, ?)
            `);

            insertAssistantMessage.run(
              messageId,
              sessionId,
              fullResponse,
              body.model,
              tokensGenerated || null,
              responseTime
            );

            // Update session timestamp
            const updateSession = database.prepare(`
              UPDATE sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = ?
            `);
            updateSession.run(sessionId);

            // Store metrics
            const insertMetric = database.prepare(`
              INSERT INTO metrics (timestamp, metric_type, value, metadata)
              VALUES (CURRENT_TIMESTAMP, ?, ?, ?)
            `);

            insertMetric.run('response_time', responseTime, JSON.stringify({ 
              model: body.model, 
              sessionId,
              streaming: true 
            }));

            if (tokensGenerated > 0) {
              insertMetric.run('tokens_generated', tokensGenerated, JSON.stringify({ 
                model: body.model, 
                sessionId,
                streaming: true 
              }));
            }

            // Send completion event
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({
              type: 'complete',
              sessionId,
              messageId,
              fullResponse,
              responseTime,
              tokensUsed: tokensGenerated || undefined,
            })}\n\n`));

            break;
          }
        }

      } catch (error) {
        console.error('Streaming error:', error);
        
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'error',
          error: error instanceof Error ? error.message : 'Streaming failed',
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
      'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
    },
  });
}

// Handle preflight requests for CORS
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
    },
  });
}