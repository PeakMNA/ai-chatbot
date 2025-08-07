import { NextRequest, NextResponse } from 'next/server';
import { DatabaseManager } from '@/lib/database';
import { v4 as uuidv4 } from 'uuid';

export interface ChatSession {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  metadata?: any;
  messageCount?: number;
  lastMessage?: string;
  model?: string;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  image_urls?: string[] | null;
  model_used?: string;
  timestamp: string;
  tokens_used?: number;
  response_time_ms?: number;
}

export interface SessionWithMessages extends ChatSession {
  messages: ChatMessage[];
}

export interface SessionListResponse {
  sessions: ChatSession[];
  total: number;
  page: number;
  limit: number;
}

// GET /api/sessions - List all chat sessions
export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '20'), 100); // Max 100 per page
    const search = url.searchParams.get('search')?.trim();
    const offset = (page - 1) * limit;

    // Get database instance
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    // Build query based on search parameter
    let query = `
      SELECT 
        s.id,
        s.title,
        s.created_at,
        s.updated_at,
        s.metadata,
        COUNT(m.id) as message_count,
        (
          SELECT m2.content 
          FROM messages m2 
          WHERE m2.session_id = s.id 
          ORDER BY m2.timestamp DESC 
          LIMIT 1
        ) as last_message,
        (
          SELECT m3.model_used 
          FROM messages m3 
          WHERE m3.session_id = s.id 
          ORDER BY m3.timestamp DESC 
          LIMIT 1
        ) as model
      FROM sessions s
      LEFT JOIN messages m ON s.id = m.session_id
    `;

    const params: any[] = [];

    if (search) {
      query += ' WHERE s.title LIKE ? OR s.id IN (SELECT DISTINCT session_id FROM messages WHERE content LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' GROUP BY s.id ORDER BY s.updated_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    // Get sessions
    const getSessions = database.prepare(query);
    const sessions = getSessions.all(...params) as Array<{
      id: string;
      title: string;
      created_at: string;
      updated_at: string;
      metadata: string | null;
      message_count: number;
      last_message: string | null;
      model: string | null;
    }>;

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM sessions';
    let countParams: any[] = [];

    if (search) {
      countQuery += ' WHERE title LIKE ? OR id IN (SELECT DISTINCT session_id FROM messages WHERE content LIKE ?)';
      countParams.push(`%${search}%`, `%${search}%`);
    }

    const getCount = database.prepare(countQuery);
    const countResult = getCount.get(...countParams) as { total: number };

    // Format response
    const formattedSessions: ChatSession[] = sessions.map(session => ({
      id: session.id,
      title: session.title,
      created_at: session.created_at,
      updated_at: session.updated_at,
      metadata: session.metadata ? JSON.parse(session.metadata) : undefined,
      messageCount: session.message_count,
      lastMessage: session.last_message || undefined,
      model: session.model || undefined,
    }));

    const response: SessionListResponse = {
      sessions: formattedSessions,
      total: countResult.total,
      page,
      limit,
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Sessions list API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to retrieve sessions',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

// POST /api/sessions - Create a new chat session
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Generate session ID
    const sessionId = uuidv4();
    const title = body.title?.trim() || 'New Chat';

    // Validate title length
    if (title.length > 200) {
      return NextResponse.json(
        { error: 'Session title too long. Maximum 200 characters allowed.' },
        { status: 400 }
      );
    }

    // Get database instance
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    // Create new session
    const insertSession = database.prepare(`
      INSERT INTO sessions (id, title, created_at, updated_at, metadata)
      VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?)
    `);

    const metadata = body.metadata ? JSON.stringify(body.metadata) : null;
    insertSession.run(sessionId, title, metadata);

    // Return created session
    const getSession = database.prepare(`
      SELECT id, title, created_at, updated_at, metadata
      FROM sessions
      WHERE id = ?
    `);

    const session = getSession.get(sessionId) as {
      id: string;
      title: string;
      created_at: string;
      updated_at: string;
      metadata: string | null;
    };

    const formattedSession: ChatSession = {
      id: session.id,
      title: session.title,
      created_at: session.created_at,
      updated_at: session.updated_at,
      metadata: session.metadata ? JSON.parse(session.metadata) : undefined,
      messageCount: 0,
    };

    return NextResponse.json(formattedSession, { status: 201 });

  } catch (error) {
    console.error('Session creation API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to create session',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

// DELETE /api/sessions - Delete all sessions or multiple sessions
export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const sessionIds = body.sessionIds as string[] | undefined;

    // Get database instance
    const db = DatabaseManager.getInstance();
    const database = db.getDatabase();

    if (sessionIds && Array.isArray(sessionIds) && sessionIds.length > 0) {
      // Delete specific sessions
      const placeholders = sessionIds.map(() => '?').join(',');
      const deleteMessages = database.prepare(`
        DELETE FROM messages WHERE session_id IN (${placeholders})
      `);
      const deleteSessions = database.prepare(`
        DELETE FROM sessions WHERE id IN (${placeholders})
      `);

      // Execute in transaction
      const transaction = database.transaction(() => {
        deleteMessages.run(...sessionIds);
        const result = deleteSessions.run(...sessionIds);
        return result.changes;
      });

      const deletedCount = transaction();

      return NextResponse.json({
        success: true,
        message: `${deletedCount} session(s) deleted successfully`,
        deletedCount,
      });

    } else {
      // Delete all sessions
      const deleteAllMessages = database.prepare('DELETE FROM messages');
      const deleteAllSessions = database.prepare('DELETE FROM sessions');

      // Execute in transaction
      const transaction = database.transaction(() => {
        deleteAllMessages.run();
        const result = deleteAllSessions.run();
        return result.changes;
      });

      const deletedCount = transaction();

      return NextResponse.json({
        success: true,
        message: `All ${deletedCount} sessions deleted successfully`,
        deletedCount,
      });
    }

  } catch (error) {
    console.error('Session deletion API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to delete sessions',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}