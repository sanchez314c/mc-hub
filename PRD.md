# Product Requirements Document — MC Hub

## Overview

MC Hub is a desktop application (Electron) that provides a persistent GUI chat interface for Claude Code. It spawns the `claude` CLI as a subprocess per turn, streams results in real time, and persists a master session UUID so every launch resumes the same conversation with full memory, identity, and tool state.

Beyond chat, it includes an autonomous agent platform: goals that execute on a timer, messaging bridges (Signal, Telegram, Voice), an encrypted credential vault, session mesh awareness, memory browser, and skill/plugin introspection.

## Problem Statement

Claude Code in the terminal is powerful but session-ephemeral by default. Users must manually `--resume` sessions, have no visual feedback during tool use, and can't access their agent through alternative interfaces (mobile messaging, voice). MC Hub solves this by providing a single persistent conversation with a ChatGPT-like UX, plus multi-channel entry points that all route to the same underlying Claude Code capabilities.

## Target User

Power user / developer who runs Claude Code daily, has a configured `.claude/` environment (MCP servers, hooks, plugins, memory), and wants a GUI companion app rather than terminal-only interaction.

## Architecture

```
Renderer (React)          Main (Electron/Node)         Claude CLI
─────────────────         ──────────────────           ──────────
App.tsx                   index.ts                     claude -p
  ChatView ────IPC────→  ipc-handlers.ts ───spawn──→  --resume <uuid>
  Sidebar tabs            claude-bridge.ts  ←stdout─   --output-format stream-json
  useClaudeStream         session-store.ts
                          system-store.ts
                          system-ipc.ts
```

**Process model**: One subprocess per user turn. No persistent daemon. Session state lives on disk at `~/.claude/projects/*/<sessionId>.jsonl`.

**IPC**: Electron contextBridge + ipcMain/ipcRenderer. Events flow main→renderer via `win.webContents.send('chat:event', event)`.

## Core Features (Implemented)

### 1. Persistent Chat Session
- Master UUID stored in `~/.mc-hub/config.json`
- First turn uses `--session-id`, subsequent turns use `--resume`
- RESET button forks a new session UUID
- Stream-json parsing with text deltas, thinking blocks, tool use/result

### 2. Real-Time Streaming UI
- Token-by-token text rendering
- Thinking block display (collapsible)
- Tool call cards with input/output
- Status indicators: idle/sending/streaming/error

### 3. Goal System (Autonomous Agents)
- CRUD goals stored as `~/.mc-hub/goals/*.json`
- systemd timer fires every 10 min
- Runner picks highest-priority active goal, spawns claude turn
- Cost caps, timeout limits, progress tracking
- Per-goal session UUID for conversation continuity

### 4. Messaging Bridges
- **Signal**: poll-receive daemon, per-sender session, rate-limited
- **Telegram**: long-poll daemon, per-chat session, vault-sourced token
- **Voice**: one-shot CLI (record→STT→claude→TTS→play)

### 5. Encrypted Vault
- Fernet encryption (AES-128-CBC + HMAC-SHA256)
- PBKDF2-SHA256 key derivation (480K iterations)
- Python CLI for init/set/get/list/delete
- UI in VaultTab component

### 6. Session Mesh
- Reads heartbeats/events from `~/.claude-buddy/`
- Shows sibling Claude Code sessions and their status

### 7. Memory Browser
- Reads entries from `~/.claude-buddy/memory/entries/`
- Search/filter capability

### 8. Skills/Plugin Introspection
- Reads claude-buddy plugin directories
- Lists available commands with descriptions

### 9. System Logs
- Reads `~/.mc-hub/logs/*.log` and `*.jsonl`
- Tail view with line count

### 10. Channel Management
- systemd service status for all bridges
- Enable/disable/start/stop from UI
- Configuration status checks (missing config detection)

## Technical Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Shell | Electron | 33.x |
| Bundler | electron-vite | 2.x |
| UI | React | 18.x |
| Language | TypeScript | 5.x |
| Styling | Tailwind CSS | 3.x |
| Build | Vite | 5.x |
| Packaging | electron-builder | 25.x |
| Design System | Neo-Noir Glass Monitor | - |

## File Map

```
src/main/
  index.ts              Electron entry, window creation, sandbox flags
  claude-bridge.ts      Subprocess spawn, stream-json parser, event emitter
  session-store.ts      Master UUID persistence (~/.mc-hub/config.json)
  ipc-handlers.ts       Chat IPC channels (send/abort/status/config)
  system-store.ts       Goals/Vault/Mesh/Memory/Skills/Logs/Channels
  system-ipc.ts         Dashboard tab IPC channels

src/preload/
  index.ts              contextBridge API (typed, minimal surface)
  index.d.ts            Type declarations for window.mchub

src/renderer/
  App.tsx               Root layout: TitleBar + Sidebar + main content + StatusBar
  main.tsx              React entry point
  types.ts              ChatMessage/ChatBlock/ChatToolCall/StreamStatus
  hooks/
    useClaudeStream.ts  All chat state, event subscription, send/abort/clear
  components/
    TitleBar.tsx         Frameless title bar with controls
    StatusBar.tsx        Bottom status bar
    ChatView.tsx         Message list with auto-scroll
    MessageBubble.tsx    Individual message rendering
    ThinkingBlock.tsx    Collapsible thinking display
    ToolCallCard.tsx     Tool use visualization
    InputBar.tsx         Text input + send button
    AboutModal.tsx       About overlay
    Sidebar.tsx          Tab navigation
    tabs/
      GoalsTab.tsx       Goal CRUD + run UI
      ChannelsTab.tsx    Service status + toggle
      VaultTab.tsx       Vault management
      MeshTab.tsx        Session mesh view
      MemoryTab.tsx      Memory browser
      SkillsTab.tsx      Plugin/skill list
      LogsTab.tsx        Log file viewer
```

## Configuration

| File | Purpose |
|------|---------|
| `~/.mc-hub/config.json` | Master session UUID, working dir, theme, permission mode |
| `~/.mc-hub/goals/*.json` | Autonomous goal definitions |
| `~/.mc-hub/vault/` | Encrypted credential store |
| `~/.mc-hub/signal.json` | Signal bridge config |
| `~/.mc-hub/telegram.json` | Telegram bridge config |
| `~/.mc-hub/voice.json` | Voice bridge config |
| `~/.mc-hub/logs/` | Application logs |

## Build & Distribution

- Dev: `npm run dev` (electron-vite hot reload)
- Build: `npm run build` (production bundle to `out/`)
- Package: `npm run dist:linux` (AppImage + .deb to `dist/`)
- Source runner: `./run-source-linux.sh`

## Constraints & Design Decisions

1. **No tool reimplementation** — Claude CLI handles all tools, MCP, hooks. We display, not execute.
2. **No conversation cache** — Session history lives on disk. Trust the CLI.
3. **Stream events are append-only** — Never re-order past messages.
4. **Tool IDs are authoritative** — Match tool_use.id to tool_result.tool_use_id.
5. **Subprocess per turn, not persistent daemon** — Simpler lifecycle, no zombie management.
6. **bypassPermissions default** — Frictionless tool use for the owner-operator use case.

## Not Yet Implemented (Future Phases)

- Multiple concurrent conversations
- Image paste / file attach
- Slash command palette
- Memory browser editing
- Session mesh live panel
- Voice continuous mode
- Web-based remote access
