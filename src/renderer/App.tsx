import React, { useEffect, useState } from 'react';
import { TitleBar } from './components/TitleBar';
import { StatusBar } from './components/StatusBar';
import { ChatView } from './components/ChatView';
import { InputBar } from './components/InputBar';
import { AboutModal } from './components/AboutModal';
import { useClaudeStream } from './hooks/useClaudeStream';

export default function App() {
  const { messages, status, error, send, abort, clear } = useClaudeStream();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [workingDir, setWorkingDir] = useState('');

  // Load config once on mount
  useEffect(() => {
    window.mchub.config.get().then((cfg) => {
      setSessionId(cfg.masterSessionId);
      setWorkingDir(cfg.workingDir);
    });
  }, []);

  const handleReset = async () => {
    if (!confirm('Fork a new master session? This clears the current conversation.')) return;
    const newId = await window.mchub.session.reset();
    setSessionId(newId);
    clear();
  };

  const disabled = status === 'sending' || status === 'streaming';

  return (
    <div className="h-full w-full flex flex-col">
      <TitleBar
        status={status}
        sessionId={sessionId}
        onAbout={() => setAboutOpen(true)}
        onReset={handleReset}
        onAbort={abort}
      />

      <main className="flex-1 flex flex-col min-h-0">
        <ChatView messages={messages} />
        <InputBar onSend={send} disabled={disabled} />
      </main>

      <StatusBar
        status={status}
        messages={messages}
        error={error}
        workingDir={workingDir}
      />

      <AboutModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        sessionId={sessionId}
      />
    </div>
  );
}
