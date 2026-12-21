/**
 * system-store.ts — file-system backed data providers for the dashboard
 * tabs. Everything here is read-mostly and non-blocking. No long-held
 * state in memory; read on demand so the UI always sees truth-on-disk.
 *
 * Covers:
 *   - Goals:   ~/.mc-hub/goals/*.json
 *   - Vault:   ~/.mc-hub/vault/{store.enc,salt.bin}  (read-only stats; mutations
 *              go through the python CLI so the encryption pipeline stays
 *              single-sourced)
 *   - Mesh:    ~/.claude-buddy/heartbeats/*.json + ~/.claude-buddy/events/*.json
 *   - Memory:  ~/.claude-buddy/memory/entries/*.json
 *   - Skills:  plugin dirs under the claude-buddy plugins root
 *   - Logs:    ~/.mc-hub/logs/*.log  + ~/.mc-hub/logs/*.jsonl
 *   - Channels:systemd --user status for signal/telegram/voice services
 */

import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const execFileP = promisify(execFile);

const HOME = homedir();
const MCHUB_DIR = join(HOME, '.mc-hub');
const GOALS_DIR = join(MCHUB_DIR, 'goals');
const LOGS_DIR = join(MCHUB_DIR, 'logs');
const VAULT_DIR = join(MCHUB_DIR, 'vault');
const VAULT_STORE = join(VAULT_DIR, 'store.enc');
const BUDDY_DIR = join(HOME, '.claude-buddy');
const HEARTBEATS_DIR = join(BUDDY_DIR, 'heartbeats');
const EVENTS_DIR = join(BUDDY_DIR, 'events');
const MEMORY_DIR = join(BUDDY_DIR, 'memory', 'entries');
const PLUGINS_ROOT =
  '/media/heathen-admin/RAID/Development/Projects/portfolio/00-ACTIVE/claude-buddy/plugins';
const VAULT_BIN = join(MCHUB_DIR, 'bin', 'vault.py');
const GOAL_RUNNER_BIN = join(MCHUB_DIR, 'bin', 'goal-runner.py');

// -- helpers ----------------------------------------------------------------

/** Simple UUID v4 pattern check. Used to validate IDs coming from renderer. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(id: string): boolean {
  return UUID_RE.test(id);
}

function readJsonSafe<T>(path: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function listJson<T>(dir: string): Array<T & { _file: string; _mtime: number }> {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => {
      const full = join(dir, f);
      try {
        const stat = statSync(full);
        if (!stat.isFile()) return [];
        const data = readJsonSafe<T>(full, {} as T);
        return [{ ...(data as object), _file: full, _mtime: stat.mtimeMs } as T & {
          _file: string;
          _mtime: number;
        }];
      } catch {
        // File may have been deleted between readdir and stat — skip it.
        return [];
      }
    });
}

// -- goals ------------------------------------------------------------------

export interface Goal {
  id: string;
  title: string;
  objective: string;
  status: 'active' | 'paused' | 'done' | 'blocked';
  priority: number;
  created: string;
  updated: string;
  lastRun: string | null;
  runCount: number;
  progress: { summary: string; nextStep: string; percentComplete: number };
  constraints: { maxCostUsd: number; timeoutSec: number; timeWindow: string };
  sessionId: string;
  log: Array<{
    timestamp: string;
    action: string;
    output: string;
    costUsd?: number;
    durationMs?: number;
    logFile?: string;
  }>;
  blockReason?: string;
}

export function listGoals(): Goal[] {
  const items = listJson<Goal>(GOALS_DIR);
  // Sort: active first (by priority desc, lastRun asc), then others newest first
  items.sort((a, b) => {
    const order = (s: string) => (s === 'active' ? 0 : s === 'paused' ? 1 : s === 'blocked' ? 2 : 3);
    const oa = order(a.status);
    const ob = order(b.status);
    if (oa !== ob) return oa - ob;
    if (a.status === 'active' && b.status === 'active') {
      if ((b.priority ?? 5) !== (a.priority ?? 5)) return (b.priority ?? 5) - (a.priority ?? 5);
      return (a.lastRun || '').localeCompare(b.lastRun || '');
    }
    return (b.updated || '').localeCompare(a.updated || '');
  });
  return items;
}

export function createGoal(
  title: string,
  objective: string,
  priority = 5,
  maxCostUsd = 2
): Goal {
  if (!existsSync(GOALS_DIR)) mkdirSync(GOALS_DIR, { recursive: true });
  const now = new Date().toISOString();
  const goal: Goal = {
    id: randomUUID(),
    title,
    objective,
    status: 'active',
    priority,
    created: now,
    updated: now,
    lastRun: null,
    runCount: 0,
    progress: { summary: '', nextStep: '', percentComplete: 0 },
    constraints: { maxCostUsd, timeoutSec: 600, timeWindow: 'anytime' },
    sessionId: randomUUID(),
    log: []
  };
  writeFileSync(join(GOALS_DIR, `${goal.id}.json`), JSON.stringify(goal, null, 2));
  return goal;
}

export function updateGoal(id: string, patch: Partial<Goal>): Goal | null {
  // Reject non-UUID ids to prevent path traversal.
  if (!isValidUUID(id)) return null;
  const path = join(GOALS_DIR, `${id}.json`);
  if (!existsSync(path)) return null;
  const current = readJsonSafe<Goal>(path, null as unknown as Goal);
  if (!current) return null;
  const merged: Goal = { ...current, ...patch, updated: new Date().toISOString() };
  writeFileSync(path, JSON.stringify(merged, null, 2));
  return merged;
}

export function deleteGoal(id: string): boolean {
  // Reject non-UUID ids to prevent path traversal.
  if (!isValidUUID(id)) return false;
  const path = join(GOALS_DIR, `${id}.json`);
  if (!existsSync(path)) return false;
  unlinkSync(path);
  return true;
}

export async function runGoalNow(id: string): Promise<{ ok: boolean; output: string }> {
  try {
    const { stdout, stderr } = await execFileP('python3', [GOAL_RUNNER_BIN, 'run', id], {
      timeout: 700_000,
      maxBuffer: 8 * 1024 * 1024
    });
    return { ok: true, output: stdout + (stderr ? '\n--- stderr ---\n' + stderr : '') };
  } catch (e) {
    return { ok: false, output: String(e) };
  }
}

// -- vault ------------------------------------------------------------------

export interface VaultStatus {
  initialized: boolean;
  path: string;
  mtime: number | null;
  size: number | null;
}

export function vaultStatus(): VaultStatus {
  if (!existsSync(VAULT_STORE)) {
    return { initialized: false, path: VAULT_STORE, mtime: null, size: null };
  }
  const s = statSync(VAULT_STORE);
  return { initialized: true, path: VAULT_STORE, mtime: s.mtimeMs, size: s.size };
}

export async function vaultCmd(
  cmd: 'init' | 'list' | 'set' | 'get' | 'delete',
  password: string,
  args: string[] = []
): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  try {
    const { stdout, stderr } = await execFileP('python3', [VAULT_BIN, cmd, ...args], {
      env: { ...process.env, MCHUB_VAULT_PASSWORD: password },
      timeout: 30_000,
      maxBuffer: 2 * 1024 * 1024
    });
    return { ok: true, stdout, stderr };
  } catch (e: unknown) {
    const err = e as { stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      stdout: err?.stdout || '',
      stderr: err?.stderr || err?.message || String(e)
    };
  }
}

// -- mesh -------------------------------------------------------------------

export interface Heartbeat {
  session_id: string;
  project: string;
  started: string;
  last_beat: string;
  status: string;
  current_task: string;
  recent_actions: string[];
  active_files: string[];
  warnings: string[];
  discoveries: string[];
}

export interface MeshEvent {
  type: string;
  session_id: string;
  timestamp: string;
  project: string;
  summary: string;
  details: string;
  [k: string]: unknown;
}

export function readMesh(): { heartbeats: Heartbeat[]; events: MeshEvent[] } {
  const heartbeats = listJson<Heartbeat>(HEARTBEATS_DIR);
  const events = listJson<MeshEvent>(EVENTS_DIR)
    .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
    .slice(0, 50);
  return { heartbeats, events };
}

// -- memory -----------------------------------------------------------------

export interface MemoryEntry {
  id?: string;
  text?: string;
  summary?: string;
  content?: string;
  timestamp?: string;
  [k: string]: unknown;
}

export function listMemory(query?: string): MemoryEntry[] {
  const entries = listJson<MemoryEntry>(MEMORY_DIR);
  if (!query) return entries.slice(0, 200);
  const q = query.toLowerCase();
  return entries
    .filter((e) => {
      const haystack = JSON.stringify(e).toLowerCase();
      return haystack.includes(q);
    })
    .slice(0, 200);
}

// -- skills -----------------------------------------------------------------

export interface Skill {
  plugin: string;
  name: string;
  description: string;
  path: string;
}

export function listSkills(): Skill[] {
  if (!existsSync(PLUGINS_ROOT)) return [];
  const out: Skill[] = [];
  const plugins = readdirSync(PLUGINS_ROOT).filter((d) =>
    statSync(join(PLUGINS_ROOT, d)).isDirectory()
  );
  for (const plugin of plugins) {
    const commandsDir = join(PLUGINS_ROOT, plugin, 'commands');
    if (!existsSync(commandsDir)) continue;
    for (const f of readdirSync(commandsDir)) {
      if (!f.endsWith('.md')) continue;
      const full = join(commandsDir, f);
      try {
        const raw = readFileSync(full, 'utf8');
        const descMatch = raw.match(/^description:\s*(.+)$/m);
        out.push({
          plugin,
          name: f.replace(/\.md$/, ''),
          description: descMatch ? descMatch[1].trim() : '',
          path: full
        });
      } catch {
        // skip unreadable
      }
    }
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

// -- logs -------------------------------------------------------------------

export interface LogTail {
  file: string;
  lines: string[];
  mtime: number;
}

export function tailLog(relativePath: string, lines = 200): LogTail | null {
  const full = join(LOGS_DIR, relativePath);
  // Use a trailing-slash-normalized prefix so that e.g. ~/.mc-hub/logs-evil
  // does not pass the startsWith check against ~/.mc-hub/logs.
  const logDirPrefix = LOGS_DIR.endsWith('/') ? LOGS_DIR : LOGS_DIR + '/';
  if (!full.startsWith(logDirPrefix) && full !== LOGS_DIR) return null;
  if (!existsSync(full)) return null;
  const stat = statSync(full);
  if (!stat.isFile()) return null;
  const raw = readFileSync(full, 'utf8');
  const all = raw.split('\n');
  return { file: full, lines: all.slice(-lines), mtime: stat.mtimeMs };
}

export function listLogFiles(): Array<{ name: string; size: number; mtime: number }> {
  if (!existsSync(LOGS_DIR)) return [];
  return readdirSync(LOGS_DIR)
    .filter((f) => {
      try {
        return statSync(join(LOGS_DIR, f)).isFile();
      } catch {
        return false;
      }
    })
    .map((f) => {
      const s = statSync(join(LOGS_DIR, f));
      return { name: f, size: s.size, mtime: s.mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
}

// -- channels (systemd services) -------------------------------------------

export interface ChannelStatus {
  name: string;
  unit: string;
  active: boolean;
  enabled: boolean;
  description: string;
  configured: boolean;
  configReason?: string;
}

function checkSignalConfigured(): { ok: boolean; reason?: string } {
  const p = join(MCHUB_DIR, 'signal.json');
  if (!existsSync(p)) return { ok: false, reason: 'not registered — run signal-setup.sh' };
  const cfg = readJsonSafe<{ botNumber?: string; allowedSenders?: string[] }>(p, {});
  if (!cfg.botNumber) return { ok: false, reason: 'no botNumber in signal.json' };
  if (!cfg.allowedSenders || cfg.allowedSenders.length === 0)
    return { ok: false, reason: 'no allowedSenders in signal.json' };
  return { ok: true };
}

function checkTelegramConfigured(): { ok: boolean; reason?: string } {
  if (!existsSync(VAULT_STORE))
    return { ok: false, reason: 'vault not initialized (add telegram_bot_token)' };
  const p = join(MCHUB_DIR, 'telegram.json');
  if (!existsSync(p)) return { ok: false, reason: 'no telegram.json (set allowedChatIds)' };
  const cfg = readJsonSafe<{ allowedChatIds?: number[] }>(p, {});
  if (!cfg.allowedChatIds || cfg.allowedChatIds.length === 0)
    return { ok: false, reason: 'no allowedChatIds in telegram.json' };
  return { ok: true };
}

function checkVoiceConfigured(): { ok: boolean; reason?: string } {
  const p = join(MCHUB_DIR, 'voice.json');
  if (!existsSync(p)) return { ok: false, reason: 'no voice.json (set STT/TTS URLs)' };
  return { ok: true };
}

async function systemctlStatus(unit: string): Promise<{ active: boolean; enabled: boolean }> {
  // `systemctl --user is-active` returns non-zero for inactive — swallow errors.
  // stderr must be consumed to prevent the subprocess blocking on a full pipe buffer.
  const active = await new Promise<boolean>((resolve) => {
    const p = spawn('systemctl', ['--user', 'is-active', unit]);
    let out = '';
    p.stdout.on('data', (c: Buffer) => (out += c.toString()));
    p.stderr.resume(); // drain stderr so the process never blocks
    p.on('close', () => resolve(out.trim() === 'active'));
    p.on('error', () => resolve(false));
  });
  const enabled = await new Promise<boolean>((resolve) => {
    const p = spawn('systemctl', ['--user', 'is-enabled', unit]);
    let out = '';
    p.stdout.on('data', (c: Buffer) => (out += c.toString()));
    p.stderr.resume(); // drain stderr so the process never blocks
    p.on('close', () => resolve(out.trim() === 'enabled'));
    p.on('error', () => resolve(false));
  });
  return { active, enabled };
}

export async function listChannels(): Promise<ChannelStatus[]> {
  const units = [
    {
      name: 'Signal',
      unit: 'mc-hub-signal-bridge.service',
      description: 'Signal messenger bridge',
      configured: checkSignalConfigured()
    },
    {
      name: 'Telegram',
      unit: 'mc-hub-telegram-bridge.service',
      description: 'Telegram bot bridge',
      configured: checkTelegramConfigured()
    },
    {
      name: 'Goal Runner',
      unit: 'mc-hub-goal-runner.timer',
      description: 'Autonomous goal execution every 10 min',
      configured: { ok: true }
    },
    {
      name: 'Voice',
      unit: 'mc-hub-voice.service',
      description: 'Voice I/O bridge (STT/TTS)',
      configured: checkVoiceConfigured()
    }
  ];

  const out: ChannelStatus[] = [];
  for (const u of units) {
    const { active, enabled } = await systemctlStatus(u.unit);
    out.push({
      name: u.name,
      unit: u.unit,
      active,
      enabled,
      description: u.description,
      configured: u.configured.ok,
      configReason: u.configured.reason
    });
  }
  return out;
}

/** Units the renderer is allowed to start/stop. Prevents arbitrary systemd control. */
const ALLOWED_UNITS = new Set([
  'mc-hub-signal-bridge.service',
  'mc-hub-telegram-bridge.service',
  'mc-hub-goal-runner.timer',
  'mc-hub-voice.service'
]);

export async function toggleChannel(unit: string, on: boolean): Promise<{ ok: boolean; msg: string }> {
  if (!ALLOWED_UNITS.has(unit)) {
    return { ok: false, msg: `unit not allowed: ${unit}` };
  }
  const action = on ? 'enable' : 'disable';
  const runAction = on ? 'start' : 'stop';
  try {
    await execFileP('systemctl', ['--user', action, '--now', unit], { timeout: 15_000 });
    await execFileP('systemctl', ['--user', runAction, unit], { timeout: 15_000 });
    return { ok: true, msg: `${action}d ${unit}` };
  } catch (e) {
    return { ok: false, msg: String(e) };
  }
}
