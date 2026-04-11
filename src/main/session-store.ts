/**
 * session-store.ts — persists the master session UUID and basic app config
 * under ~/.mc-hub/config.json. One file, no external deps.
 *
 * The master session UUID is the heart of MC Hub. It's generated on the
 * very first launch and never changes. Every chat message resumes the same
 * Claude Code session, which means memory, identity, tool state, and the
 * full conversation history carry forward across app restarts.
 */

import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export interface HubConfig {
  /** The UUID of the master Claude Code session. Stable for life of install. */
  masterSessionId: string;
  /** True once the very first turn has completed — switches --session-id to --resume. */
  initialized: boolean;
  /** Working directory the CLI subprocess should run in. Defaults to $HOME. */
  workingDir: string;
  /** Optional absolute path to the claude binary (leave empty to use PATH). */
  claudeBin: string;
  /** Neo-noir theme variant. */
  theme: 'neo-noir';
  /** Permission mode forwarded to the CLI. */
  permissionMode: 'bypassPermissions' | 'acceptEdits' | 'default' | 'plan';
}

const CONFIG_DIR = join(homedir(), '.mc-hub');
const CONFIG_PATH = join(CONFIG_DIR, 'config.json');

function defaultConfig(): HubConfig {
  return {
    masterSessionId: randomUUID(),
    initialized: false,
    workingDir: homedir(),
    claudeBin: '',
    theme: 'neo-noir',
    permissionMode: 'bypassPermissions'
  };
}

export class SessionStore {
  private config: HubConfig;

  constructor() {
    this.config = this.load();
  }

  private load(): HubConfig {
    try {
      if (!existsSync(CONFIG_DIR)) {
        mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o755 });
      }
      if (!existsSync(CONFIG_PATH)) {
        const fresh = defaultConfig();
        writeFileSync(CONFIG_PATH, JSON.stringify(fresh, null, 2), { mode: 0o644 });
        return fresh;
      }
      const raw = readFileSync(CONFIG_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<HubConfig>;
      // Merge in defaults for any missing keys (forward-compatible).
      return { ...defaultConfig(), ...parsed } as HubConfig;
    } catch (err) {
      console.error('[session-store] failed to load, using defaults:', err);
      return defaultConfig();
    }
  }

  save(): void {
    try {
      writeFileSync(CONFIG_PATH, JSON.stringify(this.config, null, 2), { mode: 0o644 });
    } catch (err) {
      console.error('[session-store] failed to save:', err);
    }
  }

  get(): HubConfig {
    return { ...this.config };
  }

  getMasterSessionId(): string {
    return this.config.masterSessionId;
  }

  isInitialized(): boolean {
    return this.config.initialized;
  }

  markInitialized(): void {
    this.config.initialized = true;
    this.save();
  }

  /** Fork a new master session — used when the user wants to start over. */
  resetSession(): string {
    this.config.masterSessionId = randomUUID();
    this.config.initialized = false;
    this.save();
    return this.config.masterSessionId;
  }

  update(patch: Partial<HubConfig>): HubConfig {
    this.config = { ...this.config, ...patch };
    this.save();
    return this.get();
  }
}
