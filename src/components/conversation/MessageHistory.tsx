/**
 * MessageHistory Component
 * 
 * Displays user and assistant messages with timestamps.
 * Auto-scrolls to the latest message.
 * Styled with Tailwind for dark mode.
 * 
 * Requirements: 1.2 - Transcribe audio and display in message history
 */

import { useEffect, useRef } from 'react';
import type { ConversationMessage } from '../../types';

export interface MessageHistoryProps {
  messages: ConversationMessage[];
  className?: string;
}

/**
 * Format timestamp for display
 */
function formatTimestamp(date: Date): string {
  return date.toLocaleTimeString([], { 
    hour: '2-digit', 
    minute: '2-digit' 
  });
}

/**
 * Single message bubble component
 */
function MessageBubble({ message }: { message: ConversationMessage }) {
  const isUser = message.role === 'user';
  
  return (
    <div
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-3`}
      role="listitem"
    >
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-2 ${
          isUser
            ? 'bg-emerald-600 text-white rounded-br-md'
            : 'bg-zinc-700 text-zinc-100 rounded-bl-md'
        }`}
        aria-label={`${isUser ? 'Your message' : 'Assistant message'} at ${formatTimestamp(message.timestamp)}`}
      >
        <p className="text-sm leading-relaxed whitespace-pre-wrap">
          {message.content}
        </p>
        <p
          className={`text-xs mt-1 ${
            isUser ? 'text-emerald-200' : 'text-zinc-400'
          }`}
          aria-hidden="true"
        >
          {formatTimestamp(message.timestamp)}
        </p>
      </div>
    </div>
  );
}

/**
 * MessageHistory Component
 * 
 * Renders a scrollable list of conversation messages with auto-scroll
 * to the latest message when new messages arrive.
 */
export function MessageHistory({ messages, className = '' }: MessageHistoryProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  return (
    <div
      ref={containerRef}
      className={`flex-1 overflow-y-auto p-4 ${className}`}
      role="log"
      aria-label="Conversation history"
      aria-live="polite"
      aria-atomic="false"
    >
      {messages.length === 0 ? (
        <div 
          className="flex items-center justify-center h-full text-contrast-low"
          role="status"
          aria-label="No messages yet"
        >
          <p className="text-center">
            Start speaking to report a wildlife sighting...
          </p>
        </div>
      ) : (
        <div 
          role="list"
          aria-label={`${messages.length} conversation messages`}
        >
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}
        </div>
      )}
      {/* Scroll anchor */}
      <div ref={scrollRef} aria-hidden="true" />
    </div>
  );
}

export default MessageHistory;
