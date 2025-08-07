import { NextRequest, NextResponse } from 'next/server';
import { DatabaseManager } from '@/lib/database';
import { ChatSession, ChatMessage, SessionWithMessages } from '../route';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

// GET /api/sessions/[id] - Get specific session with messages
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;

    if (!id?.trim()) {
      return NextResponse.json(
        { error: 'Session ID is required' },
        { status: 400 }
      );
    }

    // Get database instance
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    // Get session
    const getSession = database.prepare(`
      SELECT id, title, created_at, updated_at, metadata
      FROM sessions
      WHERE id = ?
    `);

    const session = getSession.get(id) as {
      id: string;
      title: string;
      created_at: string;
      updated_at: string;
      metadata: string | null;
    } | undefined;

    if (!session) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 404 }
      );
    }

    // Get messages for this session
    const getMessages = database.prepare(`
      SELECT 
        id,
        session_id,
        role,
        content,
        image_urls,
        model_used,
        timestamp,
        tokens_used,
        response_time_ms
      FROM messages
      WHERE session_id = ?
      ORDER BY timestamp ASC
    `);

    const messages = getMessages.all(id) as Array<{
      id: string;
      session_id: string;
      role: 'user' | 'assistant' | 'system';
      content: string;
      image_urls: string | null;
      model_used: string | null;
      timestamp: string;
      tokens_used: number | null;
      response_time_ms: number | null;
    }>;

    // Format messages
    const formattedMessages: ChatMessage[] = messages.map(message => ({
      id: message.id,
      session_id: message.session_id,
      role: message.role,
      content: message.content,
      image_urls: message.image_urls ? JSON.parse(message.image_urls) : undefined,
      model_used: message.model_used || undefined,
      timestamp: message.timestamp,
      tokens_used: message.tokens_used || undefined,
      response_time_ms: message.response_time_ms || undefined,
    }));

    // Format session with messages
    const sessionWithMessages: SessionWithMessages = {
      id: session.id,
      title: session.title,
      created_at: session.created_at,
      updated_at: session.updated_at,
      metadata: session.metadata ? JSON.parse(session.metadata) : undefined,
      messageCount: formattedMessages.length,
      messages: formattedMessages,
    };

    return NextResponse.json(sessionWithMessages);

  } catch (error) {
    console.error('Session detail API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to retrieve session',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

// PATCH /api/sessions/[id] - Update session (title, metadata)
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const body = await request.json();

    if (!id?.trim()) {
      return NextResponse.json(
        { error: 'Session ID is required' },
        { status: 400 }
      );
    }

    // Get database instance
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    // Check if session exists
    const checkSession = database.prepare('SELECT id FROM sessions WHERE id = ?');
    const existingSession = checkSession.get(id);

    if (!existingSession) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 404 }
      );
    }

    // Prepare update fields
    const updates: string[] = [];
    const updateParams: any[] = [];

    if (body.title !== undefined) {
      if (typeof body.title !== 'string' || body.title.trim().length === 0) {
        return NextResponse.json(
          { error: 'Title must be a non-empty string' },
          { status: 400 }
        );
      }

      if (body.title.length > 200) {
        return NextResponse.json(
          { error: 'Title too long. Maximum 200 characters allowed.' },
          { status: 400 }
        );
      }

      updates.push('title = ?');
      updateParams.push(body.title.trim());
    }

    if (body.metadata !== undefined) {
      updates.push('metadata = ?');
      updateParams.push(body.metadata ? JSON.stringify(body.metadata) : null);
    }

    if (updates.length === 0) {
      return NextResponse.json(
        { error: 'No valid fields provided for update' },
        { status: 400 }
      );
    }

    // Add updated_at and session ID
    updates.push('updated_at = CURRENT_TIMESTAMP');
    updateParams.push(id);

    // Execute update
    const updateQuery = `UPDATE sessions SET ${updates.join(', ')} WHERE id = ?`;
    const updateSession = database.prepare(updateQuery);
    updateSession.run(...updateParams);

    // Return updated session
    const getUpdatedSession = database.prepare(`
      SELECT id, title, created_at, updated_at, metadata
      FROM sessions
      WHERE id = ?
    `);

    const updatedSession = getUpdatedSession.get(id) as {
      id: string;
      title: string;
      created_at: string;
      updated_at: string;
      metadata: string | null;
    };

    const formattedSession: ChatSession = {
      id: updatedSession.id,
      title: updatedSession.title,
      created_at: updatedSession.created_at,
      updated_at: updatedSession.updated_at,
      metadata: updatedSession.metadata ? JSON.parse(updatedSession.metadata) : undefined,
    };

    return NextResponse.json(formattedSession);

  } catch (error) {
    console.error('Session update API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to update session',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

// DELETE /api/sessions/[id] - Delete specific session
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;

    if (!id?.trim()) {
      return NextResponse.json(
        { error: 'Session ID is required' },
        { status: 400 }
      );
    }

    // Get database instance
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    // Check if session exists and get message count
    const getSessionInfo = database.prepare(`
      SELECT 
        s.id,
        s.title,
        COUNT(m.id) as message_count
      FROM sessions s
      LEFT JOIN messages m ON s.id = m.session_id
      WHERE s.id = ?
      GROUP BY s.id
    `);

    const sessionInfo = getSessionInfo.get(id) as {
      id: string;
      title: string;
      message_count: number;
    } | undefined;

    if (!sessionInfo) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 404 }
      );
    }

    // Delete session and messages (CASCADE should handle messages, but being explicit)
    const deleteMessages = database.prepare('DELETE FROM messages WHERE session_id = ?');
    const deleteSession = database.prepare('DELETE FROM sessions WHERE id = ?');

    // Execute in transaction
    const transaction = database.transaction(() => {
      deleteMessages.run(id);
      const result = deleteSession.run(id);
      return result.changes;
    });

    const deletedCount = transaction();

    if (deletedCount === 0) {
      return NextResponse.json(
        { error: 'Session could not be deleted' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Session "${sessionInfo.title}" with ${sessionInfo.message_count} messages deleted successfully`,
      deletedSession: {
        id: sessionInfo.id,
        title: sessionInfo.title,
        messageCount: sessionInfo.message_count,
      },
    });

  } catch (error) {
    console.error('Session deletion API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to delete session',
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
      'Access-Control-Allow-Methods': 'GET, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}