/**
 * ipc-handlers.ts — registers all renderer → main IPC channels. The main
 * process owns the Claude subprocess and the session store; the renderer
 * only sees normalized events.
 */

import { ipcMain, BrowserWindow } from 'electron';
import { ClaudeBridge, BridgeEvent } from './claude-bridge.js';
import { SessionStore, HubConfig } from './session-store.js';

export function registerIpcHandlers(store: SessionStore, bridge: ClaudeBridge): void {
  // --- Config channels ---

  ipcMain.handle('config:get', (): HubConfig => store.get());

  ipcMain.handle('config:update', (_evt, patch: Partial<HubConfig>): HubConfig =>
    store.update(patch)
  );

  ipcMain.handle('session:reset', (): string => store.resetSession());

  // --- Chat channels ---

  ipcMain.handle('chat:send', async (evt, text: string) => {
    if (bridge.getStatus() === 'running') {
      return { ok: false, error: 'bridge is already running a turn' };
    }

    const win = BrowserWindow.fromWebContents(evt.sender);
    const cfg = store.get();

    // Forward every bridge event to the renderer as `chat:event`.
    const forward = (event: BridgeEvent) => {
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

      if (!cfg.initialized) {
        store.markInitialized();
      }

      return { ok: true, result, code };
    } catch (err) {
      return { ok: false, error: String(err) };
    } finally {
      bridge.off('event', forward);
    }
  });

  ipcMain.handle('chat:abort', () => {
    bridge.abort();
    return { ok: true };
  });

  ipcMain.handle('chat:status', () => ({ status: bridge.getStatus() }));
}
