/**
 * useClaudeStream — single React hook that owns all chat state, subscribes
 * to the bridge events from the main process, and exposes `send`/`abort`.
 *
 * We treat the message list as append-only; the current assistant message
 * is mutated in place as text-deltas and tool-use events arrive.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, ChatBlock, StreamStatus, ChatToolCall } from '../types';

// BridgeEvent shape (mirrors main/claude-bridge.ts). We don't import from
// main because the renderer is sandboxed; this is a structural type.
type BridgeEvent =
  | { kind: 'system'; payload: Record<string, unknown> }
  | { kind: 'assistant-start'; messageId: string }
  | { kind: 'text-delta'; messageId: string; index: number; text: string }
  | { kind: 'text-complete'; messageId: string; index: number; text: string }
  | { kind: 'thinking-delta'; messageId: string; index: number; text: string }
  | { kind: 'thinking-complete'; messageId: string; index: number; text: string; signature?: string }
  | { kind: 'tool-use'; messageId: string; toolUseId: string; name: string; input: unknown }
  | { kind: 'tool-result'; toolUseId: string; content: unknown; isError: boolean }
  | { kind: 'result'; result: string; costUsd?: number; durationMs?: number; isError: boolean }
  | { kind: 'raw'; payload: Record<string, unknown> }
  | { kind: 'stderr'; line: string }
  | { kind: 'spawn-error'; error: string }
  | { kind: 'exit'; code: number | null };

function newAssistantMessage(id: string): ChatMessage {
  return {
    id,
    role: 'assistant',
    blocks: [],
    timestamp: Date.now(),
    streaming: true
  };
}

function newUserMessage(text: string): ChatMessage {
  return {
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role: 'user',
    blocks: [{ type: 'text', text }],
    timestamp: Date.now()
  };
}

export function useClaudeStream() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<StreamStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  // Ref tracks the id of the in-flight assistant message so rapid events
  // don't race each other via stale state.
  const currentMsgIdRef = useRef<string | null>(null);

  // Map tool_use_id → owning message id so tool-result events can locate
  // their message without scanning.
  const toolUseOwnerRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    const off = window.mchub.chat.onEvent((event: BridgeEvent) => {
      switch (event.kind) {
        case 'assistant-start': {
          currentMsgIdRef.current = event.messageId;
          setMessages((prev) => {
            // Reuse message if it already exists (idempotent).
            if (prev.some((m) => m.id === event.messageId)) return prev;
            return [...prev, newAssistantMessage(event.messageId)];
          });
          setStatus('streaming');
          break;
        }

        case 'text-delta': {
          const msgId = currentMsgIdRef.current || event.messageId;
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === msgId);
            const blocks = idx >= 0 ? [...prev[idx].blocks] : [];
            // Find or create a text block at the given index.
            // We use a simple heuristic: the latest text block is the one
            // being streamed.
            let textBlockIdx = -1;
            for (let i = blocks.length - 1; i >= 0; i--) {
              if (blocks[i].type === 'text') {
                textBlockIdx = i;
                break;
              }
            }
            if (textBlockIdx === -1) {
              blocks.push({ type: 'text', text: event.text });
            } else {
              const existing = blocks[textBlockIdx];
              if (existing.type === 'text') {
                blocks[textBlockIdx] = {
                  type: 'text',
                  text: existing.text + event.text
                };
              }
            }

            if (idx < 0) {
              return [
                ...prev,
                { ...newAssistantMessage(msgId), blocks, streaming: true }
              ];
            }
            const next = [...prev];
            next[idx] = { ...prev[idx], blocks, streaming: true };
            return next;
          });
          break;
        }

        case 'text-complete': {
          const msgId = currentMsgIdRef.current || event.messageId;
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === msgId);
            if (idx < 0) {
              return [
                ...prev,
                {
                  ...newAssistantMessage(msgId),
                  blocks: [{ type: 'text', text: event.text }],
                  streaming: true
                }
              ];
            }
            // Replace the last streaming text block with the complete text
            // (only if it's empty or shorter — don't clobber deltas).
            const blocks = [...prev[idx].blocks];
            let textBlockIdx = -1;
            for (let i = blocks.length - 1; i >= 0; i--) {
              if (blocks[i].type === 'text') {
                textBlockIdx = i;
                break;
              }
            }
            if (textBlockIdx === -1) {
              blocks.push({ type: 'text', text: event.text });
            } else {
              const existing = blocks[textBlockIdx];
              if (existing.type === 'text' && existing.text.length < event.text.length) {
                blocks[textBlockIdx] = { type: 'text', text: event.text };
              }
            }
            const next = [...prev];
            next[idx] = { ...prev[idx], blocks };
            return next;
          });
          break;
        }

        case 'thinking-delta': {
          const msgId = currentMsgIdRef.current || event.messageId;
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === msgId);
            const blocks = idx >= 0 ? [...prev[idx].blocks] : [];
            // Find the latest thinking block and append, or create one.
            let thinkIdx = -1;
            for (let i = blocks.length - 1; i >= 0; i--) {
              if (blocks[i].type === 'thinking') {
                thinkIdx = i;
                break;
              }
              // If a non-thinking block follows, we're past this thinking run
              if (blocks[i].type !== 'thinking') break;
            }
            if (thinkIdx === -1) {
              blocks.push({ type: 'thinking', text: event.text });
            } else {
              const existing = blocks[thinkIdx];
              if (existing.type === 'thinking') {
                blocks[thinkIdx] = {
                  type: 'thinking',
                  text: existing.text + event.text,
                  signature: existing.signature
                };
              }
            }
            if (idx < 0) {
              return [
                ...prev,
                { ...newAssistantMessage(msgId), blocks, streaming: true }
              ];
            }
            const next = [...prev];
            next[idx] = { ...prev[idx], blocks, streaming: true };
            return next;
          });
          break;
        }

        case 'thinking-complete': {
          const msgId = currentMsgIdRef.current || event.messageId;
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === msgId);
            if (idx < 0) {
              return [
                ...prev,
                {
                  ...newAssistantMessage(msgId),
                  blocks: [{ type: 'thinking', text: event.text, signature: event.signature }],
                  streaming: true
                }
              ];
            }
            const blocks = [...prev[idx].blocks];
            let thinkIdx = -1;
            for (let i = blocks.length - 1; i >= 0; i--) {
              if (blocks[i].type === 'thinking') {
                thinkIdx = i;
                break;
              }
            }
            if (thinkIdx === -1) {
              blocks.push({ type: 'thinking', text: event.text, signature: event.signature });
            } else {
              const existing = blocks[thinkIdx];
              if (existing.type === 'thinking' && existing.text.length < event.text.length) {
                blocks[thinkIdx] = { type: 'thinking', text: event.text, signature: event.signature };
              }
            }
            const next = [...prev];
            next[idx] = { ...prev[idx], blocks };
            return next;
          });
          break;
        }

        case 'tool-use': {
          const msgId = currentMsgIdRef.current || event.messageId;
          toolUseOwnerRef.current.set(event.toolUseId, msgId);
          const call: ChatToolCall = {
            id: event.toolUseId,
            name: event.name,
            input: event.input,
            pending: true
          };
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === msgId);
            const toolBlock: ChatBlock = { type: 'tool', call };
            if (idx < 0) {
              return [
                ...prev,
                { ...newAssistantMessage(msgId), blocks: [toolBlock], streaming: true }
              ];
            }
            const blocks = [...prev[idx].blocks];
            // Dedupe: if we've already added a block for this tool id, skip.
            const existingToolIdx = blocks.findIndex(
              (b) => b.type === 'tool' && b.call.id === event.toolUseId
            );
            if (existingToolIdx >= 0) return prev;
            blocks.push(toolBlock);
            const next = [...prev];
            next[idx] = { ...prev[idx], blocks };
            return next;
          });
          break;
        }

        case 'tool-result': {
          const msgId = toolUseOwnerRef.current.get(event.toolUseId);
          if (!msgId) break;
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === msgId);
            if (idx < 0) return prev;
            const blocks = prev[idx].blocks.map((b) => {
              if (b.type === 'tool' && b.call.id === event.toolUseId) {
                return {
                  type: 'tool' as const,
                  call: {
                    ...b.call,
                    result: event.content,
                    isError: event.isError,
                    pending: false
                  }
                };
              }
              return b;
            });
            const next = [...prev];
            next[idx] = { ...prev[idx], blocks };
            return next;
          });
          break;
        }

        case 'result': {
          const msgId = currentMsgIdRef.current;
          setMessages((prev) => {
            if (!msgId) return prev;
            const idx = prev.findIndex((m) => m.id === msgId);
            if (idx < 0) return prev;
            const next = [...prev];
            next[idx] = {
              ...prev[idx],
              streaming: false,
              meta: {
                costUsd: event.costUsd,
                durationMs: event.durationMs,
                isError: event.isError
              }
            };
            return next;
          });
          break;
        }

        case 'spawn-error': {
          setError(event.error);
          setStatus('error');
          break;
        }

        case 'exit': {
          // Mark any still-streaming message as done.
          setMessages((prev) =>
            prev.map((m) => (m.streaming ? { ...m, streaming: false } : m))
          );
          currentMsgIdRef.current = null;
          toolUseOwnerRef.current.clear();
          setStatus('idle');
          break;
        }

        default:
          // raw/system/stderr — ignore for now, could surface in a debug panel.
          break;
      }
    });
    return off;
  }, []);

  const send = useCallback(async (text: string) => {
    if (!text.trim()) return;
    setError(null);
    setStatus('sending');
    setMessages((prev) => [...prev, newUserMessage(text)]);
    const res = await window.mchub.chat.send(text);
    if (!res.ok) {
      setError(res.error || 'unknown error');
      setStatus('error');
    }
  }, []);

  const abort = useCallback(async () => {
    await window.mchub.chat.abort();
  }, []);

  const clear = useCallback(() => {
    setMessages([]);
    setError(null);
    setStatus('idle');
    // Reset refs so stale tool-use IDs from the previous session don't bleed
    // into the next one after a session reset.
    currentMsgIdRef.current = null;
    toolUseOwnerRef.current.clear();
  }, []);

  return { messages, status, error, send, abort, clear };
}
