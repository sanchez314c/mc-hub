# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.2.x   | Yes       |
| < 0.2   | No        |

## Reporting a Vulnerability

If you discover a security vulnerability, please report it privately:

**Email**: jason@speedheathens.com

Do not open a public issue for security vulnerabilities.

## Security Model

MC Hub runs with elevated privileges by design (it spawns Claude Code with `--dangerously-skip-permissions`). This is intentional for the owner-operator use case.

### Threat boundaries

- **Trusted**: The local user running MC Hub. Full filesystem access is expected.
- **Untrusted**: Network inputs from messaging bridges (Signal, Telegram). These are sandboxed by per-sender session isolation and rate limiting.
- **Encrypted at rest**: Credentials in `~/.mc-hub/vault/store.enc` (Fernet, PBKDF2-SHA256 480K iterations).

### What we protect against

- Unauthorized access to the vault (wrong password rejected, no plaintext on disk)
- Messaging bridge abuse (rate limits, allowlist filtering, no privilege escalation from chat)
- Electron renderer isolation (contextIsolation: true, nodeIntegration: false)

### What is explicitly out of scope

- Local privilege escalation (the app runs as your user, with your permissions)
- Claude CLI behavior (upstream responsibility)
- Network-level attacks on the local machine

## Dependencies

We monitor dependencies for known vulnerabilities. Run `npm audit` to check.
