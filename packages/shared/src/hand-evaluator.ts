import { Card, HandRank, HandEvaluation, Rank } from './types';
import { HAND_RANK_NAMES } from './constants';

/**
 * Evaluates the best 5-card poker hand from up to 7 cards.
 */
export function evaluateHand(cards: Card[]): HandEvaluation {
  if (cards.length < 5) {
    throw new Error('Need at least 5 cards to evaluate');
  }

  const combos = getCombinations(cards, 5);
  let best: HandEvaluation | null = null;

  for (const combo of combos) {
    const evaluation = evaluate5Cards(combo);
    if (!best || compareHands(evaluation, best) > 0) {
      best = evaluation;
    }
  }

  return best!;
}

/** Compare two hand evaluations. Returns >0 if a wins, <0 if b wins, 0 if tie. */
export function compareHands(a: HandEvaluation, b: HandEvaluation): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  return a.value - b.value;
}

function evaluate5Cards(cards: Card[]): HandEvaluation {
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const isFlush = checkFlush(sorted);
  const straightHighCard = checkStraight(sorted);
  const groups = getGroups(sorted);

  // Royal Flush
  if (isFlush && straightHighCard === Rank.Ace && sorted[4].rank === Rank.Ten) {
    return { rank: HandRank.RoyalFlush, value: computeValue(HandRank.RoyalFlush, [14]), cards: sorted, name: HAND_RANK_NAMES[HandRank.RoyalFlush] };
  }

  // Straight Flush
  if (isFlush && straightHighCard > 0) {
    return { rank: HandRank.StraightFlush, value: computeValue(HandRank.StraightFlush, [straightHighCard]), cards: sorted, name: HAND_RANK_NAMES[HandRank.StraightFlush] };
  }

  // Four of a Kind
  if (groups[0].count === 4) {
    const kicker = groups[1].rank;
    return { rank: HandRank.FourOfAKind, value: computeValue(HandRank.FourOfAKind, [groups[0].rank, kicker]), cards: sorted, name: HAND_RANK_NAMES[HandRank.FourOfAKind] };
  }

  // Full House
  if (groups[0].count === 3 && groups[1].count === 2) {
    return { rank: HandRank.FullHouse, value: computeValue(HandRank.FullHouse, [groups[0].rank, groups[1].rank]), cards: sorted, name: HAND_RANK_NAMES[HandRank.FullHouse] };
  }

  // Flush
  if (isFlush) {
    const ranks = sorted.map(c => c.rank);
    return { rank: HandRank.Flush, value: computeValue(HandRank.Flush, ranks), cards: sorted, name: HAND_RANK_NAMES[HandRank.Flush] };
  }

  // Straight
  if (straightHighCard > 0) {
    return { rank: HandRank.Straight, value: computeValue(HandRank.Straight, [straightHighCard]), cards: sorted, name: HAND_RANK_NAMES[HandRank.Straight] };
  }

  // Three of a Kind
  if (groups[0].count === 3) {
    const kickers = groups.slice(1).map(g => g.rank);
    return { rank: HandRank.ThreeOfAKind, value: computeValue(HandRank.ThreeOfAKind, [groups[0].rank, ...kickers]), cards: sorted, name: HAND_RANK_NAMES[HandRank.ThreeOfAKind] };
  }

  // Two Pair
  if (groups[0].count === 2 && groups[1].count === 2) {
    const highPair = Math.max(groups[0].rank, groups[1].rank);
    const lowPair = Math.min(groups[0].rank, groups[1].rank);
    const kicker = groups[2].rank;
    return { rank: HandRank.TwoPair, value: computeValue(HandRank.TwoPair, [highPair, lowPair, kicker]), cards: sorted, name: HAND_RANK_NAMES[HandRank.TwoPair] };
  }

  // One Pair
  if (groups[0].count === 2) {
    const kickers = groups.slice(1).map(g => g.rank);
    return { rank: HandRank.OnePair, value: computeValue(HandRank.OnePair, [groups[0].rank, ...kickers]), cards: sorted, name: HAND_RANK_NAMES[HandRank.OnePair] };
  }

  // High Card
  const ranks = sorted.map(c => c.rank);
  return { rank: HandRank.HighCard, value: computeValue(HandRank.HighCard, ranks), cards: sorted, name: HAND_RANK_NAMES[HandRank.HighCard] };
}

function checkFlush(cards: Card[]): boolean {
  return cards.every(c => c.suit === cards[0].suit);
}

/** Returns the high card of the straight, or 0 if not a straight. */
function checkStraight(sorted: Card[]): number {
  const ranks = sorted.map(c => c.rank);

  // Normal straight
  let isStraight = true;
  for (let i = 0; i < ranks.length - 1; i++) {
    if (ranks[i] - ranks[i + 1] !== 1) {
      isStraight = false;
      break;
    }
  }
  if (isStraight) return ranks[0];

  // Wheel (A-2-3-4-5)
  if (ranks[0] === 14 && ranks[1] === 5 && ranks[2] === 4 && ranks[3] === 3 && ranks[4] === 2) {
    return 5; // 5-high straight
  }

  return 0;
}

interface RankGroup {
  rank: number;
  count: number;
}

function getGroups(sorted: Card[]): RankGroup[] {
  const map = new Map<number, number>();
  for (const card of sorted) {
    map.set(card.rank, (map.get(card.rank) || 0) + 1);
  }
  const groups: RankGroup[] = [];
  for (const [rank, count] of map) {
    groups.push({ rank, count });
  }
  // Sort by count desc, then rank desc
  groups.sort((a, b) => b.count - a.count || b.rank - a.rank);
  return groups;
}

/** Compute a single numeric value for hand comparison. Uses base-15 encoding. */
function computeValue(handRank: HandRank, kickers: number[]): number {
  let value = handRank * Math.pow(15, 6);
  for (let i = 0; i < kickers.length && i < 5; i++) {
    value += kickers[i] * Math.pow(15, 5 - i);
  }
  return value;
}

/** Get all C(n,k) combinations */
function getCombinations<T>(arr: T[], k: number): T[][] {
  const result: T[][] = [];
  const combo: T[] = [];

  function backtrack(start: number) {
    if (combo.length === k) {
      result.push([...combo]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      combo.push(arr[i]);
      backtrack(i + 1);
      combo.pop();
    }
  }

  backtrack(0);
  return result;
}
