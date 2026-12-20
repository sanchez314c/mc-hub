/**
 * preload/index.ts — exposes a minimal, typed API to the renderer via
 * contextBridge. Everything the renderer can do must go through here.
 */

import type { IpcRendererEvent } from 'electron';
import { contextBridge, ipcRenderer } from 'electron';
import type { BridgeEvent } from '../main/claude-bridge.js';
import type { HubConfig } from '../main/session-store.js';
import type {
  Goal,
  VaultStatus,
  Heartbeat,
  MeshEvent,
  MemoryEntry,
  Skill,
  LogTail,
  ChannelStatus
} from '../main/system-store.js';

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
    onEvent: (callback: (event: BridgeEvent) => void): (() => void) => {
      const listener = (_evt: IpcRendererEvent, event: BridgeEvent) => callback(event);
      ipcRenderer.on('chat:event', listener);
      return () => ipcRenderer.off('chat:event', listener);
    }
  },
  goals: {
    list: (): Promise<Goal[]> => ipcRenderer.invoke('goals:list'),
    create: (payload: {
      title: string;
      objective: string;
      priority?: number;
      maxCostUsd?: number;
    }): Promise<Goal> => ipcRenderer.invoke('goals:create', payload),
    update: (id: string, patch: Partial<Goal>): Promise<Goal | null> =>
      ipcRenderer.invoke('goals:update', id, patch),
    delete: (id: string): Promise<boolean> => ipcRenderer.invoke('goals:delete', id),
    runNow: (id: string): Promise<{ ok: boolean; output: string }> =>
      ipcRenderer.invoke('goals:runNow', id)
  },
  vault: {
    status: (): Promise<VaultStatus> => ipcRenderer.invoke('vault:status'),
    cmd: (payload: {
      cmd: 'init' | 'list' | 'set' | 'get' | 'delete';
      password: string;
      args?: string[];
    }): Promise<{ ok: boolean; stdout: string; stderr: string }> =>
      ipcRenderer.invoke('vault:cmd', payload)
  },
  mesh: {
    read: (): Promise<{ heartbeats: Heartbeat[]; events: MeshEvent[] }> =>
      ipcRenderer.invoke('mesh:read')
  },
  memory: {
    list: (query?: string): Promise<MemoryEntry[]> => ipcRenderer.invoke('memory:list', query)
  },
  skills: {
    list: (): Promise<Skill[]> => ipcRenderer.invoke('skills:list')
  },
  logs: {
    list: (): Promise<Array<{ name: string; size: number; mtime: number }>> =>
      ipcRenderer.invoke('logs:list'),
    tail: (file: string, lines?: number): Promise<LogTail | null> =>
      ipcRenderer.invoke('logs:tail', file, lines)
  },
  channels: {
    list: (): Promise<ChannelStatus[]> => ipcRenderer.invoke('channels:list'),
    toggle: (unit: string, on: boolean): Promise<{ ok: boolean; msg: string }> =>
      ipcRenderer.invoke('channels:toggle', unit, on)
  }
};

contextBridge.exposeInMainWorld('mchub', api);

export type McHubApi = typeof api;
