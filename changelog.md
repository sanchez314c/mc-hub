# Changelog

All functional changes to MC Hub are logged here with a timestamp.

## 2026-04-10 — v0.1.0 — Initial scaffold

Phase 1-4 MVP: working persistent Claude Code chat companion.

### Added
- Electron + electron-vite + React + TypeScript + Tailwind scaffold
- `ClaudeBridge` — spawns `claude` CLI with stream-json I/O, parses events, emits typed `BridgeEvent`s
- `SessionStore` — persists master session UUID to `~/.mc-hub/config.json`, auto-creates on first launch
- IPC handlers for `config:*`, `session:*`, `chat:*`
- `useClaudeStream` React hook — owns all chat state, handles streaming text deltas and tool call lifecycle
- Neo-Noir Glass Monitor theme (dark glass panels, teal accents, layered shadows)
- Title bar with status indicator, abort, reset, about
- Status bar with message count, cwd, last-turn cost/duration
- About modal (neo-noir convention)
- Chat view with auto-scroll, streaming indicator, markdown-lite code fence rendering
- Collapsible tool call cards with input/output preview and error highlighting
- Auto-resize textarea input with Enter-to-send, Shift+Enter for newline

### Architecture
- Subprocess-per-turn strategy: each user message spawns a fresh `claude -p` process with `--resume <sessionId>`. First turn uses `--session-id` to create the session. All session state lives on disk in Claude Code's native format.
- This means MC Hub inherits all user-level MCP servers, plugins, hooks, and skills automatically — no re-implementation.
