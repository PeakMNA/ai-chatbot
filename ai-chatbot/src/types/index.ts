// Core Domain Models
export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
  metadata?: SessionMetadata;
}

export interface Message {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  imageUrls?: string[];
  modelUsed?: string;
  timestamp: Date;
  tokensUsed?: number;
  responseTimeMs?: number;
}

export interface SessionMetadata {
  modelName: string;
  totalTokens: number;
  averageResponseTime: number;
  messageCount: number;
}

// Ollama Integration Models
export interface OllamaModel {
  name: string;
  modified_at: string;
  size: number;
  digest: string;
  details: ModelDetails;
}

export interface ModelDetails {
  format: string;
  family: string;
  families: string[];
  parameter_size: string;
  quantization_level: string;
}

export interface OllamaRequest {
  model: string;
  messages: OllamaMessage[];
  stream?: boolean;
  options?: ModelOptions;
}

export interface OllamaMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  images?: string[]; // Base64 encoded images
}

export interface ModelOptions {
  temperature?: number;
  top_p?: number;
  top_k?: number;
  repeat_penalty?: number;
  seed?: number;
  num_predict?: number;
  num_ctx?: number;
}

export interface OllamaResponse {
  model: string;
  created_at: string;
  message: OllamaMessage;
  done: boolean;
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  prompt_eval_duration?: number;
  eval_count?: number;
  eval_duration?: number;
}

// Performance Monitoring
export interface PerformanceMetrics {
  timestamp: Date;
  cpuUsage: number;
  memoryUsage: number;
  responseTime: number;
  tokensPerSecond: number;
  activeConnections: number;
  queuedRequests: number;
}

// User Preferences
export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  defaultModel: string;
  streamResponses: boolean;
  saveHistory: boolean;
  autoExport: boolean;
  exportFormat: 'json' | 'markdown' | 'txt';
  maxHistoryItems: number;
  enableMetrics: boolean;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Component Props Types
export interface ChatInterfaceProps {
  session: ChatSession;
  onSendMessage: (content: string, images?: File[]) => Promise<void>;
  onCancelGeneration: () => void;
  isGenerating: boolean;
}

export interface ModelSelectorProps {
  models: OllamaModel[];
  selectedModel: string;
  onModelChange: (modelName: string) => void;
  isLoading: boolean;
}

export interface ImageUploaderProps {
  onImagesSelected: (images: File[]) => void;
  maxFiles?: number;
  maxFileSize?: number; // in bytes
  acceptedFormats?: string[];
}

// Application State Types
export interface AppState {
  chat: {
    currentSession: ChatSession | null;
    sessions: ChatSession[];
    isGenerating: boolean;
    streamBuffer: string;
    error: string | null;
  };
  models: {
    available: OllamaModel[];
    selected: string;
    isLoading: boolean;
    status: 'connected' | 'disconnected' | 'error';
  };
  ui: {
    theme: 'light' | 'dark' | 'system';
    sidebarOpen: boolean;
    settingsOpen: boolean;
    historyPanelOpen: boolean;
  };
  performance: {
    metrics: PerformanceMetrics | null;
    history: PerformanceMetrics[];
    isMonitoring: boolean;
  };
  preferences: UserPreferences;
}