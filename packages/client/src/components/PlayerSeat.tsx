import { PublicPlayer, Card } from '@poker/shared';
import { PokerCard } from './Cards';

interface PlayerSeatProps {
  player: PublicPlayer;
  isMe: boolean;
  isCurrentTurn: boolean;
  myCards: Card[];
  position: { top: string; left: string };
  countdown: number | null;
}

const STATUS_LABELS: Record<string, string> = {
  active: '',
  folded: '弃牌',
  'all-in': 'ALL IN',
  waiting: '等待中',
  disconnected: '断线',
};

export function PlayerSeat({ player, isMe, isCurrentTurn, myCards, position, countdown }: PlayerSeatProps) {
  const isFolded = player.status === 'folded';
  const isAllIn = player.status === 'all-in';

  return (
    <div
      className={`absolute transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1`}
      style={{ top: position.top, left: position.left }}
    >
      {/* Cards */}
      <div className="flex gap-0.5">
        {isMe && myCards.length > 0 ? (
          myCards.map((card, i) => <PokerCard key={i} card={card} size="sm" />)
        ) : player.hasCards ? (
          <>
            <PokerCard faceDown size="sm" />
            <PokerCard faceDown size="sm" />
          </>
        ) : null}
      </div>

      {/* Player Info */}
      <div
        className={`rounded-xl px-3 py-1.5 text-center min-w-[80px] border-2 transition-all ${
          isCurrentTurn
            ? 'border-yellow-400 bg-gray-800 shadow-lg shadow-yellow-400/20'
            : isMe
            ? 'border-green-500 bg-gray-800'
            : isFolded
            ? 'border-gray-600 bg-gray-800/50 opacity-50'
            : 'border-gray-600 bg-gray-800'
        }`}
      >
        <div className={`text-xs font-medium truncate max-w-[80px] ${isMe ? 'text-green-400' : 'text-white'}`}>
          {player.nickname}
          {player.isDealer && <span className="ml-1 text-yellow-400">D</span>}
          {player.isSmallBlind && <span className="ml-1 text-blue-400">SB</span>}
          {player.isBigBlind && <span className="ml-1 text-orange-400">BB</span>}
        </div>
        <div className="text-yellow-300 text-xs font-mono">${player.chips}</div>
        {player.lastAction && (
          <div className="text-[10px] text-gray-400">{player.lastAction}</div>
        )}
        {(isFolded || isAllIn || player.status === 'disconnected') && (
          <div className={`text-[10px] font-bold ${isAllIn ? 'text-red-400' : 'text-gray-500'}`}>
            {STATUS_LABELS[player.status]}
          </div>
        )}
        {/* Countdown Timer */}
        {isCurrentTurn && countdown !== null && countdown >= 0 && (
          <div className={`text-[10px] font-bold font-mono mt-0.5 ${
            countdown <= 5 ? 'text-red-400 animate-pulse' : countdown <= 10 ? 'text-yellow-400' : 'text-gray-400'
          }`}>
            ⏱ {countdown}s
          </div>
        )}
      </div>

      {/* Current Bet */}
      {player.currentBet > 0 && (
        <div className="bg-gray-900/80 text-yellow-400 text-[10px] px-2 py-0.5 rounded-full font-mono">
          ${player.currentBet}
        </div>
      )}
    </div>
  );
}
