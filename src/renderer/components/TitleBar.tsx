import React from 'react';
import type { StreamStatus } from '../types';

interface TitleBarProps {
  status: StreamStatus;
  onAbout: () => void;
  onReset: () => void;
  onAbort: () => void;
  sessionId: string;
}

const statusLabel: Record<StreamStatus, string> = {
  idle: 'IDLE',
  sending: 'DISPATCHING',
  streaming: 'RECEIVING',
  error: 'ERROR'
};

export function TitleBar({ status, onAbout, onReset, onAbort, sessionId }: TitleBarProps) {
  return (
    <header className="drag-region flex items-center justify-between px-6 h-11 border-b border-glass-edge bg-ink-800/60 backdrop-blur-glass shrink-0">
      <div className="flex items-center gap-3">
        <div className="teal-dot" />
        <span className="font-mono text-xs tracking-[0.2em] text-teal uppercase">
          MC HUB
        </span>
        <span className="text-ink-300 font-mono text-xs">
          {sessionId.slice(0, 8)}…{sessionId.slice(-4)}
        </span>
      </div>

      <div className="no-drag flex items-center gap-4">
        <div className="flex items-center gap-2 font-mono text-[10px] tracking-widest">
          <span
            className={
              status === 'idle'
                ? 'text-ink-300'
                : status === 'error'
                  ? 'text-rose-400'
                  : 'text-teal'
            }
          >
            {statusLabel[status]}
          </span>
        </div>

        {(status === 'streaming' || status === 'sending') && (
          <button
            onClick={onAbort}
            className="no-drag font-mono text-[10px] tracking-widest text-rose-400 hover:text-rose-300 px-2 py-1 border border-rose-400/30 rounded hover:bg-rose-400/10 transition"
          >
            ABORT
          </button>
        )}

        <button
          onClick={onReset}
          className="no-drag font-mono text-[10px] tracking-widest text-ink-300 hover:text-teal transition"
          title="Fork a new master session"
        >
          RESET
        </button>

        <button
          onClick={onAbout}
          className="no-drag font-mono text-[10px] tracking-widest text-ink-300 hover:text-teal transition"
        >
          ABOUT
        </button>
      </div>
    </header>
  );
}
