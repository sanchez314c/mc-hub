> **IN PROGRESS. USE AT YOUR OWN RISK.**
> This project is unfinished and changes without notice.

# MC Hub

Master Control Hub. A persistent Claude Code chat companion built as a desktop app.

One master conversation that lives forever. Memory, identity, and tool state carry across every launch. Full filesystem access, MCP servers, session mesh awareness, and the entire claude-buddy plugin stack — all inside a clean chat UI.

Think ChatGPT / Claude.ai / Grok web, but the thing on the other side can actually do work on your machine.

## What it is

MC Hub is a thin Electron shell around a long-lived Claude Code session. It spawns the `claude` CLI as a subprocess per turn, streams the results back to the UI in real time, and persists the session UUID so every launch resumes the same conversation.

Because the subprocess is a normal Claude Code invocation, it inherits everything your terminal Claude Code sees:

- All MCP servers (Playwright, VNC, X11 desktop, Gmail, Calendar, etc.)
- Semantic memory and auto-memory
- Session mesh (visibility into sibling sessions)
- claude-buddy plugins and skills
- Hooks, guardian backups, continuity, memory pruning
- Your persistent identity (SOUL.md, IDENTITY.md, USER.md)

No re-implementation. No wrapper layer. Just a GUI on top of the real thing.

## Stack

- Electron 33
- electron-vite
- React 18 + TypeScript
- Tailwind CSS (Neo-Noir Glass Monitor theme)
- Claude Code CLI (via stream-json I/O)

## Running (dev)

```bash
cd /home/user/RAID/Development/Projects/portfolio/00-ACTIVE/mc-hub
npm install
npm run dev
```

Or use the source runner:

```bash
./run-source-linux.sh
```

## Running (packaged)

```bash
npm run dist:linux
# produces AppImage + deb under dist/
```

## Config

Config file: `~/.mc-hub/config.json`

```json
{
  "masterSessionId": "uuid-here",
  "initialized": true,
  "workingDir": "/home/user",
  "claudeBin": "",
  "theme": "neo-noir",
  "permissionMode": "bypassPermissions"
}
```

- **masterSessionId** — the UUID of the master conversation. Stable for life of install. Delete the file or click RESET in the title bar to start a new one.
- **workingDir** — where the Claude subprocess runs. Defaults to `$HOME`.
- **claudeBin** — absolute path to the `claude` binary. Leave empty to use PATH.
- **permissionMode** — forwarded to `claude --permission-mode`. Default `bypassPermissions` for frictionless tool use.

## How it works

1. On launch, MC Hub loads `~/.mc-hub/config.json` (creates it with a fresh UUID if missing).
2. When you send a message, the main process spawns:
   ```
   claude -p "your message" \
     --output-format stream-json \
     --include-partial-messages \
     --verbose \
     --dangerously-skip-permissions \
     --resume <masterSessionId>
   ```
   (First turn uses `--session-id` instead of `--resume` to create the session.)
3. The subprocess streams newline-delimited JSON events over stdout.
4. The bridge parses events into typed `BridgeEvent`s and forwards them to the renderer.
5. The renderer's `useClaudeStream` hook builds the chat state — text deltas render token-by-token, tool calls show as collapsible cards with input/output.
6. When the subprocess exits, the turn is done. Session state lives on disk under `~/.claude/projects/*/<sessionId>.jsonl`.

## Why not use the Claude Agent SDK directly?

Going through the CLI means MC Hub inherits every user-level configuration automatically — MCP servers, hooks, plugins, settings. Swapping to the SDK would require re-wiring all of that. The subprocess overhead is negligible compared to model latency.

## Project layout

```
src/
├── main/
│   ├── index.ts           # Electron entry
│   ├── claude-bridge.ts   # Subprocess + stream-json parser
│   ├── session-store.ts   # Master session persistence
│   └── ipc-handlers.ts
├── preload/
│   └── index.ts           # contextBridge API
└── renderer/
    ├── App.tsx
    ├── components/
    │   ├── TitleBar.tsx
    │   ├── StatusBar.tsx
    │   ├── ChatView.tsx
    │   ├── MessageBubble.tsx
    │   ├── ToolCallCard.tsx
    │   ├── InputBar.tsx
    │   └── AboutModal.tsx
    ├── hooks/
    │   └── useClaudeStream.ts
    ├── styles/globals.css
    ├── types.ts
    └── main.tsx
```

## License

MIT © 2026 Jason Paul Michaels
