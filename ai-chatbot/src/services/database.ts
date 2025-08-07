import { DatabaseManager } from '@/lib/database';
import { ChatSession, Message, OllamaModel, PerformanceMetrics, UserPreferences } from '@/types';
import { v4 as uuidv4 } from 'uuid';

export class SessionRepository {
  private db = DatabaseManager.getInstance().getDatabase();

  // Create a new chat session
  public createSession(title?: string): ChatSession {
    const id = uuidv4();
    const now = new Date();
    const sessionTitle = title || `Chat ${now.toLocaleDateString()} ${now.toLocaleTimeString()}`;

    const stmt = this.db.prepare(`
      INSERT INTO sessions (id, title, created_at, updated_at)
      VALUES (?, ?, ?, ?)
    `);

    stmt.run(id, sessionTitle, now.toISOString(), now.toISOString());

    return {
      id,
      title: sessionTitle,
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
  }

  // Get session by ID
  public getSession(id: string): ChatSession | null {
    const stmt = this.db.prepare(`
      SELECT * FROM sessions WHERE id = ?
    `);
    
    const row = stmt.get(id) as any;
    if (!row) return null;

    const messages = this.getSessionMessages(id);
    
    return {
      id: row.id,
      title: row.title,
      messages,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
    };
  }

  // Get all sessions
  public getAllSessions(): ChatSession[] {
    const stmt = this.db.prepare(`
      SELECT * FROM sessions 
      ORDER BY updated_at DESC
    `);

    const rows = stmt.all() as any[];
    return rows.map(row => ({
      id: row.id,
      title: row.title,
      messages: [], // Don't load messages for performance
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
    }));
  }

  // Update session
  public updateSession(id: string, updates: Partial<ChatSession>): boolean {
    const fields = [];
    const values = [];

    if (updates.title) {
      fields.push('title = ?');
      values.push(updates.title);
    }

    if (updates.metadata) {
      fields.push('metadata = ?');
      values.push(JSON.stringify(updates.metadata));
    }

    if (fields.length === 0) return false;

    values.push(id);

    const stmt = this.db.prepare(`
      UPDATE sessions 
      SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    const result = stmt.run(...values);
    return result.changes > 0;
  }

  // Delete session
  public deleteSession(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM sessions WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  // Get messages for a session
  private getSessionMessages(sessionId: string): Message[] {
    const stmt = this.db.prepare(`
      SELECT * FROM messages 
      WHERE session_id = ? 
      ORDER BY timestamp ASC
    `);

    const rows = stmt.all(sessionId) as any[];
    return rows.map(row => ({
      id: row.id,
      sessionId: row.session_id,
      role: row.role as 'user' | 'assistant' | 'system',
      content: row.content,
      imageUrls: row.image_urls ? JSON.parse(row.image_urls) : undefined,
      modelUsed: row.model_used,
      timestamp: new Date(row.timestamp),
      tokensUsed: row.tokens_used,
      responseTimeMs: row.response_time_ms,
    }));
  }
}

export class MessageRepository {
  private db = DatabaseManager.getInstance().getDatabase();

  // Add message to session
  public addMessage(message: Omit<Message, 'id' | 'timestamp'>): Message {
    const id = uuidv4();
    const timestamp = new Date();

    const stmt = this.db.prepare(`
      INSERT INTO messages (
        id, session_id, role, content, image_urls, 
        model_used, timestamp, tokens_used, response_time_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      message.sessionId,
      message.role,
      message.content,
      message.imageUrls ? JSON.stringify(message.imageUrls) : null,
      message.modelUsed || null,
      timestamp.toISOString(),
      message.tokensUsed || null,
      message.responseTimeMs || null
    );

    return {
      ...message,
      id,
      timestamp,
    };
  }

  // Get message by ID
  public getMessage(id: string): Message | null {
    const stmt = this.db.prepare('SELECT * FROM messages WHERE id = ?');
    const row = stmt.get(id) as any;
    
    if (!row) return null;

    return {
      id: row.id,
      sessionId: row.session_id,
      role: row.role,
      content: row.content,
      imageUrls: row.image_urls ? JSON.parse(row.image_urls) : undefined,
      modelUsed: row.model_used,
      timestamp: new Date(row.timestamp),
      tokensUsed: row.tokens_used,
      responseTimeMs: row.response_time_ms,
    };
  }

  // Update message
  public updateMessage(id: string, updates: Partial<Message>): boolean {
    const fields = [];
    const values = [];

    if (updates.content !== undefined) {
      fields.push('content = ?');
      values.push(updates.content);
    }

    if (updates.tokensUsed !== undefined) {
      fields.push('tokens_used = ?');
      values.push(updates.tokensUsed);
    }

    if (updates.responseTimeMs !== undefined) {
      fields.push('response_time_ms = ?');
      values.push(updates.responseTimeMs);
    }

    if (fields.length === 0) return false;

    values.push(id);

    const stmt = this.db.prepare(`
      UPDATE messages 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    const result = stmt.run(...values);
    return result.changes > 0;
  }

  // Delete message
  public deleteMessage(id: string): boolean {
    const stmt = this.db.prepare('DELETE FROM messages WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  // Get messages by session with pagination
  public getMessagesBySession(
    sessionId: string, 
    limit = 50, 
    offset = 0
  ): Message[] {
    const stmt = this.db.prepare(`
      SELECT * FROM messages 
      WHERE session_id = ? 
      ORDER BY timestamp ASC 
      LIMIT ? OFFSET ?
    `);

    const rows = stmt.all(sessionId, limit, offset) as any[];
    return rows.map(row => ({
      id: row.id,
      sessionId: row.session_id,
      role: row.role,
      content: row.content,
      imageUrls: row.image_urls ? JSON.parse(row.image_urls) : undefined,
      modelUsed: row.model_used,
      timestamp: new Date(row.timestamp),
      tokensUsed: row.tokens_used,
      responseTimeMs: row.response_time_ms,
    }));
  }
}

export class ModelRepository {
  private db = DatabaseManager.getInstance().getDatabase();

  // Save model configuration
  public saveModel(model: OllamaModel, isActive = false): void {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO model_configs (
        name, parameters, is_active, last_used, total_tokens_used
      ) VALUES (?, ?, ?, ?, COALESCE((SELECT total_tokens_used FROM model_configs WHERE name = ?), 0))
    `);

    stmt.run(
      model.name,
      JSON.stringify({
        size: model.size,
        digest: model.digest,
        details: model.details,
        modified_at: model.modified_at,
      }),
      isActive,
      new Date().toISOString(),
      model.name
    );
  }

  // Get active model
  public getActiveModel(): string | null {
    const stmt = this.db.prepare(`
      SELECT name FROM model_configs 
      WHERE is_active = TRUE 
      LIMIT 1
    `);
    
    const row = stmt.get() as any;
    return row?.name || null;
  }

  // Set active model
  public setActiveModel(modelName: string): boolean {
    const transaction = this.db.transaction(() => {
      // Deactivate all models
      this.db.prepare('UPDATE model_configs SET is_active = FALSE').run();
      
      // Activate the specified model
      const result = this.db.prepare(`
        UPDATE model_configs 
        SET is_active = TRUE, last_used = CURRENT_TIMESTAMP 
        WHERE name = ?
      `).run(modelName);

      return result.changes > 0;
    });

    return transaction();
  }

  // Update model usage statistics
  public updateModelUsage(modelName: string, tokensUsed: number): void {
    const stmt = this.db.prepare(`
      UPDATE model_configs 
      SET total_tokens_used = total_tokens_used + ?, 
          last_used = CURRENT_TIMESTAMP 
      WHERE name = ?
    `);

    stmt.run(tokensUsed, modelName);
  }

  // Get all models
  public getAllModels(): any[] {
    const stmt = this.db.prepare(`
      SELECT * FROM model_configs 
      ORDER BY last_used DESC
    `);

    const rows = stmt.all() as any[];
    return rows.map(row => ({
      name: row.name,
      parameters: JSON.parse(row.parameters),
      isActive: row.is_active,
      lastUsed: new Date(row.last_used),
      totalTokensUsed: row.total_tokens_used,
    }));
  }
}

export class MetricsRepository {
  private db = DatabaseManager.getInstance().getDatabase();

  // Record performance metric
  public recordMetric(type: string, value: number, metadata?: any): void {
    const stmt = this.db.prepare(`
      INSERT INTO metrics (metric_type, value, metadata)
      VALUES (?, ?, ?)
    `);

    stmt.run(type, value, metadata ? JSON.stringify(metadata) : null);
  }

  // Get metrics by type and time range
  public getMetrics(
    type: string,
    startTime: Date,
    endTime: Date,
    limit = 1000
  ): PerformanceMetrics[] {
    const stmt = this.db.prepare(`
      SELECT * FROM metrics 
      WHERE metric_type = ? 
        AND timestamp BETWEEN ? AND ?
      ORDER BY timestamp DESC 
      LIMIT ?
    `);

    const rows = stmt.all(
      type,
      startTime.toISOString(),
      endTime.toISOString(),
      limit
    ) as any[];

    return rows.map(row => ({
      timestamp: new Date(row.timestamp),
      cpuUsage: type === 'cpu' ? row.value : 0,
      memoryUsage: type === 'memory' ? row.value : 0,
      responseTime: type === 'response_time' ? row.value : 0,
      tokensPerSecond: type === 'tokens_per_second' ? row.value : 0,
      activeConnections: type === 'connections' ? row.value : 0,
      queuedRequests: type === 'queue' ? row.value : 0,
    }));
  }

  // Get latest metrics
  public getLatestMetrics(): any {
    const types = ['cpu', 'memory', 'response_time', 'tokens_per_second', 'connections', 'queue'];
    const metrics: any = {};

    types.forEach(type => {
      const stmt = this.db.prepare(`
        SELECT value, timestamp FROM metrics 
        WHERE metric_type = ? 
        ORDER BY timestamp DESC 
        LIMIT 1
      `);
      
      const row = stmt.get(type) as any;
      if (row) {
        metrics[type] = {
          value: row.value,
          timestamp: new Date(row.timestamp),
        };
      }
    });

    return metrics;
  }

  // Clean old metrics (keep last 7 days)
  public cleanOldMetrics(): number {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const stmt = this.db.prepare(`
      DELETE FROM metrics 
      WHERE timestamp < ?
    `);

    const result = stmt.run(sevenDaysAgo.toISOString());
    return result.changes;
  }
}

export class PreferencesRepository {
  private db = DatabaseManager.getInstance().getDatabase();

  // Get preference
  public getPreference<T>(key: string): T | null {
    const stmt = this.db.prepare('SELECT value FROM preferences WHERE key = ?');
    const row = stmt.get(key) as any;
    
    if (!row) return null;
    
    try {
      return JSON.parse(row.value);
    } catch {
      return null;
    }
  }

  // Set preference
  public setPreference<T>(key: string, value: T): void {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO preferences (key, value, updated_at)
      VALUES (?, ?, CURRENT_TIMESTAMP)
    `);

    stmt.run(key, JSON.stringify(value));
  }

  // Get all preferences
  public getAllPreferences(): Record<string, any> {
    const stmt = this.db.prepare('SELECT key, value FROM preferences');
    const rows = stmt.all() as any[];

    const preferences: Record<string, any> = {};
    rows.forEach(row => {
      try {
        preferences[row.key] = JSON.parse(row.value);
      } catch {
        // Skip invalid JSON
      }
    });

    return preferences;
  }

  // Delete preference
  public deletePreference(key: string): boolean {
    const stmt = this.db.prepare('DELETE FROM preferences WHERE key = ?');
    const result = stmt.run(key);
    return result.changes > 0;
  }

  // Initialize default preferences
  public initializeDefaults(): void {
    const defaults: UserPreferences = {
      theme: 'system',
      defaultModel: '',
      streamResponses: true,
      saveHistory: true,
      autoExport: false,
      exportFormat: 'json',
      maxHistoryItems: 100,
      enableMetrics: true,
    };

    Object.entries(defaults).forEach(([key, value]) => {
      if (this.getPreference(key) === null) {
        this.setPreference(key, value);
      }
    });
  }
}