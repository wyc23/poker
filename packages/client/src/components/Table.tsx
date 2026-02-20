import { useEffect, useState } from 'react';
import { ConnectionInfo } from '../App';
import { useSocket } from '../hooks/useSocket';
import { useGame } from '../hooks/useGame';
import { PlayerSeat } from './PlayerSeat';
import { CardGroup } from './Cards';
import { ActionPanel } from './ActionPanel';
import { ChatBox } from './ChatBox';
import { GameInfo } from './GameInfo';
import { HAND_RANK_NAMES } from '@poker/shared';

interface TableProps {
  connectionInfo: ConnectionInfo;
  onLeave: () => void;
}

// 10 seat positions arranged in an ellipse
const SEAT_POSITIONS = [
  { top: '85%', left: '50%' },   // 0: bottom center
  { top: '78%', left: '20%' },   // 1: bottom left
  { top: '55%', left: '5%' },    // 2: left
  { top: '30%', left: '8%' },    // 3: upper left
  { top: '12%', left: '25%' },   // 4: top left
  { top: '5%', left: '50%' },    // 5: top center
  { top: '12%', left: '75%' },   // 6: top right
  { top: '30%', left: '92%' },   // 7: upper right
  { top: '55%', left: '95%' },   // 8: right
  { top: '78%', left: '80%' },   // 9: bottom right
];

export function Table({ connectionInfo, onLeave }: TableProps) {
  const [roomId, setRoomId] = useState(connectionInfo.roomId);
  const [joined, setJoined] = useState(false);

  const { store, onGameState, onRoomState, onChatMessage, onGameStarted, onGameEnded, onError } = useGame();

  const { connected, createRoom, joinRoom, leaveRoom, startGame, sendAction, sendChat } = useSocket({
    serverUrl: connectionInfo.serverUrl,
    onGameState,
    onRoomState,
    onChatMessage,
    onGameStarted,
    onGameEnded,
    onError,
  });

  // Join/Create room on mount
  useEffect(() => {
    if (!connected) return;

    const init = async () => {
      if (connectionInfo.roomId === '__CREATE__') {
        const newRoomId = await createRoom(connectionInfo.nickname);
        if (newRoomId) {
          setRoomId(newRoomId);
          setJoined(true);
        }
      } else {
        const result = await joinRoom(connectionInfo.roomId, connectionInfo.nickname);
        if (result.success) {
          setJoined(true);
        } else {
          onError(result.error ?? '加入失败');
        }
      }
    };
    init();
  }, [connected]);

  const handleLeave = () => {
    leaveRoom();
    onLeave();
  };

  const gs = store.gameState;

  const isMyTurn = gs
    ? gs.players[gs.currentPlayerIndex]?.id === gs.myPlayerId
    : false;

  const myPlayer = gs?.players.find(p => p.id === gs.myPlayerId);
  const isHost = store.roomInfo?.hostNickname === connectionInfo.nickname;
  const canStart = isHost && gs?.phase === 'waiting' && (gs?.players.length ?? 0) >= 2;
  const isFinished = gs?.phase === 'finished' || gs?.phase === 'showdown';

  return (
    <div className="min-h-screen bg-gray-900 flex">
      {/* Main Table Area */}
      <div className="flex-1 relative">
        {/* Top Bar */}
        <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-2 bg-gray-900/80 backdrop-blur">
          <button onClick={handleLeave} className="text-gray-400 hover:text-white text-sm">
            ← 离开房间
          </button>
          <div className="flex items-center gap-2">
            {!connected && <span className="text-red-400 text-sm">● 断线</span>}
            {connected && <span className="text-green-400 text-sm">● 在线</span>}
          </div>
        </div>

        {/* Felt Table */}
        <div className="absolute inset-0 flex items-center justify-center p-16 pt-20">
          <div className="relative w-full h-full max-w-4xl max-h-[500px]">
            {/* Table surface */}
            <div className="absolute inset-[10%] bg-gradient-to-b from-felt to-felt-dark rounded-[50%] border-8 border-amber-900 shadow-2xl" />

            {/* Community Cards */}
            {gs && gs.communityCards.length > 0 && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
                <CardGroup cards={gs.communityCards} size="md" />
              </div>
            )}

            {/* Pot Display */}
            {gs && (
              <div className="absolute top-[35%] left-1/2 -translate-x-1/2 z-10">
                <div className="bg-black/50 text-yellow-400 px-3 py-1 rounded-full text-sm font-bold">
                  💰 ${gs.pots.reduce((s, p) => s + p.amount, 0)}
                </div>
              </div>
            )}

            {/* Player Seats */}
            {gs?.players.map(player => (
              <PlayerSeat
                key={player.id}
                player={player}
                isMe={player.id === gs.myPlayerId}
                isCurrentTurn={gs.players[gs.currentPlayerIndex]?.id === player.id}
                myCards={player.id === gs.myPlayerId ? gs.myCards : []}
                position={SEAT_POSITIONS[player.seatIndex] || SEAT_POSITIONS[0]}
              />
            ))}

            {/* Start / Waiting overlay */}
            {gs?.phase === 'waiting' && (
              <div className="absolute inset-0 flex items-center justify-center z-20">
                <div className="text-center">
                  <p className="text-gray-400 mb-2">
                    {(gs.players.length ?? 0)} 名玩家已就位
                  </p>
                  {canStart ? (
                    <button
                      onClick={startGame}
                      className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-xl font-bold text-lg transition"
                    >
                      开始游戏
                    </button>
                  ) : (
                    <p className="text-gray-500 text-sm">等待房主开始游戏...</p>
                  )}
                </div>
              </div>
            )}

            {/* Winners overlay */}
            {store.winners && (
              <div className="absolute inset-0 flex items-center justify-center z-20 bg-black/40 rounded-[50%]">
                <div className="bg-gray-800 rounded-xl p-6 text-center shadow-2xl">
                  <h3 className="text-yellow-400 text-xl font-bold mb-2">🏆 赢家</h3>
                  {store.winners.map((w, i) => {
                    const winnerPlayer = gs?.players.find(p => p.id === w.playerId);
                    return (
                      <div key={i} className="text-white">
                        <span className="font-medium">{winnerPlayer?.nickname ?? 'Unknown'}</span>
                        <span className="text-yellow-300 ml-2">+${w.amount}</span>
                        {w.hand && (
                          <span className="text-gray-400 ml-2 text-sm">{HAND_RANK_NAMES[w.hand.rank]}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Action Panel - bottom */}
        {gs && isMyTurn && gs.phase === 'betting' && myPlayer && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-full max-w-lg px-4">
            <ActionPanel
              availableActions={gs.availableActions}
              currentBet={gs.currentBet}
              myBet={myPlayer.currentBet}
              myChips={myPlayer.chips}
              minRaise={gs.minRaise}
              onAction={sendAction}
            />
          </div>
        )}

        {/* Error Toast */}
        {store.error && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-red-900/90 text-red-200 px-4 py-2 rounded-lg text-sm">
            {store.error}
          </div>
        )}
      </div>

      {/* Sidebar */}
      <div className="w-72 bg-gray-850 border-l border-gray-700 flex flex-col gap-3 p-3">
        {gs && (
          <GameInfo
            roomId={roomId !== '__CREATE__' ? roomId : (store.roomInfo?.id ?? '')}
            bettingRound={gs.bettingRound}
            pots={gs.pots}
            config={gs.config}
            phase={gs.phase}
          />
        )}
        <div className="flex-1">
          <ChatBox messages={store.messages} onSend={sendChat} />
        </div>
      </div>
    </div>
  );
}
