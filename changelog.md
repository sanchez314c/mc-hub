# Changelog

All functional changes to MC Hub are logged here with a timestamp.

## 2026-04-14 — v0.2.0 — Autonomous agent platform

MC Hub is no longer just a chat window. It is a full Master Control dashboard with autonomous execution, messaging bridges, and encrypted credential management.

### Added — Autonomous execution
- **Goal system** at `~/.mc-hub/goals/` — JSON-per-goal store with priority, progress, constraints, sessionId, log
- **Goal runner** (`~/.mc-hub/bin/goal-runner.py`) — spawns `claude -p --resume <sessionId>` per goal, parses structured JSON replies, updates state on disk
- **systemd timer** (`mc-hub-goal-runner.timer`) — fires every 10 min, picks highest-priority active goal
- **Mesh events** emitted on progress/status changes so sibling sessions see goal activity

### Added — Messaging bridges
- **Signal bridge** (`signal-bridge.py`) via signal-cli — poll-receive → claude-buddy session → reply. One persistent session per allowed sender. systemd service dormant until phone registered.
- **Telegram bot bridge** (`telegram-bridge.py`) — long-poll API → per-chat session → reply. Zero deps (stdlib only). Dormant until bot token added to vault.
- **Voice bridge** (`voice-bridge.py`) — arecord → STT → claude turn → TTS → aplay. OpenAI-compatible endpoints, configurable via `~/.mc-hub/voice.json`. Dormant until STT/TTS URLs set.

### Added — Credential vault
- **Encrypted vault** (`vault.py`) at `~/.mc-hub/vault/store.enc` — AES-128-GCM (Fernet) with PBKDF2-SHA256 (480K iterations, OWASP 2023 recommendation)
- CLI: `init`, `set`, `get`, `list`, `delete`, `export` (guarded)
- Password via `MCHUB_VAULT_PASSWORD` env or interactive prompt
- Other bridges read secrets from vault (telegram_bot_token, etc)

### Added — Dashboard (8 tabs)
- **Chat** — existing streaming chat (unchanged)
- **Goals** — list/create/pause/delete goals, progress bars, inline log viewer, run-now button
- **Channels** — live systemd status for all 4 services, toggle on/off, setup helpers
- **Vault** — unlock with password, list/add/reveal/delete secrets, confirmation guards
- **Mesh** — live heartbeat feed + event stream, 2-column layout, 5s refresh
- **Memory** — search `~/.claude-buddy/memory/entries/`, click to view JSON detail
- **Skills** — browse all 60+ plugin commands grouped by plugin, filter by name/desc
- **Logs** — sidebar file list + live tailing, 3s auto-refresh

### Backend
- `src/main/system-store.ts` — file-system data provider covering goals, vault, mesh, memory, skills, logs, channels (systemd)
- `src/main/system-ipc.ts` — IPC handler registrations for all tab channels
- `src/preload/index.ts` — typed `window.mchub.{goals,vault,mesh,memory,skills,logs,channels}` API
- `src/renderer/components/Sidebar.tsx` — nav with 8 tabs, neo-noir styling
- `src/renderer/components/tabs/*` — 7 new tab components

### Infrastructure
- 4 systemd user units installed at `~/.config/systemd/user/`:
  - `mc-hub-goal-runner.timer` (ACTIVE — fires every 10 min)
  - `mc-hub-signal-bridge.service` (installed, dormant)
  - `mc-hub-telegram-bridge.service` (installed, dormant)
  - `mc-hub-voice.service` (referenced in channels tab, script ready)

### Validation
- Typecheck: clean (main + renderer)
- Build: main 23KB, preload 1.65KB, renderer 296KB JS + 26KB CSS, 46 modules
- End-to-end goal self-test: goal created → autonomous turn executed → structured JSON parsed → state updated → status transitioned active→done ($0.19, 3.6s)
- Vault roundtrip: init → set → get matches original, wrong password correctly rejected

### OpenClaw parity (parallel subagent)
- 13 of 14 PARITY-AUDIT gaps closed
- 6 new claude-buddy plugins ported: ralph-loop, plugin-dev, explanatory-style, learning-style, agent-sdk, gh-triage
- 10 GitHub workflows + devcontainer + settings profiles added to claude-buddy root
- 1 BLOCKED: `/hookify` (requires third-party source)
- Full port log at `claude-buddy/PARITY-PORT-LOG.md`

## 2026-04-10 — v0.1.0 — Initial scaffold

Phase 1 MVP: working persistent Claude Code chat companion.

### Added
- Electron + electron-vite + React + TypeScript + Tailwind scaffold
- `ClaudeBridge` — spawns `claude` CLI with stream-json I/O, parses events, emits typed `BridgeEvent`s
- `SessionStore` — persists master session UUID to `~/.mc-hub/config.json`
- IPC handlers for `config:*`, `session:*`, `chat:*`
- `useClaudeStream` React hook for chat state + streaming
- Neo-Noir Glass Monitor theme
- Title bar, status bar, about modal, chat view, tool call cards, auto-resize input

### Architecture
- Subprocess-per-turn strategy: each user message spawns a fresh `claude -p` process with `--resume <sessionId>`. First turn uses `--session-id`. Session state on disk in Claude Code's native format.
- MC Hub inherits all user-level MCP servers, plugins, hooks, and skills automatically.
