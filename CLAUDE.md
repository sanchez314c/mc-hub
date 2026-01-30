# CLAUDE.md — MC Hub

This file is loaded when Claude Code works in this directory.

## What this project is

MC Hub is an Electron desktop app that acts as a GUI front-end for a persistent Claude Code session. The "master conversation" is a single UUID that resumes on every launch, giving a ChatGPT-like chat experience backed by the full Claude Code tool stack.

## Architecture

- **Main process** (`src/main/`) spawns the `claude` CLI as a subprocess with `--output-format stream-json` and forwards events to the renderer via IPC.
- **Preload** (`src/preload/`) exposes a minimal typed API via contextBridge.
- **Renderer** (`src/renderer/`) is a React app with a single `useClaudeStream` hook that owns all chat state.
- **Session store** persists the master UUID under `~/.mc-hub/config.json`.

## Key constraints

- **Do not reimplement tool use.** The Claude CLI handles every tool, MCP server, hook, and plugin. We just display events.
- **Do not cache conversation state in the renderer.** Session history lives on disk under `~/.claude/projects/*/<sessionId>.jsonl`. Trust the CLI.
- **Stream events are append-only on the UI side.** Text deltas mutate the current assistant block; never re-order past messages.
- **Tool call IDs are authoritative.** Use `tool_use.id` to match `tool_result.tool_use_id`.

## Running

```bash
npm run dev        # dev with hot reload
npm run build      # production bundle
npm run dist:linux # AppImage + deb
```

## Theme

Neo-Noir Glass Monitor. Dark floating panels, teal accents, layered shadows, frameless window, mandatory title bar, about modal, status bar.

## Not in scope (MVP)

- Multiple concurrent conversations (use RESET to fork)
- Voice input
- Image paste / file attach (Phase 5)
- Slash command palette (Phase 5)
- Memory browser (Phase 5)
- Session mesh panel (Phase 5)
