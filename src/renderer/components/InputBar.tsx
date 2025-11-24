import React, { useCallback, useEffect, useRef, useState } from 'react';

interface InputBarProps {
  onSend: (text: string) => void;
  disabled: boolean;
}

export function InputBar({ onSend, disabled }: InputBarProps) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea up to a cap
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 240) + 'px';
  }, [text]);

  // Focus on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const submit = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
  }, [text, disabled, onSend]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="glass-panel-lg p-3 mx-6 mb-4 shrink-0">
      <div className="flex items-end gap-3">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            disabled
              ? 'Master Control is thinking…'
              : 'Message Master Control  ·  Enter to send  ·  Shift+Enter for newline'
          }
          disabled={disabled}
          rows={1}
          className="flex-1 bg-transparent resize-none outline-none text-slate-100 placeholder:text-ink-300 font-sans text-sm leading-relaxed max-h-60 disabled:opacity-50"
        />
        <button
          onClick={submit}
          disabled={disabled || !text.trim()}
          className="font-mono text-[10px] tracking-widest px-4 py-2 rounded-lg border border-teal/40 text-teal hover:bg-teal/10 disabled:opacity-30 disabled:cursor-not-allowed transition shrink-0"
        >
          SEND →
        </button>
      </div>
    </div>
  );
}
