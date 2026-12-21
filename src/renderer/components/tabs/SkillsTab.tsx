import React, { useCallback, useEffect, useState } from 'react';

interface Skill {
  plugin: string;
  name: string;
  description: string;
  path: string;
}

export function SkillsTab() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const list = await window.mchub.skills.list();
    setSkills(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = skills.filter((s) => {
    if (!filter) return true;
    const q = filter.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.plugin.toLowerCase().includes(q)
    );
  });

  const byPlugin: Record<string, Skill[]> = {};
  for (const s of filtered) {
    if (!byPlugin[s.plugin]) byPlugin[s.plugin] = [];
    byPlugin[s.plugin].push(s);
  }

  return (
    <div className="flex-1 flex flex-col p-6 min-h-0">
      <header className="mb-4 shrink-0">
        <h1 className="font-mono text-sm tracking-[0.2em] text-teal">SKILLS</h1>
        <p className="text-ink-300 text-xs mt-1 font-mono">
          {skills.length} commands across {Object.keys(byPlugin).length || 0} plugins. Type `/` in
          Chat to invoke.
        </p>
      </header>

      <input
        type="text"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter by name / plugin / description…"
        className="w-full bg-ink-900/60 border border-glass-edge rounded px-4 py-2 text-sm text-slate-100 outline-none focus:border-teal/50 mb-4 shrink-0 font-mono"
      />

      <div className="flex-1 overflow-y-auto pr-2 space-y-4">
        {loading && <div className="text-ink-300 text-sm font-mono">loading…</div>}
        {Object.entries(byPlugin).map(([plugin, items]) => (
          <div key={plugin} className="glass-panel p-4">
            <h3 className="font-mono text-[10px] tracking-widest text-teal mb-3">
              {plugin} · {items.length}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {items.map((s) => (
                <div key={s.path} className="p-2 rounded border border-glass-edge">
                  <div className="font-mono text-xs text-teal">/{s.name}</div>
                  {s.description && (
                    <div className="text-slate-300 text-[11px] mt-1 line-clamp-2">
                      {s.description}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
