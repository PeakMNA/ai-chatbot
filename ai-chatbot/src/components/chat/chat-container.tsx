'use client';

import React from 'react';
import { Header } from '@/components/layout/header';
import { Sidebar } from '@/components/layout/sidebar';
import { MessageDisplay, type Message } from '@/components/chat/message-display';
import { ChatInput } from '@/components/chat/chat-input';
import { ModelSelector, type OllamaModel } from '@/components/chat/model-selector';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  ChevronDown,
  ChevronRight,
  Settings,
  Zap
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChatSession {
  id: string;
  title: string;
  updated_at: string;
  messageCount?: number;
}

interface ChatContainerProps {
  className?: string;
}

export function ChatContainer({ className }: ChatContainerProps) {
  // State management
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [modelSelectorOpen, setModelSelectorOpen] = React.useState(false);
  const [currentSessionId, setCurrentSessionId] = React.useState<string | null>(null);
  const [sessions, setSessions] = React.useState<ChatSession[]>([]);
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [models, setModels] = React.useState<OllamaModel[]>([]);
  const [selectedModel, setSelectedModel] = React.useState<string>('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [ollamaStatus, setOllamaStatus] = React.useState<{
    available: boolean;
    version: string | null;
    responseTime: number;
  }>({ available: false, version: null, responseTime: 0 });

  // Initialize data on mount
  React.useEffect(() => {
    Promise.all([
      loadSessions(),
      loadModels()
    ]);
  }, []);

  // Load current session messages when session changes
  React.useEffect(() => {
    if (currentSessionId) {
      loadSessionMessages(currentSessionId);
    }
  }, [currentSessionId]);

  const loadSessions = async () => {
    try {
      const response = await fetch('/api/sessions');
      if (response.ok) {
        const data = await response.json();
        setSessions(data.sessions || []);
      }
    } catch (error) {
      console.error('Failed to load sessions:', error);
    }
  };

  const loadModels = async () => {
    try {
      const response = await fetch('/api/models');
      if (response.ok) {
        const data = await response.json();
        setModels(data.models || []);
        setOllamaStatus(data.ollamaStatus);
        
        // Auto-select smallest/fastest model if none selected
        if (data.models.length > 0 && !selectedModel) {
          // Sort models by size (ascending) to find the smallest/fastest model
          const sortedModels = [...data.models].sort((a, b) => a.size - b.size);
          setSelectedModel(sortedModels[0].name);
        }
      }
    } catch (error) {
      console.error('Failed to load models:', error);
    }
  };

  const loadSessionMessages = async (sessionId: string) => {
    try {
      const response = await fetch(`/api/sessions/${sessionId}`);
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
      }
    } catch (error) {
      console.error('Failed to load session messages:', error);
    }
  };

  const handleNewSession = async () => {
    try {
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'New Chat'
        }),
      });

      if (response.ok) {
        const newSession = await response.json();
        setSessions(prev => [newSession, ...prev]);
        setCurrentSessionId(newSession.id);
        setMessages([]);
      }
    } catch (error) {
      console.error('Failed to create new session:', error);
    }
  };

  const handleSessionSelect = (sessionId: string) => {
    setCurrentSessionId(sessionId);
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      const response = await fetch(`/api/sessions/${sessionId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setSessions(prev => prev.filter(s => s.id !== sessionId));
        if (currentSessionId === sessionId) {
          setCurrentSessionId(null);
          setMessages([]);
        }
      }
    } catch (error) {
      console.error('Failed to delete session:', error);
    }
  };

  const convertImagesToBase64 = (images: File[]): Promise<string[]> => {
    return Promise.all(
      images.map(image => {
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(image);
        });
      })
    );
  };

  const handleSendMessage = async (content: string, images?: File[]) => {
    if (!selectedModel) {
      alert('Please select a model first');
      return;
    }

    let sessionId = currentSessionId;

    // Create new session if none exists
    if (!sessionId) {
      try {
        const response = await fetch('/api/sessions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: content.length > 50 ? content.substring(0, 50) + '...' : content
          }),
        });

        if (response.ok) {
          const newSession = await response.json();
          setSessions(prev => [newSession, ...prev]);
          setCurrentSessionId(newSession.id);
          sessionId = newSession.id;
        } else {
          throw new Error('Failed to create session');
        }
      } catch (error) {
        console.error('Failed to create session:', error);
        return;
      }
    }

    // Convert images to base64
    let imageUrls: string[] = [];
    if (images && images.length > 0) {
      try {
        imageUrls = await convertImagesToBase64(images);
      } catch (error) {
        console.error('Failed to convert images:', error);
        return;
      }
    }

    // Add user message to UI immediately
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      image_urls: imageUrls.length > 0 ? imageUrls : undefined,
    };

    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      // Use streaming for better UX
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          message: content,
          model: selectedModel,
          sessionId,
          images: imageUrls.length > 0 ? imageUrls : undefined,
        }),
      });

      if (response.ok && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        
        // Create assistant message with animated thinking indicator
        const assistantMessageId = Date.now().toString() + '-assistant';
        const assistantMessage: Message = {
          id: assistantMessageId,
          role: 'assistant',
          content: '💭 Thinking',
          timestamp: new Date().toISOString(),
          model_used: selectedModel,
        };

        setMessages(prev => [...prev, assistantMessage]);

        // Animate thinking dots
        let dotCount = 0;
        const thinkingInterval = setInterval(() => {
          dotCount = (dotCount + 1) % 4;
          const dots = '.'.repeat(dotCount);
          setMessages(prev => prev.map(msg => 
            msg.id === assistantMessageId 
              ? { ...msg, content: `💭 Thinking${dots}` }
              : msg
          ));
        }, 500);

        let fullContent = '';
        let isFirstChunk = true;
        
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            
            const chunk = decoder.decode(value);
            const lines = chunk.split('\n');
            
            for (const line of lines) {
              if (line.startsWith('data: ')) {
                try {
                  const data = JSON.parse(line.slice(6));
                  
                  if (data.type === 'chunk' && data.content) {
                    // Clear thinking animation on first chunk
                    if (isFirstChunk) {
                      clearInterval(thinkingInterval);
                      isFirstChunk = false;
                    }
                    
                    fullContent += data.content;
                    
                    // Update message with streaming content
                    setMessages(prev => prev.map(msg => 
                      msg.id === assistantMessageId 
                        ? { ...msg, content: fullContent }
                        : msg
                    ));
                  }
                  
                  if (data.type === 'complete') {
                    // Update with final data
                    setMessages(prev => prev.map(msg => 
                      msg.id === assistantMessageId 
                        ? { 
                            ...msg, 
                            id: data.messageId,
                            content: data.fullResponse,
                            response_time_ms: data.responseTime,
                            tokens_used: data.tokensUsed 
                          }
                        : msg
                    ));
                    
                    // Update sessions list
                    await loadSessions();
                  }
                  
                  if (data.type === 'error') {
                    throw new Error(data.error);
                  }
                } catch (parseError) {
                  console.error('Failed to parse streaming data:', parseError);
                }
              }
            }
          }
        } finally {
          clearInterval(thinkingInterval);
          reader.releaseLock();
        }
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to send message');
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      
      // Add error message
      const errorMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: 'Sorry, I encountered an error while processing your request. Please try again.',
        timestamp: new Date().toISOString(),
      };
      
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex h-screen bg-background", className)}>
      {/* Sidebar */}
      <Sidebar
        sessions={sessions}
        currentSessionId={currentSessionId || undefined}
        onSessionSelect={handleSessionSelect}
        onNewSession={handleNewSession}
        onDeleteSession={handleDeleteSession}
        isOpen={sidebarOpen}
      />

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Header */}
        <Header
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          isSidebarOpen={sidebarOpen}
        />

        {/* Chat Area */}
        <div className="flex flex-1 min-h-0">
          {/* Messages */}
          <div className="flex flex-1 flex-col min-w-0">
            <MessageDisplay
              messages={messages}
              isLoading={isLoading}
              className="flex-1"
            />
            
            <ChatInput
              onSendMessage={handleSendMessage}
              isLoading={isLoading}
              disabled={!selectedModel}
              placeholder={
                !selectedModel 
                  ? "Select a model to start chatting..." 
                  : "Type your message..."
              }
            />
          </div>

          {/* Right Panel - Model Selector */}
          <div className="w-80 border-l bg-background/50 flex flex-col">
            {/* Model Selector Header */}
            <Collapsible 
              open={modelSelectorOpen} 
              onOpenChange={setModelSelectorOpen}
              className="border-b"
            >
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  className="flex w-full justify-between p-4 h-auto text-left"
                >
                  <div className="flex items-center space-x-2">
                    <Zap className="h-4 w-4" />
                    <span className="font-medium">AI Models</span>
                  </div>
                  {modelSelectorOpen ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </Button>
              </CollapsibleTrigger>
              
              <CollapsibleContent>
                <div className="p-4 border-t bg-muted/30">
                  <ModelSelector
                    models={models}
                    selectedModel={selectedModel}
                    onModelSelect={setSelectedModel}
                    isLoading={isLoading}
                    ollamaStatus={ollamaStatus}
                  />
                </div>
              </CollapsibleContent>
            </Collapsible>

            {/* Additional Settings (Placeholder) */}
            <div className="flex-1 p-4">
              <div className="space-y-4">
                <div className="text-sm font-medium flex items-center space-x-2">
                  <Settings className="h-4 w-4" />
                  <span>Settings</span>
                </div>
                
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>• Model configuration</p>
                  <p>• Temperature settings</p>
                  <p>• Response preferences</p>
                  <p>• Export chat history</p>
                </div>
                
                <Button variant="outline" size="sm" disabled>
                  Coming Soon
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ChatContainer;