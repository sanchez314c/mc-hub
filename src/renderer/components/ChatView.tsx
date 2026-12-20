import React, { useEffect, useRef } from 'react';
import type { ChatMessage, StreamStatus } from '../types';
import { MessageBubble } from './MessageBubble';

interface ChatViewProps {
  messages: ChatMessage[];
  status: StreamStatus;
}

function ThinkingIndicator({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 pl-4 py-2 animate-fade-in">
      <div className="w-3.5 h-3.5 rounded-full border-2 border-teal/25 border-t-teal animate-spin" />
      <span className="font-mono text-[11px] tracking-[0.25em] text-teal/80">
        {label}
      </span>
      <span className="font-mono text-[11px] text-teal/40 animate-pulse">···</span>
    </div>
  );
}

export function ChatView({ messages, status }: ChatViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new messages / streaming updates / status change
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  // Show indicator for the whole turn so the user always has visual
  // feedback that MC is actively responding.
  const showIndicator = status === 'sending' || status === 'streaming';
  const label = status === 'sending' ? 'THINKING' : 'STREAMING';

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

      {showIndicator && <ThinkingIndicator label={label} />}
    </div>
  );
}
