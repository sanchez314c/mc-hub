import React, { useCallback, useEffect, useState } from 'react';

interface LogFile {
  name: string;
  size: number;
  mtime: number;
}

interface LogTail {
  file: string;
  lines: string[];
  mtime: number;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function LogsTab() {
  const [files, setFiles] = useState<LogFile[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [tail, setTail] = useState<LogTail | null>(null);

  const reloadList = useCallback(async () => {
    const list = await window.mchub.logs.list();
    setFiles(list);
    if (!selected && list.length > 0) {
      setSelected(list[0].name);
    }
  }, [selected]);

  const reloadTail = useCallback(async () => {
    if (!selected) return;
    const t = await window.mchub.logs.tail(selected, 300);
    setTail(t);
  }, [selected]);

  useEffect(() => {
    reloadList();
  }, [reloadList]);

  useEffect(() => {
    reloadTail();
    const id = setInterval(reloadTail, 3000);
    return () => clearInterval(id);
  }, [reloadTail]);

  return (
    <div className="flex-1 flex flex-col p-6 min-h-0">
      <header className="mb-4 shrink-0">
        <h1 className="font-mono text-sm tracking-[0.2em] text-teal">LOGS</h1>
        <p className="text-ink-300 text-xs mt-1 font-mono">
          MC Hub service + turn logs from ~/.mc-hub/logs/. Auto-refresh every 3s.
        </p>
      </header>

      <div className="flex-1 grid grid-cols-[220px_1fr] gap-4 min-h-0">
        <div className="flex flex-col min-h-0">
          <div className="font-mono text-[10px] tracking-widest text-ink-300 mb-2 shrink-0">
            FILES · {files.length}
          </div>
          <div className="flex-1 overflow-y-auto space-y-1 pr-2">
            {files.length === 0 && (
              <div className="text-ink-300 text-xs font-mono">No logs yet.</div>
            )}
            {files.map((f) => (
              <button
                key={f.name}
                onClick={() => setSelected(f.name)}
                className={`w-full text-left px-3 py-2 rounded border transition ${
                  selected === f.name
                    ? 'border-teal/40 bg-teal/5'
                    : 'border-glass-edge hover:border-teal/25 hover:bg-glass-hover'
                }`}
              >
                <div className="font-mono text-[11px] text-slate-300 truncate">{f.name}</div>
                <div className="font-mono text-[9px] text-ink-400 mt-0.5">
                  {formatSize(f.size)}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col min-h-0 glass-panel p-0 overflow-hidden">
          <div className="px-4 py-2 border-b border-glass-edge font-mono text-[10px] tracking-widest text-teal shrink-0">
            {selected || 'Select a log file'}
            {tail && (
              <span className="text-ink-300 ml-3">{tail.lines.length} lines</span>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {tail && (
              <pre className="font-mono text-[10px] text-slate-300 whitespace-pre-wrap break-words">
                {tail.lines.join('\n')}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
