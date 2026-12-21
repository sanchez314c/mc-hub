import React, { useCallback, useEffect, useState } from 'react';

interface Channel {
  name: string;
  unit: string;
  active: boolean;
  enabled: boolean;
  description: string;
  configured: boolean;
  configReason?: string;
}

export function ChannelsTab() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    const list = await window.mchub.channels.list();
    setChannels(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
    const id = setInterval(reload, 10000);
    return () => clearInterval(id);
  }, [reload]);

  const toggle = async (c: Channel) => {
    if (!c.configured && !c.active) {
      setMessage(`${c.name}: ${c.configReason || 'not configured'}`);
      return;
    }
    setToggling(c.unit);
    const res = await window.mchub.channels.toggle(c.unit, !c.active);
    setMessage(res.msg);
    setToggling(null);
    reload();
  };

  return (
    <div className="flex-1 p-6 overflow-y-auto">
      <header className="mb-5">
        <h1 className="font-mono text-sm tracking-[0.2em] text-teal">CHANNELS</h1>
        <p className="text-ink-300 text-xs mt-1 font-mono">
          Entry points. Messaging and autonomous runners via systemd.
        </p>
      </header>

      {loading && <div className="text-ink-300 text-sm font-mono">loading…</div>}

      <div className="space-y-3">
        {channels.map((c) => (
          <div key={c.unit} className="glass-panel p-4">
            <div className="flex items-center gap-4">
              <div
                className={`w-3 h-3 rounded-full shrink-0 ${
                  c.active
                    ? 'bg-teal animate-pulse-glow'
                    : c.configured
                      ? 'bg-ink-400'
                      : 'bg-amber-400/60'
                }`}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3">
                  <span className="text-slate-100 font-medium">{c.name}</span>
                  <span
                    className={`font-mono text-[9px] tracking-widest px-2 py-0.5 rounded border ${
                      c.active
                        ? 'text-teal border-teal/40 bg-teal/10'
                        : 'text-ink-300 border-glass-edge'
                    }`}
                  >
                    {c.active ? 'ACTIVE' : 'STOPPED'}
                  </span>
                  {!c.configured && (
                    <span className="font-mono text-[9px] tracking-widest px-2 py-0.5 rounded border text-amber-300 border-amber-400/40 bg-amber-400/10">
                      NEEDS CONFIG
                    </span>
                  )}
                </div>
                <div className="mt-1 text-ink-300 text-xs">{c.description}</div>
                <div className="mt-1 font-mono text-[10px] text-ink-400">unit: {c.unit}</div>
                {!c.configured && c.configReason && (
                  <div className="mt-2 text-amber-300 text-xs">{c.configReason}</div>
                )}
              </div>
              <button
                onClick={() => toggle(c)}
                disabled={toggling === c.unit}
                className={`font-mono text-[10px] tracking-widest px-4 py-2 rounded border transition disabled:opacity-30 ${
                  c.active
                    ? 'text-rose-400 border-rose-400/30 hover:bg-rose-400/10'
                    : 'text-teal border-teal/30 hover:bg-teal/10'
                }`}
              >
                {toggling === c.unit ? '…' : c.active ? 'STOP' : 'START'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {message && (
        <div className="mt-4 glass-panel p-3 text-xs font-mono text-slate-300">{message}</div>
      )}

      <div className="mt-6 glass-panel p-4 text-xs text-ink-300 space-y-2">
        <div className="font-mono tracking-widest text-[10px] text-teal">SETUP HELPERS</div>
        <div>
          <span className="text-slate-100">Signal:</span> run{' '}
          <code className="text-teal">~/.mc-hub/bin/signal-setup.sh register +YOUR_NUMBER</code>
        </div>
        <div>
          <span className="text-slate-100">Telegram:</span> init vault, then{' '}
          <code className="text-teal">python3 ~/.mc-hub/bin/vault.py set telegram_bot_token</code>,
          then create <code className="text-teal">~/.mc-hub/telegram.json</code> with your chat id.
        </div>
        <div>
          <span className="text-slate-100">Voice:</span> create{' '}
          <code className="text-teal">~/.mc-hub/voice.json</code> with stt_url, tts_url,
          voice fields.
        </div>
      </div>
    </div>
  );
}
