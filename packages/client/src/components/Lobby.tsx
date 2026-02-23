import { useState, useEffect, useRef, useCallback } from 'react';
import { ConnectionInfo } from '../App';

interface LanRoom {
  id: string;
  name: string;
  hostNickname: string;
  playerCount: number;
  maxPlayers: number;
  status: string;
}

interface LobbyProps {
  onJoinRoom: (info: ConnectionInfo) => void;
}

export function Lobby({ onJoinRoom }: LobbyProps) {
  const [mode, setMode] = useState<'select' | 'create' | 'join'>('select');
  const [nickname, setNickname] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [roomId, setRoomId] = useState('');
  const [isLan, setIsLan] = useState(true);
  const [lanRooms, setLanRooms] = useState<LanRoom[]>([]);
  const [error, setError] = useState('');
  const [initialChips, setInitialChips] = useState(1000);

  // Auto-detect LAN rooms via UDP listener (simplified: using HTTP polling)
  useEffect(() => {
    if (!isLan) return;
    const baseUrl = `http://${window.location.hostname}:3001`;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${baseUrl}/api/rooms`);
        if (res.ok) {
          const rooms = await res.json();
          setLanRooms(rooms);
        }
      } catch {
        // Server not found
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [isLan]);

  const getServerUrl = () => {
    if (isLan) {
      return `http://${window.location.hostname}:3001`;
    }
    return serverUrl.startsWith('http') ? serverUrl : `http://${serverUrl}`;
  };

  const handleCreate = () => {
    if (!nickname.trim()) { setError('请输入昵称'); return; }
    onJoinRoom({
      serverUrl: getServerUrl(),
      roomId: '__CREATE__',
      nickname: nickname.trim(),
      initialChips,
    });
  };

  const handleJoin = (id?: string) => {
    if (!nickname.trim()) { setError('请输入昵称'); return; }
    const rid = id || roomId.trim().toUpperCase();
    if (!rid) { setError('请输入房间号'); return; }
    onJoinRoom({
      serverUrl: getServerUrl(),
      roomId: rid,
      nickname: nickname.trim(),
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900">
      <div className="bg-gray-800 rounded-xl p-8 w-full max-w-md shadow-2xl">
        <h1 className="text-3xl font-bold text-center mb-2 text-green-400">🃏 德州扑克</h1>
        <p className="text-gray-400 text-center mb-6">多人在线对战</p>

        {error && (
          <div className="bg-red-900/50 text-red-300 px-4 py-2 rounded mb-4 text-sm">
            {error}
          </div>
        )}

        {/* Nickname */}
        <div className="mb-4">
          <label className="block text-gray-300 text-sm mb-1">昵称</label>
          <input
            type="text"
            value={nickname}
            onChange={e => { setNickname(e.target.value); setError(''); }}
            placeholder="输入你的昵称"
            className="w-full bg-gray-700 text-white px-4 py-2 rounded-lg focus:ring-2 focus:ring-green-500 outline-none"
            maxLength={16}
          />
        </div>

        {/* Connection Mode */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setIsLan(true)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
              isLan ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            🏠 本地联网
          </button>
          <button
            onClick={() => setIsLan(false)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
              !isLan ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            🌐 在线联网
          </button>
        </div>

        {/* Online: Server URL */}
        {!isLan && (
          <div className="mb-4">
            <label className="block text-gray-300 text-sm mb-1">服务器地址</label>
            <input
              type="text"
              value={serverUrl}
              onChange={e => setServerUrl(e.target.value)}
              placeholder="例: play.example.com:3001"
              className="w-full bg-gray-700 text-white px-4 py-2 rounded-lg focus:ring-2 focus:ring-green-500 outline-none"
            />
          </div>
        )}

        {/* LAN Rooms */}
        {isLan && lanRooms.length > 0 && (
          <div className="mb-4">
            <label className="block text-gray-300 text-sm mb-2">发现的房间</label>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {lanRooms.map(room => (
                <button
                  key={room.id}
                  onClick={() => handleJoin(room.id)}
                  className="w-full bg-gray-700 hover:bg-gray-600 text-left px-4 py-2 rounded-lg transition"
                >
                  <div className="flex justify-between items-center">
                    <span className="text-white font-medium">{room.name}</span>
                    <span className="text-gray-400 text-sm">
                      {room.playerCount}/{room.maxPlayers}
                    </span>
                  </div>
                  <div className="text-gray-400 text-xs">
                    房主: {room.hostNickname} · {room.status === 'waiting' ? '等待中' : '游戏中'}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Initial Chips */}
        <div className="mb-4">
          <label className="block text-gray-300 text-sm mb-1">初始筹码</label>
          <div className="flex gap-2">
            {[500, 1000, 2000, 5000].map(v => (
              <button
                key={v}
                onClick={() => setInitialChips(v)}
                className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition ${
                  initialChips === v ? 'bg-yellow-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <input
            type="number"
            value={initialChips}
            onChange={e => setInitialChips(Math.max(1, Number(e.target.value)))}
            className="w-full mt-2 bg-gray-700 text-white px-4 py-2 rounded-lg focus:ring-2 focus:ring-yellow-500 outline-none text-center font-mono"
            min={1}
          />
        </div>

        {/* Actions */}
        <div className="space-y-3">
          <button
            onClick={handleCreate}
            className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-medium transition"
          >
            创建房间
          </button>

          <div className="flex gap-2">
            <input
              type="text"
              value={roomId}
              onChange={e => setRoomId(e.target.value.toUpperCase())}
              placeholder="输入房间号"
              className="flex-1 bg-gray-700 text-white px-4 py-2 rounded-lg focus:ring-2 focus:ring-green-500 outline-none tracking-widest text-center font-mono"
              maxLength={6}
            />
            <button
              onClick={() => handleJoin()}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition"
            >
              加入
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
