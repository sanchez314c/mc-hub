# IMPLEMENT-MC-HUB.md

Implementation log for MC Hub.

## 2026-04-14 — v0.2.0 — Autonomous agent platform

Phase 2–5 built autonomously overnight while User slept. No interactive confirmation; all scoped to non-destructive installs + local files.

### Architecture

```
ENTRY POINTS              EXECUTION                 PERSISTENCE
─────────────             ─────────                 ───────────
MC Hub Chat tab    ──┐                              ~/.mc-hub/
Signal (+15…)      ──┤                                config.json
Telegram chat_id   ──┼──→  claude -p --resume  ──→   goals/*.json
Voice (STT/TTS)    ──┤     --output-format stream     vault/store.enc
Goal runner (cron) ──┘     --include-partial          signal.json
                                                      telegram.json
                                                      voice.json
                                                      logs/*.log

Every entry point spawns a subprocess per turn. Each has its own
persistent session UUID. All share the same claude-buddy plugin
ecosystem, MCP servers, hooks, memory, mesh.
```

### Phase 2 — Goal system

Files:
- `~/.mc-hub/bin/goal-runner.py` — runner daemon
- `~/.mc-hub/systemd/mc-hub-goal-runner.{service,timer}` — unit files (copied to `~/.config/systemd/user/`)
- `src/main/system-store.ts` — goal CRUD + runNow
- `src/renderer/components/tabs/GoalsTab.tsx` — UI

Flow:
1. systemd timer fires every 10 min (active, validated)
2. Runner reads `~/.mc-hub/goals/*.json`, picks highest-priority active
3. Builds prompt from objective + progress + recent log
4. Spawns `claude -p "<prompt>" --resume <sessionId> --output-format stream-json --max-budget-usd <cap>`
5. Parses stream-json: pulls text from `assistant` events, cost from `result`
6. Extracts final ```json block from reply → `{summary, nextStep, percentComplete, statusChange, blockReason}`
7. Updates goal on disk, emits mesh event, writes jsonl log

Validated end-to-end: self-test goal created → autonomous turn → active → done ($0.19, 3.6s).

### Phase 3a — Credential vault

Files:
- `~/.mc-hub/bin/vault.py` — CLI
- `~/.mc-hub/vault/store.enc` + `salt.bin` — created on `vault.py init`

Crypto: Fernet (AES-128-CBC + HMAC-SHA256) with 32-byte key derived via PBKDF2-SHA256 (480K iterations — OWASP 2023 recommendation).

CLI: `init`, `set <name> [value]`, `get <name>`, `list`, `delete <name>`, `export` (env-guarded).

Password source: `MCHUB_VAULT_PASSWORD` env var (for services) or interactive prompt (for humans).

Vault roundtrip tested: set/get matches, wrong password rejected with exit code 3.

### Phase 3b — Signal bridge

Files:
- `~/.mc-hub/bin/signal-bridge.py` — poll-receive daemon
- `~/.mc-hub/bin/signal-setup.sh` — registration helper
- `~/.mc-hub/systemd/mc-hub-signal-bridge.service`

Flow: `signal-cli -a +BOT_NUMBER --output=json receive --timeout=0` every 5s. For each envelope with dataMessage, check sender in allowedSenders, look up / create per-sender session UUID, spawn claude turn, send reply via `signal-cli send`. Chunks long replies at 1800 chars.

Rate limit: daily turns cap per sender (default 100). Resets on date rollover.

Dormant until phone registered: `signal-setup.sh register +YOUR_NUMBER` → `verify CODE` → `allow +SENDER` → `systemctl --user enable --now mc-hub-signal-bridge`.

### Phase 3c — Telegram bridge

Files:
- `~/.mc-hub/bin/telegram-bridge.py` — long-poll daemon (stdlib only, zero deps)
- `~/.mc-hub/systemd/mc-hub-telegram-bridge.service`

Flow: long-poll `getUpdates` with 25s timeout. For each message, check chat_id in allowedChatIds (if unauthorized, reply with their chat_id so they can request access). Per-chat session UUID. Spawn claude turn, reply via `sendMessage` (chunked at 3800 chars).

Bot token read from vault on every iteration via `vault.py get telegram_bot_token` — no token in env, never logged. Service needs `MCHUB_VAULT_PASSWORD` set in systemd EnvironmentFile.

Dormant until: vault initialized → `vault.py set telegram_bot_token <TOKEN>` → create `~/.mc-hub/telegram.json` with allowedChatIds.

### Phase 3d — Voice bridge

Files:
- `~/.mc-hub/bin/voice-bridge.py` — one-shot CLI (not a daemon)

Commands:
- `listen [seconds]` — record arecord WAV → multipart POST to STT_URL → claude turn → POST to TTS_URL → aplay
- `speak "text"` — TTS + play
- `transcribe file.wav` — STT only

Any OpenAI-compatible STT endpoint (Whisper, Groq, local faster-whisper) and TTS endpoint (Kokoro at port 8880, OpenAI Speech API, etc.) works. Config via env vars or `~/.mc-hub/voice.json` (stt_url, stt_model, tts_url, tts_model, tts_voice).

Dormant until STT/TTS URLs configured. Uses persistent `voice_session_id` stored in voice.json.

### Phase 4 — Dashboard UI

8 tabs via sidebar nav. Each tab is a self-contained React component with 5s-10s polling for fresh data.

Backend:
- `src/main/system-store.ts` — 250+ line file-system data layer (goals, vault status, mesh, memory, skills, logs, channels)
- `src/main/system-ipc.ts` — 15 IPC handlers
- `src/preload/index.ts` — extended typed API (window.mchub.{goals, vault, mesh, memory, skills, logs, channels})

Frontend:
- `Sidebar.tsx` — 8-tab nav, active highlight, hint tooltips
- `tabs/GoalsTab.tsx` — list, create modal, pause/activate/delete/run-now, inline log
- `tabs/ChannelsTab.tsx` — systemd status for 4 services, toggle buttons, setup hints
- `tabs/VaultTab.tsx` — unlock flow, add/reveal/delete secrets, confirmation guards
- `tabs/MeshTab.tsx` — 2-column live heartbeats + events, 5s refresh, type-color legend
- `tabs/MemoryTab.tsx` — search box with 250ms debounce, JSON detail panel
- `tabs/SkillsTab.tsx` — grouped by plugin, filter by name/description, grid layout
- `tabs/LogsTab.tsx` — file list sidebar + live tail pane, 3s auto-refresh
- `App.tsx` — refactored to shell (TitleBar + Sidebar + tab content + StatusBar + AboutModal)

### Phase 5 — OpenClaw parity (parallel subagent)

Delegated to a backgrounded general-purpose agent. Result:
- 13/14 PARITY-AUDIT gaps closed
- 1 BLOCKED: `/hookify` (third-party source, decision deferred)
- 6 new claude-buddy plugins: ralph-loop, plugin-dev, explanatory-style, learning-style, agent-sdk, gh-triage
- Project-level: 10 GitHub workflows, `.devcontainer/`, `examples/settings/`
- Full log: `claude-buddy/PARITY-PORT-LOG.md`

### Validation matrix

| Check | Result |
|---|---|
| TypeScript typecheck (main + renderer) | Clean |
| Production build | main 23KB, preload 1.65KB, renderer 296KB JS + 26KB CSS, 46 modules |
| Electron boot on `DISPLAY=:1` | All 3 processes spawned |
| systemd timer enabled | `mc-hub-goal-runner.timer` active |
| Goal runner list | Returns empty when no goals |
| Goal runner create → tick → done | Passed: $0.19, 3.6s, active→done |
| Vault init → set → get | Roundtrip matches original |
| Vault wrong password | Correctly rejected with exit 3 |
| Voice bridge compile | Clean |
| Signal bridge dormant-mode | Exits with "no botNumber configured" (expected) |
| Telegram bridge dormant-mode | Exits with "no token in vault" (expected) |

### Phase 6 (next, not in this session)

- Hookify port decision (third-party source)
- Audit `claude-buddy-security` + other OpenClaw-ported plugins for compatibility
- Stripe skill for revenue workflows
- Web agent orchestration (Playwright + vision + decision loop)
- MC Hub packaged installer (AppImage + deb already configured in package.json)

## 2026-04-10 — v0.1.0 — Initial scaffold

See changelog.md for details.
