import { useState } from 'react';
import { Lobby } from './components/Lobby';
import { Table } from './components/Table';

export type AppView = 'lobby' | 'table';

export interface ConnectionInfo {
  serverUrl: string;
  roomId: string;
  nickname: string;
  initialChips?: number;
}

export default function App() {
  const [view, setView] = useState<AppView>('lobby');
  const [connectionInfo, setConnectionInfo] = useState<ConnectionInfo | null>(null);

  const handleJoinRoom = (info: ConnectionInfo) => {
    setConnectionInfo(info);
    setView('table');
  };

  const handleLeaveRoom = () => {
    setConnectionInfo(null);
    setView('lobby');
  };

  return (
    <div className="min-h-screen bg-gray-900">
      {view === 'lobby' && <Lobby onJoinRoom={handleJoinRoom} />}
      {view === 'table' && connectionInfo && (
        <Table connectionInfo={connectionInfo} onLeave={handleLeaveRoom} />
      )}
    </div>
  );
}
