import { GameConfig, BettingRound, SidePot } from '@poker/shared';

interface GameInfoProps {
  roomId: string;
  bettingRound: BettingRound;
  pots: SidePot[];
  config: GameConfig;
  phase: string;
}

const ROUND_NAMES: Record<string, string> = {
  preflop: '翻前',
  flop: '翻牌',
  turn: '转牌',
  river: '河牌',
};

const PHASE_NAMES: Record<string, string> = {
  waiting: '等待开始',
  dealing: '发牌中',
  betting: '下注中',
  showdown: '摊牌',
  finished: '结束',
};

export function GameInfo({ roomId, bettingRound, pots, config, phase }: GameInfoProps) {
  const totalPot = pots.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="bg-gray-800/90 backdrop-blur rounded-xl p-3 text-sm space-y-1">
      <div className="flex justify-between text-gray-400">
        <span>房间号</span>
        <span className="text-white font-mono tracking-widest">{roomId}</span>
      </div>
      <div className="flex justify-between text-gray-400">
        <span>模式</span>
        <span className="text-white">{config.mode === 'no-limit' ? '无限注' : '有限注'}</span>
      </div>
      <div className="flex justify-between text-gray-400">
        <span>盲注</span>
        <span className="text-white">${config.smallBlind}/${config.bigBlind}</span>
      </div>
      <div className="flex justify-between text-gray-400">
        <span>阶段</span>
        <span className="text-white">{PHASE_NAMES[phase] ?? phase}</span>
      </div>
      {phase === 'betting' && (
        <div className="flex justify-between text-gray-400">
          <span>回合</span>
          <span className="text-yellow-400">{ROUND_NAMES[bettingRound] ?? bettingRound}</span>
        </div>
      )}
      <div className="flex justify-between text-gray-400">
        <span>底池</span>
        <span className="text-yellow-300 font-bold">${totalPot}</span>
      </div>
    </div>
  );
}
