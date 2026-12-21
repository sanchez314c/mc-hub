import React, { useCallback, useEffect, useState } from 'react';

interface Heartbeat {
  session_id: string;
  project: string;
  started: string;
  last_beat: string;
  status: string;
  current_task: string;
  recent_actions: string[];
  active_files: string[];
  warnings: string[];
  discoveries: string[];
}

interface MeshEvent {
  type: string;
  session_id: string;
  timestamp: string;
  project: string;
  summary: string;
  details: string;
}

function relTime(iso: string): string {
  if (!iso) return '—';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return `${Math.floor(diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const typeColors: Record<string, string> = {
  discovery: 'text-teal border-teal/40',
  warning: 'text-amber-300 border-amber-300/40',
  blocker: 'text-rose-400 border-rose-400/40',
  completion: 'text-emerald-300 border-emerald-300/40',
  'goal-progress': 'text-teal border-teal/40',
  'goal-status-change': 'text-amber-300 border-amber-300/40',
  codeword: 'text-emerald-300 border-emerald-300/40'
};

export function MeshTab() {
  const [data, setData] = useState<{ heartbeats: Heartbeat[]; events: MeshEvent[] } | null>(null);

  const reload = useCallback(async () => {
    const res = await window.mchub.mesh.read();
    setData(res);
  }, []);

  useEffect(() => {
    reload();
    const id = setInterval(reload, 5000);
    return () => clearInterval(id);
  }, [reload]);

  if (!data) {
    return <div className="flex-1 p-6 text-ink-300 text-sm font-mono">loading…</div>;
  }

  const activeBeats = data.heartbeats.filter((h) => h.status === 'active');
  const idleBeats = data.heartbeats.filter((h) => h.status !== 'active');

  return (
    <div className="flex-1 flex flex-col p-6 min-h-0">
      <header className="mb-5 shrink-0">
        <h1 className="font-mono text-sm tracking-[0.2em] text-teal">MESH</h1>
        <p className="text-ink-300 text-xs mt-1 font-mono">
          Active sibling sessions and cross-session event stream.
        </p>
      </header>

      <div className="flex-1 grid grid-cols-2 gap-4 min-h-0">
        <section className="flex flex-col min-h-0">
          <h2 className="font-mono text-[10px] tracking-widest text-ink-300 mb-2 shrink-0">
            HEARTBEATS · {activeBeats.length} ACTIVE · {idleBeats.length} IDLE
          </h2>
          <div className="flex-1 overflow-y-auto space-y-2 pr-2">
            {activeBeats.length === 0 && idleBeats.length === 0 && (
              <div className="text-ink-300 text-sm">No sessions.</div>
            )}
            {activeBeats.concat(idleBeats).map((h) => (
              <div key={h.session_id} className="glass-panel p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`font-mono text-[9px] tracking-widest px-2 py-0.5 rounded border uppercase ${
                      h.status === 'active'
                        ? 'text-teal border-teal/40 bg-teal/10'
                        : 'text-ink-300 border-glass-edge'
                    }`}
                  >
                    {h.status}
                  </span>
                  <span className="font-mono text-[10px] text-slate-300">
                    {h.session_id.slice(0, 8)}…
                  </span>
                  <span className="font-mono text-[10px] text-ink-300 ml-auto">
                    {relTime(h.last_beat)}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-ink-300 truncate">{h.project}</div>
                {h.current_task && (
                  <div className="mt-1 text-xs text-slate-300">{h.current_task}</div>
                )}
                {h.recent_actions?.length > 0 && (
                  <div className="mt-2 space-y-0.5">
                    {h.recent_actions.slice(0, 3).map((a, i) => (
                      <div key={i} className="font-mono text-[10px] text-ink-300 truncate">
                        · {a}
                      </div>
                    ))}
                  </div>
                )}
                {h.warnings?.length > 0 && (
                  <div className="mt-2 text-amber-300 text-[10px]">
                    Warnings: {h.warnings.join(', ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col min-h-0">
          <h2 className="font-mono text-[10px] tracking-widest text-ink-300 mb-2 shrink-0">
            EVENT STREAM · LAST {data.events.length}
          </h2>
          <div className="flex-1 overflow-y-auto space-y-2 pr-2">
            {data.events.length === 0 && (
              <div className="text-ink-300 text-sm">No events.</div>
            )}
            {data.events.map((e, i) => {
              const color = typeColors[e.type] || 'text-ink-300 border-glass-edge';
              return (
                <div key={i} className="glass-panel p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`font-mono text-[9px] tracking-widest px-2 py-0.5 rounded border uppercase ${color}`}
                    >
                      {e.type}
                    </span>
                    <span className="font-mono text-[10px] text-slate-300">
                      {(e.session_id || '').slice(0, 8)}…
                    </span>
                    <span className="font-mono text-[10px] text-ink-300 ml-auto">
                      {relTime(e.timestamp)}
                    </span>
                  </div>
                  <div className="text-slate-300 text-xs">{e.summary}</div>
                  {e.details && (
                    <div className="mt-1 text-ink-300 text-[11px] font-mono truncate">
                      {e.details}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
