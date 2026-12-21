import React from 'react';

export type TabKey =
  | 'chat'
  | 'goals'
  | 'channels'
  | 'vault'
  | 'mesh'
  | 'memory'
  | 'skills'
  | 'logs';

interface SidebarProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
}

const tabs: Array<{ key: TabKey; label: string; hint: string }> = [
  { key: 'chat', label: 'CHAT', hint: 'Talk to Master Control' },
  { key: 'goals', label: 'GOALS', hint: 'Autonomous objectives' },
  { key: 'channels', label: 'CHANNELS', hint: 'Signal / Telegram / Voice' },
  { key: 'vault', label: 'VAULT', hint: 'Encrypted credentials' },
  { key: 'mesh', label: 'MESH', hint: 'Active sessions + events' },
  { key: 'memory', label: 'MEMORY', hint: 'Semantic memory store' },
  { key: 'skills', label: 'SKILLS', hint: 'Plugin commands' },
  { key: 'logs', label: 'LOGS', hint: 'Service + turn logs' }
];

export function Sidebar({ activeTab, onTabChange }: SidebarProps) {
  return (
    <nav className="shrink-0 w-44 h-full bg-ink-800/40 backdrop-blur-glass border-r border-glass-edge flex flex-col">
      <div className="px-4 py-3 border-b border-glass-edge">
        <span className="font-mono text-[10px] tracking-[0.25em] text-teal">MASTER CONTROL</span>
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => onTabChange(t.key)}
            className={`w-full text-left px-4 py-2 transition border-l-2 ${
              activeTab === t.key
                ? 'border-teal bg-teal/5 text-teal'
                : 'border-transparent text-ink-300 hover:text-slate-100 hover:bg-glass-hover'
            }`}
            title={t.hint}
          >
            <div className="font-mono text-[11px] tracking-widest">{t.label}</div>
          </button>
        ))}
      </div>
      <div className="px-4 py-3 border-t border-glass-edge font-mono text-[9px] text-ink-400 tracking-wider">
        MC HUB · v0.2.0
      </div>
    </nav>
  );
}
