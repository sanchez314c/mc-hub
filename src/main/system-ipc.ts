/**
 * system-ipc.ts — IPC handlers for every dashboard tab. Thin wrappers
 * over system-store functions; no business logic here.
 */

import { ipcMain } from 'electron';
import {
  listGoals,
  createGoal,
  updateGoal,
  deleteGoal,
  runGoalNow,
  vaultStatus,
  vaultCmd,
  readMesh,
  listMemory,
  listSkills,
  listLogFiles,
  tailLog,
  listChannels,
  toggleChannel,
  type Goal
} from './system-store.js';

/** UUID v4 pattern — rejects path-traversal attempts passed as goal/session IDs. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(id: unknown): id is string {
  return typeof id === 'string' && UUID_RE.test(id);
}

export function registerSystemIpc(): void {
  // --- Goals ---
  ipcMain.handle('goals:list', () => listGoals());

  ipcMain.handle(
    'goals:create',
    (
      _evt,
      payload: { title: string; objective: string; priority?: number; maxCostUsd?: number }
    ) => {
      if (typeof payload?.title !== 'string' || typeof payload?.objective !== 'string') {
        return null;
      }
      return createGoal(
        payload.title.slice(0, 200),
        payload.objective.slice(0, 10_000),
        payload.priority ?? 5,
        payload.maxCostUsd ?? 2
      );
    }
  );

  ipcMain.handle('goals:update', (_evt, id: unknown, patch: Partial<Goal>) => {
    if (!isValidUUID(id)) return null;
    return updateGoal(id, patch);
  });

  ipcMain.handle('goals:delete', (_evt, id: unknown) => {
    if (!isValidUUID(id)) return false;
    return deleteGoal(id);
  });

  ipcMain.handle('goals:runNow', async (_evt, id: unknown) => {
    if (!isValidUUID(id)) return { ok: false, output: 'invalid goal id' };
    return await runGoalNow(id);
  });

  // --- Vault ---
  ipcMain.handle('vault:status', () => vaultStatus());

  const ALLOWED_VAULT_CMDS = new Set(['init', 'list', 'set', 'get', 'delete']);

  ipcMain.handle(
    'vault:cmd',
    async (
      _evt,
      payload: unknown
    ) => {
      if (typeof payload !== 'object' || payload === null) {
        return { ok: false, stdout: '', stderr: 'invalid payload' };
      }
      const p = payload as Record<string, unknown>;
      if (typeof p.cmd !== 'string' || !ALLOWED_VAULT_CMDS.has(p.cmd)) {
        return { ok: false, stdout: '', stderr: 'invalid cmd' };
      }
      if (typeof p.password !== 'string' || p.password.length === 0) {
        return { ok: false, stdout: '', stderr: 'password required' };
      }
      const args = Array.isArray(p.args)
        ? (p.args as unknown[]).filter((a): a is string => typeof a === 'string').slice(0, 10)
        : [];
      return await vaultCmd(
        p.cmd as 'init' | 'list' | 'set' | 'get' | 'delete',
        p.password,
        args
      );
    }
  );

  // --- Mesh ---
  ipcMain.handle('mesh:read', () => readMesh());

  // --- Memory ---
  ipcMain.handle('memory:list', (_evt, query?: unknown) =>
    listMemory(typeof query === 'string' ? query : undefined)
  );

  // --- Skills ---
  ipcMain.handle('skills:list', () => listSkills());

  // --- Logs ---
  ipcMain.handle('logs:list', () => listLogFiles());

  ipcMain.handle('logs:tail', (_evt, file: unknown, lines?: unknown) => {
    if (typeof file !== 'string') return null;
    const lineCount = typeof lines === 'number' && isFinite(lines) ? Math.min(Math.max(1, lines), 5000) : 200;
    return tailLog(file, lineCount);
  });

  // --- Channels ---
  ipcMain.handle('channels:list', async () => await listChannels());

  ipcMain.handle('channels:toggle', async (_evt, unit: unknown, on: unknown) => {
    if (typeof unit !== 'string') return { ok: false, msg: 'invalid unit' };
    return await toggleChannel(unit, Boolean(on));
  });
}
