# IMPLEMENT-MC-HUB.md

Implementation log for MC Hub.

## 2026-04-10 — Initial scaffold (Phase 1-4 MVP)

### Goal
Build a persistent Claude Code chat companion desktop app. Single master conversation, full tool access, streaming UI, neo-noir theme.

### Architecture decision

Subprocess-per-turn using `claude -p --output-format stream-json --resume <id>`. Why:
- Inherits every user-level MCP server, plugin, hook, and skill for free
- Session state persists on disk under `~/.claude/projects/*/` — authoritative source of truth
- Simpler lifecycle than a long-lived bidirectional subprocess
- Can swap models mid-conversation if needed

Rejected alternatives:
- **Long-lived subprocess with stdin input-format stream-json**: More complex error handling, unclear interrupt semantics.
- **Claude Agent SDK directly in Electron**: Would re-implement MCP/plugin/hook loading from scratch. Not worth it.
- **Tail session JSONL file**: One-way only, can't inject messages.

### Files created

**Main process:**
- `src/main/index.ts` — Electron entry, window creation, boot sequence
- `src/main/claude-bridge.ts` — ClaudeBridge class, subprocess lifecycle, stream-json parser, event emitter
- `src/main/session-store.ts` — SessionStore class, persists master UUID to `~/.mc-hub/config.json`
- `src/main/ipc-handlers.ts` — Registers `config:*`, `session:*`, `chat:*` IPC channels

**Preload:**
- `src/preload/index.ts` — contextBridge API exposing `window.mchub`
- `src/preload/index.d.ts` — Global type declaration

**Renderer:**
- `src/renderer/main.tsx` — React entry
- `src/renderer/App.tsx` — Top-level layout
- `src/renderer/types.ts` — Chat message/block/tool types
- `src/renderer/hooks/useClaudeStream.ts` — Single hook owning all chat state
- `src/renderer/components/TitleBar.tsx` — Drag region, status, abort/reset/about
- `src/renderer/components/StatusBar.tsx` — Message count, cwd, cost/duration
- `src/renderer/components/ChatView.tsx` — Scrollable message list, auto-scroll
- `src/renderer/components/MessageBubble.tsx` — User/assistant bubble with markdown-lite
- `src/renderer/components/ToolCallCard.tsx` — Collapsible tool call with input/output
- `src/renderer/components/InputBar.tsx` — Auto-resize textarea, Enter to send
- `src/renderer/components/AboutModal.tsx` — Neo-noir convention requirement
- `src/renderer/styles/globals.css` — Tailwind + neo-noir base styles

**Config:**
- `package.json` — deps, scripts, electron-builder config
- `tsconfig.json` + `tsconfig.node.json` + `tsconfig.web.json` — TS project refs
- `electron.vite.config.ts` — Main/preload/renderer bundling
- `tailwind.config.js` — Neo-noir palette
- `postcss.config.js`
- `.gitignore`
- `src/renderer/index.html`

**Docs:**
- `README.md`
- `CLAUDE.md`
- `IMPLEMENT-MC-HUB.md` (this file)
- `changelog.md`

### Bridge event flow

```
user types message
  ↓
renderer → window.mchub.chat.send(text)
  ↓
IPC: 'chat:send'
  ↓
main: registerIpcHandlers → bridge.runTurn({...})
  ↓
spawn claude -p "..." --resume <id> --output-format stream-json --include-partial-messages
  ↓
stdout newline-delimited JSON → parseLine() → BridgeEvent
  ↓
emit 'event' → IPC 'chat:event' → renderer
  ↓
useClaudeStream reducer updates React state
  ↓
ChatView re-renders with deltas
```

### Event kinds we handle

| Kind | Source | Effect |
|---|---|---|
| `assistant-start` | `type: "assistant"` | Create new empty assistant message |
| `text-delta` | `stream_event.content_block_delta` | Append to current text block |
| `text-complete` | `type: "assistant"` content[].text | Replace text block if longer |
| `tool-use` | `type: "assistant"` content[].tool_use OR stream content_block_start | Add tool block (pending) |
| `tool-result` | `type: "user"` content[].tool_result | Update matching tool block |
| `result` | `type: "result"` | Attach meta, mark message done |
| `exit` | subprocess close | Clear streaming flags |
| `spawn-error` | spawn failure | Set error state |

### Phase 1-4 scope (done)

- [x] Scaffold + Vite + Tailwind + TS
- [x] Claude subprocess bridge with stream-json parser
- [x] Session store persisting master UUID
- [x] IPC + preload + main window
- [x] Streaming chat UI with tool call cards
- [x] Title bar + status bar + about modal
- [x] Reset / abort / status controls

### Phase 5 (next)

- [ ] Slash command palette (Ctrl+K, fuzzy search claude-buddy skills)
- [ ] File attachment (drag-drop, paste)
- [ ] Session mesh panel (read `~/.claude-buddy/heartbeats/`)
- [ ] Memory browser (search `~/.claude-buddy/memory/entries/`)
- [ ] Conversation fork / multi-tab

### Phase 6 (polish)

- [ ] Keyboard shortcuts (Ctrl+L clear, Ctrl+/ focus input, etc.)
- [ ] Settings panel (edit config.json via UI)
- [ ] AppImage packaging tested
- [ ] Icon + desktop file
