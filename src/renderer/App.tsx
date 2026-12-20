import React, { useEffect, useState } from 'react';
import { TitleBar } from './components/TitleBar';
import { StatusBar } from './components/StatusBar';
import { ChatView } from './components/ChatView';
import { InputBar } from './components/InputBar';
import { AboutModal } from './components/AboutModal';
import { Sidebar, type TabKey } from './components/Sidebar';
import { GoalsTab } from './components/tabs/GoalsTab';
import { ChannelsTab } from './components/tabs/ChannelsTab';
import { VaultTab } from './components/tabs/VaultTab';
import { MeshTab } from './components/tabs/MeshTab';
import { MemoryTab } from './components/tabs/MemoryTab';
import { SkillsTab } from './components/tabs/SkillsTab';
import { LogsTab } from './components/tabs/LogsTab';
import { useClaudeStream } from './hooks/useClaudeStream';

export default function App() {
  const { messages, status, error, send, abort, clear } = useClaudeStream();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [workingDir, setWorkingDir] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('chat');

  useEffect(() => {
    window.mchub.config.get().then((cfg) => {
      setSessionId(cfg.masterSessionId);
      setWorkingDir(cfg.workingDir);
    });
  }, []);

  const handleReset = async () => {
    if (!confirm('Fork a new master session? This clears the current chat.')) return;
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

      <div className="flex-1 flex min-h-0">
        <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

        <main className="flex-1 flex flex-col min-h-0">
          {activeTab === 'chat' && (
            <>
              <ChatView messages={messages} status={status} />
              <InputBar onSend={send} disabled={disabled} />
            </>
          )}
          {activeTab === 'goals' && <GoalsTab />}
          {activeTab === 'channels' && <ChannelsTab />}
          {activeTab === 'vault' && <VaultTab />}
          {activeTab === 'mesh' && <MeshTab />}
          {activeTab === 'memory' && <MemoryTab />}
          {activeTab === 'skills' && <SkillsTab />}
          {activeTab === 'logs' && <LogsTab />}
        </main>
      </div>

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
