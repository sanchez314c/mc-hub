import React, { useState } from 'react';

interface ThinkingBlockProps {
  text: string;
  streaming?: boolean;
}

export function ThinkingBlock({ text, streaming }: ThinkingBlockProps) {
  const [open, setOpen] = useState(false);
  const chars = text.length;

  return (
    <div className="my-1.5 border-l-2 border-teal/20 pl-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 text-left text-teal/60 hover:text-teal transition font-mono text-[10px] tracking-[0.25em]"
      >
        <span className="inline-block w-3 text-center">{open ? '▾' : '▸'}</span>
        <span>REASONING</span>
        <span className="text-ink-300 normal-case tracking-normal">
          · {chars} chars{streaming ? ' · live' : ''}
        </span>
        {streaming && (
          <span className="w-1.5 h-1.5 rounded-full bg-teal animate-pulse" />
        )}
      </button>
      {open && (
        <pre className="mt-2 text-[11px] text-slate-400/90 whitespace-pre-wrap break-words font-mono leading-relaxed italic max-h-96 overflow-y-auto">
          {text}
        </pre>
      )}
    </div>
  );
}
