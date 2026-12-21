import React, { useCallback, useEffect, useState } from 'react';

export function VaultTab() {
  const [initialized, setInitialized] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [names, setNames] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newValue, setNewValue] = useState('');
  const [revealed, setRevealed] = useState<Record<string, string>>({});

  const refreshStatus = useCallback(async () => {
    const s = await window.mchub.vault.status();
    setInitialized(s.initialized);
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const init = async () => {
    if (!password) {
      setError('set a password first');
      return;
    }
    const res = await window.mchub.vault.cmd({ cmd: 'init', password });
    if (!res.ok) {
      setError(res.stderr || 'init failed');
      return;
    }
    setError(null);
    await refreshStatus();
    setUnlocked(true);
    await loadList();
  };

  const unlock = async () => {
    if (!password) return;
    const res = await window.mchub.vault.cmd({ cmd: 'list', password });
    if (!res.ok) {
      setError('wrong password or corrupt vault');
      setUnlocked(false);
      return;
    }
    setError(null);
    setUnlocked(true);
    setNames(res.stdout.split('\n').filter(Boolean));
  };

  const loadList = async () => {
    const res = await window.mchub.vault.cmd({ cmd: 'list', password });
    if (res.ok) setNames(res.stdout.split('\n').filter(Boolean));
  };

  const lock = () => {
    setPassword('');
    setUnlocked(false);
    setNames([]);
    setRevealed({});
    setError(null);
  };

  const addSecret = async () => {
    if (!newName || !newValue) return;
    const res = await window.mchub.vault.cmd({
      cmd: 'set',
      password,
      args: [newName, newValue]
    });
    if (!res.ok) {
      setError(res.stderr || 'set failed');
      return;
    }
    setNewName('');
    setNewValue('');
    setShowAdd(false);
    loadList();
  };

  const reveal = async (name: string) => {
    if (revealed[name]) {
      const r = { ...revealed };
      delete r[name];
      setRevealed(r);
      return;
    }
    const res = await window.mchub.vault.cmd({ cmd: 'get', password, args: [name] });
    if (res.ok) setRevealed({ ...revealed, [name]: res.stdout });
  };

  const remove = async (name: string) => {
    if (!confirm(`Delete secret "${name}"?`)) return;
    const res = await window.mchub.vault.cmd({ cmd: 'delete', password, args: [name] });
    if (res.ok) loadList();
  };

  if (initialized === null) {
    return <div className="flex-1 p-6 text-ink-300 text-sm font-mono">loading…</div>;
  }

  if (!initialized) {
    return (
      <div className="flex-1 p-6">
        <header className="mb-6">
          <h1 className="font-mono text-sm tracking-[0.2em] text-teal">VAULT</h1>
          <p className="text-ink-300 text-xs mt-1 font-mono">
            Encrypted credential store (AES-128-GCM + PBKDF2-SHA256, 480K iterations).
          </p>
        </header>
        <div className="glass-panel p-6 max-w-lg">
          <h2 className="font-mono text-xs tracking-widest text-teal mb-3">INITIALIZE VAULT</h2>
          <p className="text-slate-300 text-sm mb-4">
            Set a master password. This decrypts every secret in the vault. If you lose it, the
            vault cannot be recovered.
          </p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="master password"
            className="w-full bg-ink-900/60 border border-glass-edge rounded px-3 py-2 text-sm text-slate-100 outline-none focus:border-teal/50 mb-3"
          />
          <button
            onClick={init}
            disabled={!password}
            className="w-full font-mono text-xs tracking-widest text-teal border border-teal/40 rounded py-2 hover:bg-teal/10 disabled:opacity-30 transition"
          >
            CREATE VAULT
          </button>
          {error && <div className="mt-3 text-rose-400 text-xs">{error}</div>}
        </div>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="flex-1 p-6">
        <header className="mb-6">
          <h1 className="font-mono text-sm tracking-[0.2em] text-teal">VAULT</h1>
          <p className="text-ink-300 text-xs mt-1 font-mono">Locked. Enter master password.</p>
        </header>
        <div className="glass-panel p-6 max-w-lg">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && unlock()}
            placeholder="master password"
            className="w-full bg-ink-900/60 border border-glass-edge rounded px-3 py-2 text-sm text-slate-100 outline-none focus:border-teal/50 mb-3"
            autoFocus
          />
          <button
            onClick={unlock}
            disabled={!password}
            className="w-full font-mono text-xs tracking-widest text-teal border border-teal/40 rounded py-2 hover:bg-teal/10 disabled:opacity-30 transition"
          >
            UNLOCK
          </button>
          {error && <div className="mt-3 text-rose-400 text-xs">{error}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col p-6 min-h-0">
      <header className="flex items-center justify-between mb-5 shrink-0">
        <div>
          <h1 className="font-mono text-sm tracking-[0.2em] text-teal">VAULT</h1>
          <p className="text-ink-300 text-xs mt-1 font-mono">
            {names.length} secret{names.length !== 1 ? 's' : ''} unlocked
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="font-mono text-[10px] tracking-widest px-3 py-2 rounded border border-teal/40 text-teal hover:bg-teal/10 transition"
          >
            + ADD SECRET
          </button>
          <button
            onClick={lock}
            className="font-mono text-[10px] tracking-widest px-3 py-2 rounded border border-rose-400/30 text-rose-400 hover:bg-rose-400/10 transition"
          >
            LOCK
          </button>
        </div>
      </header>

      {showAdd && (
        <div className="glass-panel p-4 mb-4 space-y-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="name (e.g. stripe_api_key)"
            className="w-full bg-ink-900/60 border border-glass-edge rounded px-3 py-2 text-sm text-slate-100 outline-none focus:border-teal/50 font-mono"
          />
          <input
            type="password"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="value"
            className="w-full bg-ink-900/60 border border-glass-edge rounded px-3 py-2 text-sm text-slate-100 outline-none focus:border-teal/50 font-mono"
          />
          <div className="flex gap-2">
            <button
              onClick={addSecret}
              disabled={!newName || !newValue}
              className="font-mono text-[10px] tracking-widest px-3 py-2 rounded border border-teal/40 text-teal hover:bg-teal/10 disabled:opacity-30 transition"
            >
              SAVE
            </button>
            <button
              onClick={() => {
                setShowAdd(false);
                setNewName('');
                setNewValue('');
              }}
              className="font-mono text-[10px] tracking-widest px-3 py-2 rounded border border-glass-edge text-ink-300 hover:text-slate-100 transition"
            >
              CANCEL
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto space-y-2 pr-2">
        {names.length === 0 && (
          <div className="text-ink-300 text-sm font-mono">Empty. Click + ADD SECRET.</div>
        )}
        {names.map((name) => (
          <div key={name} className="glass-panel p-3 flex items-center gap-3">
            <span className="font-mono text-xs text-teal flex-1 truncate">{name}</span>
            {revealed[name] && (
              <code className="font-mono text-[11px] text-slate-400 bg-ink-900/60 px-2 py-1 rounded max-w-md truncate">
                {revealed[name]}
              </code>
            )}
            <button
              onClick={() => reveal(name)}
              className="font-mono text-[10px] tracking-widest px-2 py-1 rounded border border-glass-edge text-ink-300 hover:text-teal transition"
            >
              {revealed[name] ? 'HIDE' : 'REVEAL'}
            </button>
            <button
              onClick={() => remove(name)}
              className="font-mono text-[10px] tracking-widest px-2 py-1 rounded border border-rose-400/30 text-rose-400 hover:bg-rose-400/10 transition"
            >
              DELETE
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
