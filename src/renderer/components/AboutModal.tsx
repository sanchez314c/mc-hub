import React from 'react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  sessionId: string;
}

export function AboutModal({ open, onClose, sessionId }: AboutModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="glass-panel-lg max-w-lg w-[520px] p-8 m-4 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-6">
          <div className="teal-dot" />
          <h2 className="font-mono text-sm tracking-[0.2em] text-teal">MC HUB</h2>
        </div>

        <p className="text-slate-300 text-sm leading-relaxed mb-4">
          Master Control Hub. A persistent Claude Code chat companion that keeps a
          single master conversation alive across launches. Every message runs
          inside a full Claude Code environment with tool access, semantic
          memory, session mesh awareness, and the full claude-buddy plugin stack.
        </p>

        <p className="text-slate-400 text-xs leading-relaxed mb-6">
          Unlike web chats, this has real filesystem access, MCP servers, and can
          actually do work. The master session lives on disk under
          ~/.claude/projects/ — memory and identity persist forever.
        </p>

        <div className="divider-teal mb-4" />

        <div className="font-mono text-[11px] text-ink-300 space-y-1">
          <div>
            <span className="text-teal">SESSION</span> {sessionId}
          </div>
          <div>
            <span className="text-teal">VERSION</span> 0.1.0
          </div>
          <div>
            <span className="text-teal">STACK</span> Electron · React · Claude Code CLI
          </div>
          <div>
            <span className="text-teal">AUTHOR</span> Jason Paul Michaels
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-6 w-full font-mono text-xs tracking-widest text-teal border border-teal/30 rounded-lg py-2 hover:bg-teal/10 transition"
        >
          CLOSE
        </button>
      </div>
    </div>
  );
}
