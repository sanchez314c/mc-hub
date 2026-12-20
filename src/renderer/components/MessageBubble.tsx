import React from 'react';
import type { ChatMessage } from '../types';
import { ToolCallCard } from './ToolCallCard';
import { ThinkingBlock } from './ThinkingBlock';

interface MessageBubbleProps {
  message: ChatMessage;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

/**
 * Very light markdown-ish formatting — we keep it safe by splitting text
 * into plain segments and code fences. No HTML injection.
 */
function renderText(text: string): React.ReactNode {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((part, i) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const inner = part.slice(3, -3);
      const firstNl = inner.indexOf('\n');
      const code = firstNl >= 0 ? inner.slice(firstNl + 1) : inner;
      return (
        <pre
          key={i}
          className="bg-ink-900/80 border border-glass-edge rounded-lg px-3 py-2 my-2 overflow-x-auto text-[12px] font-mono text-slate-200 whitespace-pre-wrap break-words"
        >
          {code}
        </pre>
      );
    }
    // Inline code handling
    const inlineParts = part.split(/(`[^`]+`)/g);
    return (
      <span key={i}>
        {inlineParts.map((p, j) => {
          if (p.startsWith('`') && p.endsWith('`') && p.length > 2) {
            return (
              <code
                key={j}
                className="bg-ink-900/60 text-teal px-1.5 py-0.5 rounded font-mono text-[12px]"
              >
                {p.slice(1, -1)}
              </code>
            );
          }
          return <span key={j}>{p}</span>;
        })}
      </span>
    );
  });
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <div
      className={`flex animate-fade-in ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} max-w-[86%]`}>
        <div className="flex items-center gap-2 mb-1 px-1">
          <span className="font-mono text-[10px] tracking-widest text-ink-300">
            {isUser ? 'USER' : 'MASTER CONTROL'}
          </span>
          <span className="font-mono text-[10px] text-ink-400">
            {formatTime(message.timestamp)}
          </span>
          {message.streaming && (
            <span className="font-mono text-[10px] text-teal animate-pulse">
              STREAMING…
            </span>
          )}
        </div>

        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed break-words ${
            isUser
              ? 'bg-teal/10 border border-teal/25 text-slate-100'
              : 'glass-panel text-slate-200'
          }`}
        >
          {message.blocks.map((block, i) => {
            if (block.type === 'text') {
              return (
                <div key={i} className="whitespace-pre-wrap">
                  {renderText(block.text)}
                </div>
              );
            }
            if (block.type === 'tool') {
              return <ToolCallCard key={block.call.id || i} call={block.call} />;
            }
            if (block.type === 'thinking') {
              return (
                <ThinkingBlock
                  key={i}
                  text={block.text}
                  streaming={message.streaming}
                />
              );
            }
            return null;
          })}
          {message.blocks.length === 0 && message.streaming && (
            <div className="flex items-center gap-2">
              <span className="teal-dot" />
              <span className="text-ink-300 font-mono text-xs">thinking…</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
