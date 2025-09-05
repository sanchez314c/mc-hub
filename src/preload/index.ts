/**
 * preload/index.ts — exposes a minimal, typed API to the renderer via
 * contextBridge. Everything the renderer can do must go through here.
 */

import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';
import type { BridgeEvent } from '../main/claude-bridge.js';
import type { HubConfig } from '../main/session-store.js';

const api = {
  config: {
    get: (): Promise<HubConfig> => ipcRenderer.invoke('config:get'),
    update: (patch: Partial<HubConfig>): Promise<HubConfig> =>
      ipcRenderer.invoke('config:update', patch)
  },
  session: {
    reset: (): Promise<string> => ipcRenderer.invoke('session:reset')
  },
  chat: {
    send: (text: string): Promise<{ ok: boolean; result?: string; error?: string }> =>
      ipcRenderer.invoke('chat:send', text),
    abort: (): Promise<{ ok: boolean }> => ipcRenderer.invoke('chat:abort'),
    status: (): Promise<{ status: string }> => ipcRenderer.invoke('chat:status'),
    onEvent: (callback: (event: BridgeEvent) => void): (() => void) => {
      const listener = (_evt: IpcRendererEvent, event: BridgeEvent) => callback(event);
      ipcRenderer.on('chat:event', listener);
      return () => ipcRenderer.off('chat:event', listener);
    }
  }
};

contextBridge.exposeInMainWorld('mchub', api);

export type McHubApi = typeof api;
