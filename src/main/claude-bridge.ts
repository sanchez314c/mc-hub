/**
 * claude-bridge.ts — spawns the Claude Code CLI as a subprocess and streams
 * its stream-json output back to the renderer via callbacks.
 *
 * Strategy: one subprocess per user turn. The master session lives on disk
 * under ~/.claude/projects/[slug]/[sessionId].jsonl. We spawn with --session-id
 * on the very first turn (creates the session) and --resume on every turn
 * after (reloads the full conversation history).
 *
 * The CLI already has access to every plugin, MCP server, skill, memory,
 * mesh, and hook that the user's Claude Code environment provides. MC Hub
 * inherits all of it for free by routing through this subprocess.
 */

import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';

export type BridgeStatus = 'idle' | 'running' | 'error';

export interface BridgeTurnOptions {
  /** The master session UUID (created/resumed). */
  sessionId: string;
  /** The user's text message. */
  text: string;
  /** Whether this is the very first turn — use --session-id instead of --resume. */
  isFirstTurn: boolean;
  /** Permission mode forwarded to the CLI. */
  permissionMode?: 'acceptEdits' | 'bypassPermissions' | 'default' | 'plan';
  /** Working directory the CLI runs in. */
  cwd?: string;
  /** Optional absolute path to the claude binary. Defaults to PATH lookup. */
  claudeBin?: string;
}

/**
 * Canonical event shapes we forward to the renderer. We keep them loose
 * because the Claude CLI adds fields over time and we don't want to drop
 * anything useful.
 */
export type BridgeEvent =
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

export class ClaudeBridge extends EventEmitter {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private stdoutBuf = '';
  private stderrBuf = '';
  private status: BridgeStatus = 'idle';
  /**
   * ID of the currently-streaming assistant message. Set from a
   * stream_event.message_start and used to tag every subsequent delta /
   * tool-use event until the next message_start or turn end.
   */
  private currentMessageId: string | null = null;
  /** Tool use ids we've already emitted for the current message. */
  private emittedToolUseIds = new Set<string>();

  getStatus(): BridgeStatus {
    return this.status;
  }

  /**
   * Run one full turn: spawn the CLI, stream events, resolve when the
   * subprocess exits. Returns the final result string (or empty string).
   */
  runTurn(opts: BridgeTurnOptions): Promise<{ result: string; code: number | null }> {
    if (this.proc) {
      return Promise.reject(new Error('bridge is already running a turn'));
    }

    return new Promise((resolve) => {
      const args: string[] = [
        '-p',
        '--output-format',
        'stream-json',
        '--include-partial-messages',
        '--verbose',
        '--dangerously-skip-permissions'
      ];

      if (opts.permissionMode && opts.permissionMode !== 'bypassPermissions') {
        args.splice(args.indexOf('--dangerously-skip-permissions'), 1);
        args.push('--permission-mode', opts.permissionMode);
      }

      if (opts.isFirstTurn) {
        args.push('--session-id', opts.sessionId);
      } else {
        args.push('--resume', opts.sessionId);
      }

      // The prompt goes last as a positional arg.
      args.push(opts.text);

      const bin = opts.claudeBin || 'claude';
      this.status = 'running';
      this.currentMessageId = null;
      this.emittedToolUseIds.clear();

      let finalResult = '';

      try {
        this.proc = spawn(bin, args, {
          cwd: opts.cwd || process.env.HOME,
          env: process.env,
          stdio: ['pipe', 'pipe', 'pipe']
        });
      } catch (err) {
        this.status = 'error';
        this.emitEvent({ kind: 'spawn-error', error: String(err) });
        resolve({ result: '', code: null });
        return;
      }

      // We don't write to stdin for -p mode (prompt is a positional arg),
      // but we close stdin so the CLI doesn't block waiting on it.
      this.proc.stdin.end();

      this.proc.stdout.on('data', (chunk: Buffer) => {
        this.stdoutBuf += chunk.toString('utf8');
        let newlineIdx: number;
        while ((newlineIdx = this.stdoutBuf.indexOf('\n')) !== -1) {
          const line = this.stdoutBuf.slice(0, newlineIdx).trim();
          this.stdoutBuf = this.stdoutBuf.slice(newlineIdx + 1);
          if (!line) continue;
          const ev = this.parseLine(line);
          if (ev?.kind === 'result' && typeof (ev as { result: string }).result === 'string') {
            finalResult = (ev as { result: string }).result;
          }
        }
      });

      this.proc.stderr.on('data', (chunk: Buffer) => {
        this.stderrBuf += chunk.toString('utf8');
        let newlineIdx: number;
        while ((newlineIdx = this.stderrBuf.indexOf('\n')) !== -1) {
          const line = this.stderrBuf.slice(0, newlineIdx);
          this.stderrBuf = this.stderrBuf.slice(newlineIdx + 1);
          if (line.trim()) this.emitEvent({ kind: 'stderr', line });
        }
      });

      this.proc.on('error', (err) => {
        this.status = 'error';
        this.emitEvent({ kind: 'spawn-error', error: err.message });
      });

      this.proc.on('close', (code) => {
        // Flush any trailing buffered stdout line.
        if (this.stdoutBuf.trim()) {
          const ev = this.parseLine(this.stdoutBuf.trim());
          if (ev?.kind === 'result') {
            finalResult = (ev as { result: string }).result;
          }
        }
        // Flush any trailing buffered stderr line.
        if (this.stderrBuf.trim()) {
          this.emitEvent({ kind: 'stderr', line: this.stderrBuf.trim() });
        }
        this.stdoutBuf = '';
        this.stderrBuf = '';
        this.proc = null;
        this.status = 'idle';
        this.emitEvent({ kind: 'exit', code });
        resolve({ result: finalResult, code });
      });
    });
  }

  /**
   * Kill the current subprocess if one is running. Used when the user wants
   * to interrupt a long-running turn.
   *
   * Sends SIGTERM first; escalates to SIGKILL after 5 s if the process has
   * not exited, preventing zombie processes.
   */
  abort(): void {
    if (!this.proc) return;
    const proc = this.proc;
    proc.kill('SIGTERM');
    const escalate = setTimeout(() => {
      // If still alive after 5 s, force-kill.
      try {
        proc.kill('SIGKILL');
      } catch {
        // Process may already be gone — ignore.
      }
    }, 5000);
    // Clear the escalation timer if the process exits on its own.
    proc.once('close', () => clearTimeout(escalate));
  }

  /**
   * Parse one JSON line from the CLI's stream-json output and emit one or
   * more normalized BridgeEvents. Returns the primary event (or null).
   */
  private parseLine(line: string): BridgeEvent | null {
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(line);
    } catch {
      // Not JSON, treat as raw log line.
      this.emitEvent({ kind: 'stderr', line });
      return null;
    }

    const type = payload.type as string | undefined;

    // Always forward the raw frame so the renderer can inspect anything
    // we haven't explicitly modeled yet.
    this.emitEvent({ kind: 'raw', payload });

    switch (type) {
      case 'system': {
        const ev: BridgeEvent = { kind: 'system', payload };
        this.emitEvent(ev);
        return ev;
      }

      case 'assistant': {
        // This event arrives AFTER all stream_event deltas for a message and
        // carries the fully-resolved content array. We use it to:
        //   1. Ensure the message is tracked (defensive — message_start
        //      should already have fired).
        //   2. Emit tool-use events with complete input objects (the partial
        //      input_json_delta stream is hard to re-assemble correctly).
        //   3. Backfill text-complete if no stream deltas were seen (e.g.
        //      non-streaming model).
        const message = payload.message as
          | { id?: string; content?: Array<Record<string, unknown>> }
          | undefined;
        if (!message) return null;
        const messageId = message.id || this.currentMessageId || `msg_${Date.now()}`;

        if (this.currentMessageId !== messageId) {
          this.currentMessageId = messageId;
          this.emittedToolUseIds.clear();
          this.emitEvent({ kind: 'assistant-start', messageId });
        }

        const content = Array.isArray(message.content) ? message.content : [];
        content.forEach((block, index) => {
          const blockType = block.type as string | undefined;
          if (blockType === 'text') {
            // Emit text-complete as a defensive backfill. The renderer's
            // delta accumulator will prefer the longer of delta-built vs
            // complete, so this is a no-op when streaming worked.
            const text = (block.text as string) || '';
            if (text) {
              this.emitEvent({ kind: 'text-complete', messageId, index, text });
            }
          } else if (blockType === 'thinking') {
            const text = (block.thinking as string) || '';
            const signature = (block.signature as string) || undefined;
            if (text) {
              this.emitEvent({ kind: 'thinking-complete', messageId, index, text, signature });
            }
          } else if (blockType === 'tool_use') {
            const toolUseId = (block.id as string) || '';
            if (toolUseId && !this.emittedToolUseIds.has(toolUseId)) {
              this.emittedToolUseIds.add(toolUseId);
              this.emitEvent({
                kind: 'tool-use',
                messageId,
                toolUseId,
                name: (block.name as string) || 'unknown',
                input: block.input
              });
            }
          }
        });
        return { kind: 'assistant-start', messageId };
      }

      case 'user': {
        // user messages from the CLI are tool_result blocks being fed back
        // into the model. Surface them as tool-result events.
        const message = payload.message as
          | { content?: Array<Record<string, unknown>> }
          | undefined;
        if (!message || !Array.isArray(message.content)) return null;
        for (const block of message.content) {
          if (block.type === 'tool_result') {
            this.emitEvent({
              kind: 'tool-result',
              toolUseId: (block.tool_use_id as string) || '',
              content: block.content,
              isError: Boolean(block.is_error)
            });
          }
        }
        return null;
      }

      case 'stream_event': {
        // Partial message chunks — message_start, content_block_delta, etc.
        // See Anthropic Messages API streaming docs for event shapes.
        const event = payload.event as
          | {
              type?: string;
              index?: number;
              delta?: Record<string, unknown>;
              content_block?: Record<string, unknown>;
              message?: { id?: string };
            }
          | undefined;
        if (!event) return null;

        // message_start — capture the real message id and kick off a new
        // assistant message on the renderer side.
        if (event.type === 'message_start') {
          const msgId = event.message?.id;
          if (msgId) {
            this.currentMessageId = msgId;
            this.emittedToolUseIds.clear();
            this.emitEvent({ kind: 'assistant-start', messageId: msgId });
          }
          return null;
        }

        // text_delta — append to the current streaming text block.
        if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
          const msgId = this.currentMessageId;
          if (!msgId) return null;
          const index = event.index ?? 0;
          const text = (event.delta.text as string) || '';
          if (!text) return null;
          const delta: BridgeEvent = {
            kind: 'text-delta',
            messageId: msgId,
            index,
            text
          };
          this.emitEvent(delta);
          return delta;
        }

        // thinking_delta — append to the current streaming thinking block.
        if (event.type === 'content_block_delta' && event.delta?.type === 'thinking_delta') {
          const msgId = this.currentMessageId;
          if (!msgId) return null;
          const index = event.index ?? 0;
          const text = (event.delta.thinking as string) || '';
          if (!text) return null;
          const delta: BridgeEvent = {
            kind: 'thinking-delta',
            messageId: msgId,
            index,
            text
          };
          this.emitEvent(delta);
          return delta;
        }

        // signature_delta — intentionally ignored (internal verification
        // data, not meaningful to show to the user).

        // content_block_start for tool_use — we COULD emit a placeholder
        // here, but the tool input streams in via input_json_delta and is
        // hard to reassemble. We wait for the terminal 'assistant' event
        // which carries the fully-assembled tool_use block. This does mean
        // a brief delay before the tool card appears, but it's correct.
        return null;
      }

      case 'result': {
        const ev: BridgeEvent = {
          kind: 'result',
          result: (payload.result as string) || '',
          costUsd: payload.total_cost_usd as number | undefined,
          durationMs: payload.duration_ms as number | undefined,
          isError: Boolean(payload.is_error)
        };
        this.emitEvent(ev);
        return ev;
      }

      default:
        return null;
    }
  }

  private emitEvent(ev: BridgeEvent): void {
    this.emit('event', ev);
  }
}
