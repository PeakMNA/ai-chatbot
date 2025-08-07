'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { 
  Bot,
  ChevronDown,
  Cpu,
  HardDrive,
  Zap,
  AlertCircle,
  CheckCircle,
  Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OllamaModel {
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
  totalTokensUsed?: number;
}

interface ModelSelectorProps {
  models: OllamaModel[];
  selectedModel?: string;
  onModelSelect: (modelName: string) => void;
  isLoading?: boolean;
  ollamaStatus?: {
    available: boolean;
    version: string | null;
    responseTime: number;
  };
  className?: string;
}

export function ModelSelector({
  models,
  selectedModel,
  onModelSelect,
  isLoading = false,
  ollamaStatus,
  className
}: ModelSelectorProps) {
  const formatFileSize = (bytes: number): string => {
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    if (bytes === 0) return '0 B';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  };

  const getModelFamily = (model: OllamaModel): string => {
    return model.details?.family || 'Unknown';
  };

  const getParameterSize = (model: OllamaModel): string => {
    return model.details?.parameter_size || 'Unknown';
  };

  const getQuantization = (model: OllamaModel): string => {
    return model.details?.quantization_level || 'Unknown';
  };

  if (!ollamaStatus?.available) {
    return (
      <div className={cn("flex items-center space-x-2 p-3 bg-muted/30 rounded-lg", className)}>
        <AlertCircle className="h-4 w-4 text-destructive" />
        <div className="flex-1">
          <p className="text-sm font-medium text-destructive">Ollama Unavailable</p>
          <p className="text-xs text-muted-foreground">
            Please ensure Ollama is running and accessible
          </p>
        </div>
      </div>
    );
  }

  if (models.length === 0) {
    return (
      <div className={cn("flex items-center space-x-2 p-3 bg-muted/30 rounded-lg", className)}>
        <Bot className="h-4 w-4 text-muted-foreground" />
        <div className="flex-1">
          <p className="text-sm font-medium">No Models Available</p>
          <p className="text-xs text-muted-foreground">
            Pull a model using: ollama pull llama3.2
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {/* Status Bar */}
      <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
        <div className="flex items-center space-x-2">
          <CheckCircle className="h-4 w-4 text-green-500" />
          <div>
            <p className="text-sm font-medium">Ollama Connected</p>
            <p className="text-xs text-muted-foreground">
              v{ollamaStatus.version} • {models.length} model{models.length !== 1 ? 's' : ''} • {ollamaStatus.responseTime}ms
            </p>
          </div>
        </div>
        <Badge variant="secondary" className="text-xs">
          Ready
        </Badge>
      </div>

      {/* Model Selection */}
      <div className="space-y-2">
        <label className="text-sm font-medium">Select Model</label>
        <Select
          value={selectedModel || ''}
          onValueChange={onModelSelect}
          disabled={isLoading}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Choose an AI model..." />
          </SelectTrigger>
          <SelectContent>
            {models.map((model) => (
              <ModelItem 
                key={model.name} 
                model={model}
                isSelected={model.name === selectedModel}
              />
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Selected Model Details */}
      {selectedModel && (
        <SelectedModelDetails 
          model={models.find(m => m.name === selectedModel)}
          isLoading={isLoading}
        />
      )}
    </div>
  );
}

interface ModelItemProps {
  model: OllamaModel;
  isSelected: boolean;
}

function ModelItem({ model, isSelected }: ModelItemProps) {
  const formatFileSize = (bytes: number): string => {
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    if (bytes === 0) return '0 B';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <SelectItem value={model.name}>
      <div className="flex items-center justify-between w-full">
        <div className="flex items-center space-x-2">
          <Bot className="h-4 w-4 text-muted-foreground" />
          <div>
            <div className="font-medium">{model.name}</div>
            <div className="text-xs text-muted-foreground">
              {model.details?.parameter_size} • {formatFileSize(model.size)}
            </div>
          </div>
        </div>
        {isSelected && (
          <CheckCircle className="h-4 w-4 text-green-500" />
        )}
      </div>
    </SelectItem>
  );
}

interface SelectedModelDetailsProps {
  model?: OllamaModel;
  isLoading: boolean;
}

function SelectedModelDetails({ model, isLoading }: SelectedModelDetailsProps) {
  if (!model) return null;

  const formatFileSize = (bytes: number): string => {
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    if (bytes === 0) return '0 B';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <div className="space-y-3 p-3 border rounded-lg bg-card">
      <div className="flex items-center justify-between">
        <h4 className="font-medium flex items-center space-x-2">
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Bot className="h-4 w-4" />
          )}
          <span>{model.name}</span>
        </h4>
        <Badge variant="outline">
          {model.details?.family || 'Unknown'}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <Cpu className="h-3 w-3 text-muted-foreground" />
            <span className="text-muted-foreground">Parameters:</span>
            <span>{model.details?.parameter_size || 'Unknown'}</span>
          </div>
          
          <div className="flex items-center space-x-2">
            <HardDrive className="h-3 w-3 text-muted-foreground" />
            <span className="text-muted-foreground">Size:</span>
            <span>{formatFileSize(model.size)}</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <Zap className="h-3 w-3 text-muted-foreground" />
            <span className="text-muted-foreground">Quantization:</span>
            <span>{model.details?.quantization_level || 'Unknown'}</span>
          </div>
          
          <div className="flex items-center space-x-2">
            <span className="text-muted-foreground">Updated:</span>
            <span>{formatDate(model.modified_at)}</span>
          </div>
        </div>
      </div>

      {model.totalTokensUsed !== undefined && model.totalTokensUsed > 0 && (
        <div className="pt-2 border-t">
          <div className="text-xs text-muted-foreground">
            Total tokens used: {model.totalTokensUsed.toLocaleString()}
          </div>
        </div>
      )}
    </div>
  );
}

export default ModelSelector;