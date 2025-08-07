'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { 
  Bot,
  Settings,
  History,
  Menu,
  X
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface HeaderProps {
  onToggleSidebar?: () => void;
  isSidebarOpen?: boolean;
  className?: string;
}

export function Header({ 
  onToggleSidebar, 
  isSidebarOpen = false,
  className 
}: HeaderProps) {
  return (
    <header className={cn(
      "sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
      className
    )}>
      <div className="container flex h-14 max-w-screen-2xl items-center justify-between px-4">
        {/* Left section - Logo and title */}
        <div className="flex items-center space-x-3">
          {/* Mobile sidebar toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={onToggleSidebar}
            aria-label="Toggle sidebar"
          >
            {isSidebarOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>

          {/* Logo and title */}
          <div className="flex items-center space-x-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <Bot className="h-5 w-5 text-primary" />
            </div>
            <div className="flex flex-col">
              <h1 className="text-sm font-semibold leading-tight">
                AI Chat
              </h1>
              <p className="text-xs text-muted-foreground leading-tight">
                Powered by Ollama
              </p>
            </div>
          </div>
        </div>

        {/* Right section - Actions */}
        <div className="flex items-center space-x-2">
          {/* Desktop navigation buttons */}
          <div className="hidden md:flex items-center space-x-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2"
            >
              <History className="h-4 w-4 mr-1.5" />
              History
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2"
            >
              <Settings className="h-4 w-4 mr-1.5" />
              Settings
            </Button>
          </div>

          {/* Theme toggle */}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export default Header;