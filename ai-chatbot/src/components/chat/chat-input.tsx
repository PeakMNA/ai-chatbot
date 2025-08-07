'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { 
  Send,
  Paperclip,
  X,
  Image as ImageIcon,
  Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChatInputProps {
  onSendMessage: (message: string, images?: File[]) => void;
  isLoading?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

export function ChatInput({
  onSendMessage,
  isLoading = false,
  disabled = false,
  placeholder = "Type your message...",
  className
}: ChatInputProps) {
  const [message, setMessage] = React.useState('');
  const [selectedImages, setSelectedImages] = React.useState<File[]>([]);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!message.trim() && selectedImages.length === 0) return;
    if (isLoading || disabled) return;

    onSendMessage(message.trim(), selectedImages.length > 0 ? selectedImages : undefined);
    setMessage('');
    setSelectedImages([]);
    
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessage(e.target.value);
    
    // Auto-resize textarea
    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validImages = files.filter(file => {
      // Check file type
      if (!file.type.startsWith('image/')) return false;
      // Check file size (10MB max)
      if (file.size > 10 * 1024 * 1024) return false;
      return true;
    });

    setSelectedImages(prev => [...prev, ...validImages].slice(0, 4)); // Max 4 images
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeImage = (index: number) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
  };

  const openFileDialog = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className={cn("border-t bg-background p-4", className)}>
      {/* Image Preview */}
      {selectedImages.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {selectedImages.map((image, index) => (
            <div key={index} className="relative">
              <div className="relative w-16 h-16 rounded-lg overflow-hidden border bg-muted">
                <img
                  src={URL.createObjectURL(image)}
                  alt={`Selected image ${index + 1}`}
                  className="w-full h-full object-cover"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-background border shadow-sm"
                  onClick={() => removeImage(index)}
                  disabled={isLoading || disabled}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
              <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-xs p-1 rounded-b-lg">
                <div className="flex items-center justify-center">
                  <ImageIcon className="h-2.5 w-2.5" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="flex items-end space-x-2">
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleImageSelect}
          className="hidden"
        />

        {/* Attach button */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="mb-2"
          onClick={openFileDialog}
          disabled={isLoading || disabled || selectedImages.length >= 4}
          title="Attach images (max 4)"
        >
          <Paperclip className="h-4 w-4" />
        </Button>

        {/* Text input */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={message}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={isLoading || disabled}
            className={cn(
              "w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm",
              "placeholder:text-muted-foreground",
              "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
              "disabled:cursor-not-allowed disabled:opacity-50",
              "min-h-[40px] max-h-[120px]"
            )}
            rows={1}
          />
        </div>

        {/* Send button */}
        <Button
          type="submit"
          size="icon"
          disabled={(!message.trim() && selectedImages.length === 0) || isLoading || disabled}
          className="mb-2"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </form>

      {/* Helper text */}
      {selectedImages.length > 0 && (
        <div className="mt-2 text-xs text-muted-foreground">
          {selectedImages.length}/4 images selected • Press Enter to send, Shift+Enter for new line
        </div>
      )}
      {selectedImages.length === 0 && (
        <div className="mt-2 text-xs text-muted-foreground">
          Press Enter to send, Shift+Enter for new line • Attach images for analysis
        </div>
      )}
    </div>
  );
}

export default ChatInput;