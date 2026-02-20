import { PlayerAction } from '@poker/shared';
import { useState } from 'react';

interface ActionPanelProps {
  availableActions: PlayerAction[];
  currentBet: number;
  myBet: number;
  myChips: number;
  minRaise: number;
  onAction: (action: { type: PlayerAction; amount?: number }) => void;
}

const ACTION_LABELS: Record<PlayerAction, string> = {
  fold: '弃牌',
  check: '过牌',
  call: '跟注',
  raise: '加注',
  'all-in': '全押',
};

const ACTION_COLORS: Record<PlayerAction, string> = {
  fold: 'bg-red-600 hover:bg-red-700',
  check: 'bg-blue-600 hover:bg-blue-700',
  call: 'bg-green-600 hover:bg-green-700',
  raise: 'bg-yellow-600 hover:bg-yellow-700',
  'all-in': 'bg-purple-600 hover:bg-purple-700',
};

export function ActionPanel({ availableActions, currentBet, myBet, myChips, minRaise, onAction }: ActionPanelProps) {
  const callAmount = currentBet - myBet;
  const minRaiseTotal = currentBet + minRaise;
  const [raiseAmount, setRaiseAmount] = useState(minRaiseTotal);

  if (availableActions.length === 0) {
    return (
      <div className="text-center text-gray-500 py-4">
        等待其他玩家操作...
      </div>
    );
  }

  const handleRaise = () => {
    onAction({ type: 'raise', amount: raiseAmount });
  };

  return (
    <div className="bg-gray-800/90 backdrop-blur rounded-xl p-4 space-y-3">
      {/* Quick Actions */}
      <div className="flex gap-2 flex-wrap justify-center">
        {availableActions.filter(a => a !== 'raise').map(action => (
          <button
            key={action}
            onClick={() => onAction({ type: action })}
            className={`${ACTION_COLORS[action]} text-white px-4 py-2 rounded-lg font-medium text-sm transition min-w-[70px]`}
          >
            {ACTION_LABELS[action]}
            {action === 'call' && callAmount > 0 && ` $${callAmount}`}
            {action === 'all-in' && ` $${myChips}`}
          </button>
        ))}
      </div>

      {/* Raise Controls */}
      {availableActions.includes('raise') && (
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={minRaiseTotal}
            max={myChips + myBet}
            value={raiseAmount}
            onChange={e => setRaiseAmount(Number(e.target.value))}
            className="flex-1 accent-yellow-500"
          />
          <input
            type="number"
            min={minRaiseTotal}
            max={myChips + myBet}
            value={raiseAmount}
            onChange={e => setRaiseAmount(Number(e.target.value))}
            className="w-20 bg-gray-700 text-white text-center py-1 rounded text-sm"
          />
          <button
            onClick={handleRaise}
            className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg font-medium text-sm transition"
          >
            加注 ${raiseAmount}
          </button>
        </div>
      )}
    </div>
  );
}
