# Architecture

## Process Model

```
┌─────────────────────────────────────────────────────────┐
│  Electron Main Process                                   │
│                                                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ SessionStore │  │ ClaudeBridge │  │ SystemStore  │  │
│  │ config.json  │  │ spawn/stream │  │ goals/vault/ │  │
│  └──────────────┘  └──────┬───────┘  │ mesh/logs    │  │
│                           │           └──────────────┘  │
│         IPC               │ subprocess                   │
│  ┌──────────────┐         ▼                              │
│  │ ipc-handlers │    claude CLI                          │
│  │ system-ipc   │    (per-turn)                          │
│  └──────┬───────┘                                        │
└─────────┼────────────────────────────────────────────────┘
          │ contextBridge
┌─────────┼────────────────────────────────────────────────┐
│  Renderer (sandboxed)                                     │
│         ▼                                                 │
│  ┌──────────────┐  ┌──────────────┐                      │
│  │useClaudeStream│  │ Tab Components│                     │
│  │ chat state   │  │ goals/vault/ │                      │
│  └──────────────┘  │ mesh/etc     │                      │
│                     └──────────────┘                      │
└──────────────────────────────────────────────────────────┘
```

## Data Flow: Chat Turn

1. User types message in InputBar, hits send
2. `useClaudeStream.send(text)` → IPC `chat:send`
3. Main process: `ClaudeBridge.runTurn()` spawns `claude -p "text" --resume <uuid> --output-format stream-json`
4. stdout streams newline-delimited JSON events
5. `ClaudeBridge.parseLine()` normalizes to typed `BridgeEvent`s
6. Each event forwarded via `win.webContents.send('chat:event', event)`
7. Renderer's `onEvent` callback dispatches to state updater
8. React re-renders incrementally as deltas arrive
9. On subprocess exit, streaming flag cleared, status → idle

## Data Flow: Autonomous Goal

1. systemd timer fires `mc-hub-goal-runner.timer` every 10 min
2. `goal-runner.py` reads `~/.mc-hub/goals/*.json`
3. Picks highest-priority active goal
4. Spawns `claude -p "<prompt>" --resume <goal-sessionId> --output-format stream-json`
5. Parses result for structured JSON progress update
6. Writes updated goal back to disk
7. Emits mesh event to `~/.claude-buddy/events/`

## Key Design Decisions

### Subprocess per turn (not persistent daemon)
Simpler lifecycle. No zombie management. No memory leaks from long-lived processes. The session state is on disk, so resuming is cheap.

### CLI passthrough (not Agent SDK)
Inherits every user configuration automatically: MCP servers, hooks, plugins, memory. The SDK would require re-wiring each individually. Subprocess overhead (~200ms) is negligible vs model latency (~2-30s).

### Append-only message list
The renderer never modifies past messages. Deltas mutate the current streaming message. This prevents race conditions and makes the UI predictable.

### Per-entity session UUIDs
Each goal, each Signal sender, each Telegram chat gets its own session UUID. This gives each context its own conversation history without cross-contamination.

## File System Layout

```
~/.mc-hub/
  config.json              Master session config
  goals/                   Autonomous goal definitions (JSON per goal)
  vault/
    store.enc              Encrypted credential store
    salt.bin               PBKDF2 salt
  signal.json              Signal bridge config
  telegram.json            Telegram bridge config  
  voice.json               Voice bridge config
  logs/                    Application logs
  bin/
    goal-runner.py         Autonomous goal execution
    vault.py               Credential vault CLI
    signal-bridge.py       Signal messaging daemon
    telegram-bridge.py     Telegram bot daemon
    voice-bridge.py        Voice I/O bridge
  systemd/                 Unit file templates
```

## Security Boundaries

| Zone | Trust Level | Access |
|------|-------------|--------|
| Main process | Full | Filesystem, subprocess, IPC |
| Renderer | Sandboxed | Only via contextBridge API |
| Claude CLI | Full (user-level) | Everything the user can do |
| Messaging bridges | Rate-limited | Allowlist-filtered, per-sender isolated |
| Vault | Encrypted | Password-gated, no plaintext on disk |
