import React, { useCallback, useEffect, useState } from 'react';

interface MemoryEntry {
  id?: string;
  text?: string;
  summary?: string;
  content?: string;
  timestamp?: string;
  [k: string]: unknown;
}

function extractText(e: MemoryEntry): string {
  return (e.summary || e.content || e.text || JSON.stringify(e)).toString();
}

export function MemoryTab() {
  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState<MemoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MemoryEntry | null>(null);

  const load = useCallback(async (q?: string) => {
    setLoading(true);
    const list = await window.mchub.memory.list(q);
    setEntries(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const handle = setTimeout(() => load(query || undefined), 250);
    return () => clearTimeout(handle);
  }, [query, load]);

  return (
    <div className="flex-1 flex flex-col p-6 min-h-0">
      <header className="mb-4 shrink-0">
        <h1 className="font-mono text-sm tracking-[0.2em] text-teal">MEMORY</h1>
        <p className="text-ink-300 text-xs mt-1 font-mono">
          Semantic memory store from ~/.claude-buddy/memory/entries/
        </p>
      </header>

      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search memory…"
        className="w-full bg-ink-900/60 border border-glass-edge rounded px-4 py-2 text-sm text-slate-100 outline-none focus:border-teal/50 mb-4 shrink-0 font-mono"
      />

      <div className="flex-1 grid grid-cols-[1fr_1.3fr] gap-4 min-h-0">
        <div className="flex flex-col min-h-0">
          <div className="font-mono text-[10px] tracking-widest text-ink-300 mb-2 shrink-0">
            {loading ? 'loading…' : `${entries.length} entries`}
          </div>
          <div className="flex-1 overflow-y-auto space-y-1 pr-2">
            {entries.map((e, i) => {
              const text = extractText(e).slice(0, 140);
              const isSelected = selected === e;
              return (
                <button
                  key={(e.id as string) || i}
                  onClick={() => setSelected(e)}
                  className={`w-full text-left px-3 py-2 rounded border transition ${
                    isSelected
                      ? 'border-teal/40 bg-teal/5'
                      : 'border-glass-edge hover:border-teal/25 hover:bg-glass-hover'
                  }`}
                >
                  <div className="text-slate-300 text-xs line-clamp-2">{text}</div>
                  {e.timestamp && (
                    <div className="font-mono text-[9px] text-ink-400 mt-1">
                      {new Date(e.timestamp as string).toLocaleString('en-US', { hour12: false })}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="glass-panel p-4 overflow-y-auto">
          {!selected ? (
            <div className="text-ink-300 text-sm">Select an entry to view.</div>
          ) : (
            <pre className="font-mono text-[11px] text-slate-300 whitespace-pre-wrap break-words">
              {JSON.stringify(selected, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
