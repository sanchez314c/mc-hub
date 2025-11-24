import React, { useState } from 'react';
import type { ChatToolCall } from '../types';

interface ToolCallCardProps {
  call: ChatToolCall;
}

function truncate(str: string, max = 400): string {
  if (str.length <= max) return str;
  return str.slice(0, max) + `… (+${str.length - max} chars)`;
}

function formatValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val;
  try {
    return JSON.stringify(val, null, 2);
  } catch {
    return String(val);
  }
}

export function ToolCallCard({ call }: ToolCallCardProps) {
  const [expanded, setExpanded] = useState(false);
  const statusColor = call.isError
    ? 'text-rose-400 border-rose-400/30'
    : call.pending
      ? 'text-amber-300 border-amber-300/30'
      : 'text-teal border-teal/30';

  const statusLabel = call.isError ? 'ERROR' : call.pending ? 'RUNNING' : 'OK';

  const inputStr = formatValue(call.input);
  const resultStr = formatValue(call.result);

  return (
    <div className="glass-panel my-2 overflow-hidden">
      <button
        onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-center justify-between px-4 py-2 hover:bg-glass-hover transition"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className={`font-mono text-[10px] tracking-widest px-2 py-0.5 rounded border ${statusColor}`}>
            {statusLabel}
          </span>
          <span className="font-mono text-xs text-teal">{call.name}</span>
          {!expanded && (
            <span className="font-mono text-[11px] text-ink-300 truncate">
              {truncate(inputStr.split('\n')[0] || '', 120)}
            </span>
          )}
        </div>
        <span className="text-ink-300 text-xs ml-2 shrink-0">
          {expanded ? '▾' : '▸'}
        </span>
      </button>

      {expanded && (
        <div className="px-4 pb-3 pt-1 border-t border-glass-edge font-mono text-[11px] space-y-2">
          <div>
            <div className="text-ink-300 tracking-widest text-[9px] mb-1">INPUT</div>
            <pre className="bg-ink-900/60 rounded px-3 py-2 text-slate-300 whitespace-pre-wrap break-words overflow-x-auto">
              {truncate(inputStr, 2000) || '(empty)'}
            </pre>
          </div>
          {call.result !== undefined && (
            <div>
              <div className="text-ink-300 tracking-widest text-[9px] mb-1">OUTPUT</div>
              <pre
                className={`bg-ink-900/60 rounded px-3 py-2 whitespace-pre-wrap break-words overflow-x-auto ${
                  call.isError ? 'text-rose-300' : 'text-slate-300'
                }`}
              >
                {truncate(resultStr, 4000) || '(empty)'}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
