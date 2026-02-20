import { Suit, Rank, Card } from '@poker/shared';

const RANK_DISPLAY: Record<number, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9',
  10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

const SUIT_DISPLAY: Record<string, { symbol: string; color: string }> = {
  [Suit.Spades]: { symbol: '♠', color: 'text-gray-900' },
  [Suit.Hearts]: { symbol: '♥', color: 'text-red-600' },
  [Suit.Diamonds]: { symbol: '♦', color: 'text-red-600' },
  [Suit.Clubs]: { symbol: '♣', color: 'text-gray-900' },
};

interface CardProps {
  card?: Card;
  faceDown?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function PokerCard({ card, faceDown = false, size = 'md' }: CardProps) {
  const sizeClasses = {
    sm: 'w-8 h-12 text-xs',
    md: 'w-12 h-[72px] text-sm',
    lg: 'w-16 h-24 text-base',
  };

  if (faceDown || !card) {
    return (
      <div className={`${sizeClasses[size]} rounded-lg bg-gradient-to-br from-blue-700 to-blue-900 border-2 border-blue-500 shadow-lg flex items-center justify-center`}>
        <span className="text-blue-300 text-lg">🂠</span>
      </div>
    );
  }

  const suit = SUIT_DISPLAY[card.suit];
  const rank = RANK_DISPLAY[card.rank];

  return (
    <div className={`${sizeClasses[size]} rounded-lg bg-white border border-gray-300 shadow-lg flex flex-col items-center justify-center ${suit.color} font-bold`}>
      <span>{rank}</span>
      <span className="text-lg leading-none">{suit.symbol}</span>
    </div>
  );
}

interface CardGroupProps {
  cards: Card[];
  faceDown?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function CardGroup({ cards, faceDown = false, size = 'md' }: CardGroupProps) {
  return (
    <div className="flex gap-1">
      {cards.map((card, i) => (
        <PokerCard key={i} card={card} faceDown={faceDown} size={size} />
      ))}
    </div>
  );
}
