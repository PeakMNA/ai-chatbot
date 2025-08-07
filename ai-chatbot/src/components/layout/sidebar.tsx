'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  PlusCircle,
  MessageSquare,
  Trash2,
  MoreHorizontal,
  Settings,
  History
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChatSession {
  id: string;
  title: string;
  updated_at: string;
  messageCount?: number;
}

interface SidebarProps {
  sessions: ChatSession[];
  currentSessionId?: string;
  onSessionSelect: (sessionId: string) => void;
  onNewSession: () => void;
  onDeleteSession?: (sessionId: string) => void;
  isOpen?: boolean;
  className?: string;
}

export function Sidebar({
  sessions,
  currentSessionId,
  onSessionSelect,
  onNewSession,
  onDeleteSession,
  isOpen = true,
  className
}: SidebarProps) {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
      return 'Today';
    } else if (days === 1) {
      return 'Yesterday';
    } else if (days < 7) {
      return `${days} days ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const groupSessionsByDate = (sessions: ChatSession[]) => {
    const groups: { [key: string]: ChatSession[] } = {};
    
    sessions.forEach(session => {
      const date = formatDate(session.updated_at);
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(session);
    });

    return groups;
  };

  const sessionGroups = groupSessionsByDate(sessions);

  return (
    <aside className={cn(
      "flex h-full w-64 flex-col border-r bg-background",
      !isOpen && "hidden",
      className
    )}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center space-x-2">
          <History className="h-5 w-5 text-muted-foreground" />
          <span className="font-medium">Chat History</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={onNewSession}
          title="New chat"
        >
          <PlusCircle className="h-4 w-4" />
        </Button>
      </div>

      {/* Sessions List */}
      <ScrollArea className="flex-1 px-3 py-2">
        {Object.keys(sessionGroups).length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-center">
            <MessageSquare className="h-8 w-8 text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">
              No chat sessions yet
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={onNewSession}
              className="mt-2"
            >
              Start your first chat
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(sessionGroups).map(([date, groupSessions]) => (
              <div key={date}>
                <h3 className="px-2 py-1 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {date}
                </h3>
                <div className="space-y-1">
                  {groupSessions.map((session) => (
                    <SessionItem
                      key={session.id}
                      session={session}
                      isActive={session.id === currentSessionId}
                      onSelect={() => onSessionSelect(session.id)}
                      onDelete={onDeleteSession ? () => onDeleteSession(session.id) : undefined}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Footer */}
      <div className="border-t p-3">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start h-8"
        >
          <Settings className="h-4 w-4 mr-2" />
          Settings
        </Button>
      </div>
    </aside>
  );
}

interface SessionItemProps {
  session: ChatSession;
  isActive: boolean;
  onSelect: () => void;
  onDelete?: () => void;
}

function SessionItem({ session, isActive, onSelect, onDelete }: SessionItemProps) {
  const [showActions, setShowActions] = React.useState(false);

  return (
    <div
      className={cn(
        "group relative flex items-center w-full rounded-md p-2 text-left text-sm transition-colors hover:bg-accent",
        isActive && "bg-accent text-accent-foreground"
      )}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      <button
        onClick={onSelect}
        className="flex-1 truncate text-left"
        title={session.title}
      >
        <div className="flex items-center space-x-2">
          <MessageSquare className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
          <span className="truncate">{session.title}</span>
        </div>
        {session.messageCount !== undefined && (
          <div className="text-xs text-muted-foreground mt-0.5">
            {session.messageCount} message{session.messageCount !== 1 ? 's' : ''}
          </div>
        )}
      </button>

      {/* Actions */}
      {showActions && onDelete && (
        <div className="flex items-center space-x-1 ml-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={(e) => {
              e.stopPropagation();
              // Show confirmation or call onDelete directly
              if (window.confirm('Delete this chat session?')) {
                onDelete();
              }
            }}
            title="Delete session"
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      )}
    </div>
  );
}

export default Sidebar;