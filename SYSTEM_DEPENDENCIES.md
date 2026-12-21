# System Dependencies

These system-level tools must be installed for MC Hub to function:

| Dependency | Required For | Install |
|-----------|-------------|---------|
| Node.js 24+ (LTS) | Build and run | `nvm install 24` or system package manager |
| npm 10+ | Package management | Bundled with Node.js |
| `claude` CLI | Core functionality | `npm install -g @anthropic-ai/claude-code` |
| Electron system deps | Linux GUI rendering | `apt install libgtk-3-0 libnss3 libatk-bridge2.0-0` (Ubuntu/Debian) |

## Optional (for messaging bridges)

| Dependency | Required For | Install |
|-----------|-------------|---------|
| Python 3.10+ | Goal runner, vault, bridges | System package |
| signal-cli | Signal bridge | See signal-cli docs |
| arecord/aplay | Voice bridge | `apt install alsa-utils` |

## Notes

- The `claude` CLI must be on PATH or configured via `~/.mc-hub/config.json` `claudeBin` field.
- On Linux, `kernel.unprivileged_userns_clone=1` is required for Electron sandboxing (MC Hub passes `--no-sandbox` as a workaround if unavailable).
- All Node.js dependencies are managed via `package-lock.json` and installed by `npm ci` or the `run-source-linux.sh` script.
