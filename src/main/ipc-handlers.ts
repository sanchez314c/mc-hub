/**
 * ipc-handlers.ts — registers all renderer → main IPC channels. The main
 * process owns the Claude subprocess and the session store; the renderer
 * only sees normalized events.
 */

import { ipcMain, BrowserWindow } from 'electron';
import type { ClaudeBridge, BridgeEvent } from './claude-bridge.js';
import type { SessionStore, HubConfig } from './session-store.js';

/** Keys the renderer is allowed to mutate via config:update. */
const UPDATABLE_CONFIG_KEYS: ReadonlyArray<keyof HubConfig> = [
  'workingDir',
  'claudeBin',
  'theme',
  'permissionMode'
];

/** Maximum text length accepted from the renderer for a chat turn. */
const MAX_CHAT_TEXT_LENGTH = 200_000;

export function registerIpcHandlers(store: SessionStore, bridge: ClaudeBridge): void {
  // --- Config channels ---

  ipcMain.handle('config:get', (): HubConfig => store.get());

  ipcMain.handle('config:update', (_evt, patch: unknown): HubConfig | { error: string } => {
    if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) {
      return { error: 'invalid patch' };
    }
    // Allowlist: only let the renderer update safe config keys.
    const safe: Partial<HubConfig> = {};
    for (const key of UPDATABLE_CONFIG_KEYS) {
      if (key in (patch as Record<string, unknown>)) {
        (safe as Record<string, unknown>)[key] = (patch as Record<string, unknown>)[key];
      }
    }
    return store.update(safe);
  });

  ipcMain.handle('session:reset', (): string => store.resetSession());

  // --- Chat channels ---

  ipcMain.handle('chat:send', async (evt, text: unknown) => {
    // Validate renderer input before it reaches subprocess args.
    if (typeof text !== 'string') {
      return { ok: false, error: 'text must be a string' };
    }
    if (text.length === 0) {
      return { ok: false, error: 'text is empty' };
    }
    if (text.length > MAX_CHAT_TEXT_LENGTH) {
      return { ok: false, error: `text exceeds maximum length (${MAX_CHAT_TEXT_LENGTH} chars)` };
    }
    console.error('[mc-hub][chat:send] received:', text.slice(0, 80));
    if (bridge.getStatus() === 'running') {
      console.error('[mc-hub][chat:send] bridge already running');
      return { ok: false, error: 'bridge is already running a turn' };
    }

    const win = BrowserWindow.fromWebContents(evt.sender);
    const cfg = store.get();
    console.error('[mc-hub][chat:send] cfg:', { sessionId: cfg.masterSessionId, initialized: cfg.initialized, cwd: cfg.workingDir, bin: cfg.claudeBin || 'claude' });

    let frameCount = 0;
    // Forward every bridge event to the renderer as `chat:event`.
    const forward = (event: BridgeEvent) => {
      frameCount++;
      if (event.kind === 'stderr' || event.kind === 'spawn-error' || event.kind === 'exit') {
        console.error('[mc-hub][bridge]', event.kind, JSON.stringify(event).slice(0, 200));
      }
      if (win && !win.isDestroyed()) {
        win.webContents.send('chat:event', event);
      }
    };
    bridge.on('event', forward);

    try {
      const { result, code } = await bridge.runTurn({
        sessionId: cfg.masterSessionId,
        text,
        isFirstTurn: !cfg.initialized,
        permissionMode: cfg.permissionMode,
        cwd: cfg.workingDir,
        claudeBin: cfg.claudeBin || undefined
      });

      console.error('[mc-hub][chat:send] turn done. code=', code, 'frames=', frameCount, 'result_len=', result.length);

      if (!cfg.initialized) {
        store.markInitialized();
      }

      return { ok: true, result, code };
    } catch (err) {
      console.error('[mc-hub][chat:send] error:', err);
      return { ok: false, error: String(err) };
    } finally {
      bridge.off('event', forward);
    }
  });

  ipcMain.handle('chat:abort', () => {
    bridge.abort();
    return { ok: true };
  });
}
