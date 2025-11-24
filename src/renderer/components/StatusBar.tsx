import React from 'react';
import type { StreamStatus, ChatMessage } from '../types';

interface StatusBarProps {
  status: StreamStatus;
  messages: ChatMessage[];
  error: string | null;
  workingDir: string;
}

export function StatusBar({ status, messages, error, workingDir }: StatusBarProps) {
  const lastWithMeta = [...messages].reverse().find((m) => m.meta);
  const cost = lastWithMeta?.meta?.costUsd;
  const duration = lastWithMeta?.meta?.durationMs;

  return (
    <footer className="flex items-center justify-between h-7 px-4 border-t border-glass-edge bg-ink-800/40 backdrop-blur-glass shrink-0 font-mono text-[10px] text-ink-300 tracking-wider">
      <div className="flex items-center gap-4">
        <span>MESSAGES {messages.length}</span>
        <span className="text-ink-400">•</span>
        <span className="truncate max-w-[340px]" title={workingDir}>
          CWD {workingDir}
        </span>
      </div>

      <div className="flex items-center gap-4">
        {error && <span className="text-rose-400 truncate max-w-[360px]">{error}</span>}
        {typeof cost === 'number' && (
          <span>
            LAST TURN ${cost.toFixed(4)}
            {typeof duration === 'number' && ` · ${(duration / 1000).toFixed(1)}s`}
          </span>
        )}
        <span
          className={
            status === 'idle'
              ? 'text-ink-300'
              : status === 'error'
                ? 'text-rose-400'
                : 'text-teal'
          }
        >
          {status.toUpperCase()}
        </span>
      </div>
    </footer>
  );
}
