import React, { useCallback, useEffect, useState } from 'react';

type GoalStatus = 'active' | 'paused' | 'done' | 'blocked';

interface Goal {
  id: string;
  title: string;
  objective: string;
  status: GoalStatus;
  priority: number;
  created: string;
  updated: string;
  lastRun: string | null;
  runCount: number;
  progress: { summary: string; nextStep: string; percentComplete: number };
  constraints: { maxCostUsd: number; timeoutSec: number; timeWindow: string };
  sessionId: string;
  log: Array<{
    timestamp: string;
    action: string;
    output: string;
    costUsd?: number;
    durationMs?: number;
  }>;
  blockReason?: string;
}

const statusColors: Record<GoalStatus, string> = {
  active: 'text-teal border-teal/40 bg-teal/10',
  paused: 'text-amber-300 border-amber-300/40 bg-amber-300/10',
  done: 'text-emerald-300 border-emerald-300/40 bg-emerald-300/10',
  blocked: 'text-rose-400 border-rose-400/40 bg-rose-400/10'
};

function formatTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', { hour12: false });
}

function relTime(iso: string | null): string {
  if (!iso) return 'never';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return `${Math.floor(diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function GoalsTab() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [running, setRunning] = useState<string | null>(null);
  const [runOutput, setRunOutput] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    const list = await window.mchub.goals.list();
    setGoals(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
    const id = setInterval(reload, 8000);
    return () => clearInterval(id);
  }, [reload]);

  const setStatus = async (g: Goal, status: GoalStatus) => {
    await window.mchub.goals.update(g.id, { status });
    reload();
  };

  const remove = async (g: Goal) => {
    if (!confirm(`Delete goal "${g.title}"? This cannot be undone.`)) return;
    await window.mchub.goals.delete(g.id);
    reload();
  };

  const runNow = async (g: Goal) => {
    setRunning(g.id);
    setRunOutput(null);
    const res = await window.mchub.goals.runNow(g.id);
    setRunning(null);
    setRunOutput(res.output.slice(-3000));
    reload();
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 p-6 space-y-4 overflow-hidden">
      <header className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="font-mono text-sm tracking-[0.2em] text-teal">GOALS</h1>
          <p className="text-ink-300 text-xs mt-1 font-mono">
            Autonomous objectives. Runner fires every 10 min. One turn per tick.
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="font-mono text-[11px] tracking-widest px-3 py-2 rounded border border-teal/40 text-teal hover:bg-teal/10 transition"
        >
          + NEW GOAL
        </button>
      </header>

      <div className="flex-1 overflow-y-auto space-y-2 pr-2">
        {loading && goals.length === 0 && (
          <div className="text-ink-300 text-sm font-mono">loading…</div>
        )}
        {!loading && goals.length === 0 && (
          <div className="glass-panel p-6 text-center">
            <p className="text-slate-300 text-sm">No goals yet.</p>
            <p className="text-ink-300 text-xs mt-2 font-mono">
              Click + NEW GOAL to set one. The runner wakes every 10 minutes and works on active goals.
            </p>
          </div>
        )}
        {goals.map((g) => {
          const pct = g.progress?.percentComplete ?? 0;
          const open = expanded === g.id;
          return (
            <div key={g.id} className="glass-panel overflow-hidden">
              <button
                onClick={() => setExpanded(open ? null : g.id)}
                className="w-full px-4 py-3 flex items-start gap-3 hover:bg-glass-hover transition text-left"
              >
                <span
                  className={`font-mono text-[9px] tracking-widest px-2 py-0.5 rounded border uppercase ${statusColors[g.status]}`}
                >
                  {g.status}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <span className="text-slate-100 text-sm font-medium truncate">{g.title}</span>
                    <span className="font-mono text-[10px] text-ink-300 shrink-0">
                      p{g.priority} · {g.runCount} turn{g.runCount !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex-1 h-1 rounded bg-ink-700 overflow-hidden">
                      <div
                        className="h-full bg-teal transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-ink-300 w-8 text-right">{pct}%</span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-ink-300">
                    last run {relTime(g.lastRun)}{' '}
                    {g.progress?.nextStep && <span>· next: {g.progress.nextStep.slice(0, 70)}</span>}
                  </div>
                </div>
                <span className="text-ink-300 text-xs shrink-0 mt-1">{open ? '▾' : '▸'}</span>
              </button>

              {open && (
                <div className="px-4 pb-4 pt-1 border-t border-glass-edge space-y-3 font-mono text-[11px]">
                  <div>
                    <div className="text-ink-300 tracking-widest text-[9px] mb-1">OBJECTIVE</div>
                    <pre className="bg-ink-900/60 rounded px-3 py-2 text-slate-300 whitespace-pre-wrap max-h-40 overflow-y-auto">
                      {g.objective}
                    </pre>
                  </div>

                  {g.progress?.summary && (
                    <div>
                      <div className="text-ink-300 tracking-widest text-[9px] mb-1">PROGRESS</div>
                      <pre className="bg-ink-900/60 rounded px-3 py-2 text-slate-300 whitespace-pre-wrap max-h-40 overflow-y-auto">
                        {g.progress.summary}
                      </pre>
                    </div>
                  )}

                  {g.blockReason && (
                    <div>
                      <div className="text-rose-400 tracking-widest text-[9px] mb-1">BLOCKED</div>
                      <pre className="bg-rose-400/10 rounded px-3 py-2 text-rose-300 whitespace-pre-wrap">
                        {g.blockReason}
                      </pre>
                    </div>
                  )}

                  {g.log && g.log.length > 0 && (
                    <div>
                      <div className="text-ink-300 tracking-widest text-[9px] mb-1">
                        RECENT LOG ({g.log.length})
                      </div>
                      <div className="bg-ink-900/60 rounded px-3 py-2 space-y-1 max-h-48 overflow-y-auto">
                        {g.log.slice(-5).reverse().map((entry, i) => (
                          <div key={i} className="text-[10px]">
                            <span className="text-ink-300">[{formatTime(entry.timestamp)}]</span>{' '}
                            <span className="text-teal">{entry.action}</span>
                            {typeof entry.costUsd === 'number' && (
                              <span className="text-ink-400"> · ${entry.costUsd.toFixed(4)}</span>
                            )}
                            {entry.output && (
                              <div className="text-slate-300 ml-2 truncate">
                                {entry.output.slice(0, 200)}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-2">
                    {g.status === 'active' ? (
                      <button
                        onClick={() => setStatus(g, 'paused')}
                        className="px-3 py-1 rounded border border-amber-300/30 text-amber-300 hover:bg-amber-300/10 text-[10px] tracking-widest"
                      >
                        PAUSE
                      </button>
                    ) : (
                      <button
                        onClick={() => setStatus(g, 'active')}
                        className="px-3 py-1 rounded border border-teal/30 text-teal hover:bg-teal/10 text-[10px] tracking-widest"
                      >
                        ACTIVATE
                      </button>
                    )}
                    <button
                      onClick={() => runNow(g)}
                      disabled={running === g.id}
                      className="px-3 py-1 rounded border border-teal/30 text-teal hover:bg-teal/10 text-[10px] tracking-widest disabled:opacity-50"
                    >
                      {running === g.id ? 'RUNNING…' : 'RUN NOW'}
                    </button>
                    <button
                      onClick={() => setStatus(g, 'done')}
                      className="px-3 py-1 rounded border border-emerald-300/30 text-emerald-300 hover:bg-emerald-300/10 text-[10px] tracking-widest"
                    >
                      MARK DONE
                    </button>
                    <button
                      onClick={() => remove(g)}
                      className="ml-auto px-3 py-1 rounded border border-rose-400/30 text-rose-400 hover:bg-rose-400/10 text-[10px] tracking-widest"
                    >
                      DELETE
                    </button>
                  </div>

                  <div className="text-ink-400 text-[9px]">
                    session {g.sessionId.slice(0, 8)}… · created {formatTime(g.created)}
                  </div>

                  {runOutput && running === null && expanded === g.id && (
                    <div>
                      <div className="text-ink-300 tracking-widest text-[9px] mb-1">LAST RUN OUTPUT</div>
                      <pre className="bg-ink-900/60 rounded px-3 py-2 text-slate-400 whitespace-pre-wrap max-h-48 overflow-y-auto text-[10px]">
                        {runOutput}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showNew && (
        <NewGoalModal
          onClose={() => setShowNew(false)}
          onCreated={() => {
            setShowNew(false);
            reload();
          }}
        />
      )}
    </div>
  );
}

interface NewGoalModalProps {
  onClose: () => void;
  onCreated: () => void;
}

function NewGoalModal({ onClose, onCreated }: NewGoalModalProps) {
  const [title, setTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [priority, setPriority] = useState(5);
  const [maxCost, setMaxCost] = useState(2);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!title.trim() || !objective.trim()) return;
    setSubmitting(true);
    await window.mchub.goals.create({
      title: title.trim(),
      objective: objective.trim(),
      priority,
      maxCostUsd: maxCost
    });
    setSubmitting(false);
    onCreated();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="glass-panel-lg w-[620px] max-w-[92vw] p-6 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-mono text-sm tracking-[0.2em] text-teal mb-4">NEW GOAL</h2>

        <label className="block mb-3">
          <span className="font-mono text-[10px] tracking-widest text-ink-300">TITLE</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Short name for this goal"
            className="mt-1 w-full bg-ink-900/60 border border-glass-edge rounded px-3 py-2 text-sm text-slate-100 outline-none focus:border-teal/50"
          />
        </label>

        <label className="block mb-3">
          <span className="font-mono text-[10px] tracking-widest text-ink-300">OBJECTIVE</span>
          <textarea
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder="Detailed objective. Be specific. The agent reads this every tick."
            rows={6}
            className="mt-1 w-full bg-ink-900/60 border border-glass-edge rounded px-3 py-2 text-sm text-slate-100 outline-none focus:border-teal/50 font-mono"
          />
        </label>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <label className="block">
            <span className="font-mono text-[10px] tracking-widest text-ink-300">PRIORITY (1–10)</span>
            <input
              type="number"
              min={1}
              max={10}
              value={priority}
              onChange={(e) => setPriority(parseInt(e.target.value) || 5)}
              className="mt-1 w-full bg-ink-900/60 border border-glass-edge rounded px-3 py-2 text-sm text-slate-100 outline-none focus:border-teal/50"
            />
          </label>
          <label className="block">
            <span className="font-mono text-[10px] tracking-widest text-ink-300">
              MAX $ / TURN
            </span>
            <input
              type="number"
              min={0.25}
              max={20}
              step={0.25}
              value={maxCost}
              onChange={(e) => setMaxCost(parseFloat(e.target.value) || 2)}
              className="mt-1 w-full bg-ink-900/60 border border-glass-edge rounded px-3 py-2 text-sm text-slate-100 outline-none focus:border-teal/50"
            />
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={submit}
            disabled={submitting || !title.trim() || !objective.trim()}
            className="flex-1 font-mono text-xs tracking-widest text-teal border border-teal/40 rounded py-2 hover:bg-teal/10 disabled:opacity-30 transition"
          >
            {submitting ? 'CREATING…' : 'CREATE GOAL'}
          </button>
          <button
            onClick={onClose}
            className="font-mono text-xs tracking-widest text-ink-300 border border-glass-edge rounded px-4 py-2 hover:text-slate-100 transition"
          >
            CANCEL
          </button>
        </div>
      </div>
    </div>
  );
}
