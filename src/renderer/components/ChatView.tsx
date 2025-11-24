import React, { useEffect, useRef } from 'react';
import type { ChatMessage } from '../types';
import { MessageBubble } from './MessageBubble';

interface ChatViewProps {
  messages: ChatMessage[];
}

export function ChatView({ messages }: ChatViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new messages / streaming updates
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <div
      ref={scrollRef}
      className="flex-1 overflow-y-auto px-6 py-4 space-y-4"
    >
      {messages.length === 0 && (
        <div className="h-full flex items-center justify-center">
          <div className="text-center max-w-md animate-fade-in">
            <div className="flex justify-center mb-4">
              <div className="teal-dot" />
            </div>
            <h2 className="font-mono text-sm tracking-[0.25em] text-teal mb-3">
              MASTER CONTROL ONLINE
            </h2>
            <p className="text-slate-400 text-sm leading-relaxed">
              The grid is quiet. Send a message to begin. The master conversation
              persists forever — memory, identity, and tool state carry across
              every launch.
            </p>
          </div>
        </div>
      )}

      {messages.map((msg) => (
        <MessageBubble key={msg.id} message={msg} />
      ))}
    </div>
  );
}
