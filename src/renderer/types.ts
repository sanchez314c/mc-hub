/**
 * Renderer-side chat types. These mirror the bridge events but are
 * organized around UI concerns rather than wire format.
 */

export type ChatRole = 'user' | 'assistant' | 'system';

export interface ChatToolCall {
  id: string;
  name: string;
  input: unknown;
  result?: unknown;
  isError?: boolean;
  /** True while the tool call is in flight (tool_use seen, no result yet). */
  pending: boolean;
}

export interface ChatTextBlock {
  type: 'text';
  text: string;
}

export interface ChatToolBlock {
  type: 'tool';
  call: ChatToolCall;
}

export interface ChatThinkingBlock {
  type: 'thinking';
  text: string;
  signature?: string;
}

export type ChatBlock = ChatTextBlock | ChatToolBlock | ChatThinkingBlock;

export interface ChatMessage {
  id: string;
  role: ChatRole;
  blocks: ChatBlock[];
  timestamp: number;
  /** True while an assistant message is still streaming in. */
  streaming?: boolean;
  /** Present on the final result message from the bridge. */
  meta?: {
    costUsd?: number;
    durationMs?: number;
    isError?: boolean;
  };
}

export type StreamStatus = 'idle' | 'sending' | 'streaming' | 'error';
