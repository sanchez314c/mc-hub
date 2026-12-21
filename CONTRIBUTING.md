# Contributing to MC Hub

## Getting Started

1. Clone the repo
2. Run `npm install`
3. Run `npm run dev` for hot-reload development

## Requirements

- Node.js 22+ (LTS)
- npm 10+
- `claude` CLI installed and on PATH
- Linux (primary target) or macOS

## Development

```bash
npm run dev          # dev with hot reload
npm run build        # production bundle
npm run typecheck    # type validation
npm run dist:linux   # package AppImage + deb
```

## Code Style

- TypeScript strict mode
- No default exports except React page components
- Imports sorted: node builtins, electron, third-party, local
- Single quotes, no semicolons in most cases (prettier defaults)

## Architecture Rules

- Main process owns all system interaction (subprocess, filesystem, IPC)
- Renderer is sandboxed: all system access goes through the preload contextBridge
- Stream events are append-only on the UI side
- Never reimplement what the Claude CLI already handles

## Pull Requests

- One logical change per PR
- Include a brief description of what changed and why
- Run `npm run typecheck` before submitting
- Test manually with `npm run dev` for UI changes

## Bug Reports

Include:
- OS and version
- Electron/Node versions (`npm run dev` prints these)
- Steps to reproduce
- Expected vs actual behavior
- Console output (DevTools or terminal)

## License

By contributing, you agree your contributions will be licensed under the MIT License.
