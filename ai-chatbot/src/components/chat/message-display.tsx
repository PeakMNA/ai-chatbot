'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Copy,
  User,
  Bot,
  Check,
  Image as ImageIcon,
  Clock
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  image_urls?: string[];
  model_used?: string;
  tokens_used?: number;
  response_time_ms?: number;
}

interface MessageDisplayProps {
  messages: Message[];
  isLoading?: boolean;
  className?: string;
}

export function MessageDisplay({ 
  messages, 
  isLoading = false,
  className 
}: MessageDisplayProps) {
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  React.useEffect(() => {
    scrollToBottom();
  }, [messages]);

  if (messages.length === 0 && !isLoading) {
    return (
      <div className={cn("flex flex-1 items-center justify-center", className)}>
        <div className="text-center space-y-4 max-w-md">
          <div className="flex justify-center">
            <div className="rounded-full bg-primary/10 p-4">
              <Bot className="h-8 w-8 text-primary" />
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">Start a conversation</h3>
            <p className="text-sm text-muted-foreground">
              Send a message to get started with your AI assistant.
              You can also upload images for analysis.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ScrollArea className={cn("flex-1 px-4", className)}>
      <div className="space-y-6 py-4">
        {messages.map((message) => (
          <MessageItem
            key={message.id}
            message={message}
          />
        ))}
        
        {isLoading && (
          <div className="flex items-start space-x-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
              <Bot className="h-4 w-4 text-primary" />
            </div>
            <div className="flex-1 space-y-2">
              <div className="flex items-center space-x-2">
                <div className="text-sm font-medium">Assistant</div>
                <div className="flex items-center space-x-1 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  <span>Thinking...</span>
                </div>
              </div>
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-primary/60 rounded-full animate-pulse" />
                <div className="w-2 h-2 bg-primary/60 rounded-full animate-pulse [animation-delay:0.2s]" />
                <div className="w-2 h-2 bg-primary/60 rounded-full animate-pulse [animation-delay:0.4s]" />
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>
    </ScrollArea>
  );
}

// Function to render message content with thinking formatting
function renderMessageContent(content: string, isUser: boolean) {
  if (isUser) {
    return content;
  }

  // Check if content contains thinking process
  if (content.includes('🤔 **Thinking:**')) {
    const parts = content.split(/(?=🤔 \*\*Thinking:\*\*)/);
    
    return (
      <div className="space-y-3">
        {parts.map((part, index) => {
          if (part.trim().startsWith('🤔 **Thinking:**')) {
            // This is a thinking section
            const thinkingContent = part.replace('🤔 **Thinking:**', '').trim();
            return (
              <div key={index} className="border-l-2 border-blue-400 pl-3 bg-blue-50/50 py-2 rounded-r">
                <div className="text-xs font-medium text-blue-600 mb-1 flex items-center space-x-1">
                  <span>🤔</span>
                  <span>Thinking Process</span>
                </div>
                <div className="text-sm text-blue-800/80 italic">
                  {thinkingContent}
                </div>
              </div>
            );
          } else if (part.trim()) {
            // This is regular content
            return (
              <div key={index} className="text-foreground">
                {part.trim()}
              </div>
            );
          }
          return null;
        })}
      </div>
    );
  }
  
  return content;
}

interface MessageItemProps {
  message: Message;
}

function MessageItem({ message }: MessageItemProps) {
  const [copied, setCopied] = React.useState(false);
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy text:', error);
    }
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  if (isSystem) {
    return (
      <div className="flex justify-center">
        <div className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className={cn(
      "group flex items-start space-x-3",
      isUser ? "flex-row-reverse space-x-reverse" : ""
    )}>
      {/* Avatar */}
      <div className={cn(
        "flex h-8 w-8 items-center justify-center rounded-full flex-shrink-0",
        isUser ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
      )}>
        {isUser ? (
          <User className="h-4 w-4" />
        ) : (
          <Bot className="h-4 w-4" />
        )}
      </div>

      {/* Message Content */}
      <div className={cn(
        "flex-1 space-y-2 max-w-[85%]",
        isUser ? "flex flex-col items-end" : ""
      )}>
        {/* Header */}
        <div className={cn(
          "flex items-center space-x-2",
          isUser ? "flex-row-reverse space-x-reverse" : ""
        )}>
          <div className="text-sm font-medium">
            {isUser ? "You" : "Assistant"}
          </div>
          <div className="text-xs text-muted-foreground">
            {formatTime(message.timestamp)}
          </div>
          {message.model_used && !isUser && (
            <div className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
              {message.model_used}
            </div>
          )}
        </div>

        {/* Images */}
        {message.image_urls && message.image_urls.length > 0 && (
          <div className="space-y-2">
            {message.image_urls.map((imageUrl, index) => (
              <div
                key={index}
                className="relative rounded-lg border overflow-hidden max-w-sm"
              >
                <img
                  src={imageUrl}
                  alt={`Uploaded image ${index + 1}`}
                  className="w-full h-auto"
                  loading="lazy"
                />
                <div className="absolute top-2 right-2 bg-black/50 text-white rounded p-1">
                  <ImageIcon className="h-3 w-3" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Message Content */}
        <div className={cn(
          "rounded-lg px-4 py-3 text-sm relative group/message",
          isUser 
            ? "bg-primary text-primary-foreground" 
            : "bg-muted"
        )}>
          <div className="whitespace-pre-wrap break-words">
            {renderMessageContent(message.content, isUser)}
          </div>

          {/* Copy Button */}
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "absolute top-2 right-2 h-6 w-6 opacity-0 group-hover/message:opacity-100 transition-opacity",
              isUser 
                ? "text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/10" 
                : "text-muted-foreground hover:text-foreground hover:bg-background/50"
            )}
            onClick={handleCopy}
            title="Copy message"
          >
            {copied ? (
              <Check className="h-3 w-3" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </Button>
        </div>

        {/* Metadata */}
        {!isUser && (message.tokens_used || message.response_time_ms) && (
          <div className="flex items-center space-x-4 text-xs text-muted-foreground">
            {message.tokens_used && (
              <span>{message.tokens_used} tokens</span>
            )}
            {message.response_time_ms && (
              <span>{Math.round(message.response_time_ms)}ms</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default MessageDisplay;