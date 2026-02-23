// ============ Card Types ============

export enum Suit {
  Spades = 's',
  Hearts = 'h',
  Diamonds = 'd',
  Clubs = 'c',
}

export enum Rank {
  Two = 2,
  Three = 3,
  Four = 4,
  Five = 5,
  Six = 6,
  Seven = 7,
  Eight = 8,
  Nine = 9,
  Ten = 10,
  Jack = 11,
  Queen = 12,
  King = 13,
  Ace = 14,
}

export interface Card {
  suit: Suit;
  rank: Rank;
}

// ============ Hand Evaluation ============

export enum HandRank {
  HighCard = 0,
  OnePair = 1,
  TwoPair = 2,
  ThreeOfAKind = 3,
  Straight = 4,
  Flush = 5,
  FullHouse = 6,
  FourOfAKind = 7,
  StraightFlush = 8,
  RoyalFlush = 9,
}

export interface HandEvaluation {
  rank: HandRank;
  /** Higher value = stronger hand within the same rank */
  value: number;
  cards: Card[];
  name: string;
}

// ============ Game Types ============

export type GameMode = 'no-limit' | 'fixed-limit';

export type BettingRound = 'preflop' | 'flop' | 'turn' | 'river';

export type PlayerAction = 'fold' | 'check' | 'call' | 'raise' | 'all-in';

export interface GameAction {
  type: PlayerAction;
  amount?: number;
  playerId: string;
}

export interface GameConfig {
  mode: GameMode;
  smallBlind: number;
  bigBlind: number;
  initialChips: number;
  maxPlayers: number;
  turnTimeout: number; // seconds
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  mode: 'no-limit',
  smallBlind: 10,
  bigBlind: 20,
  initialChips: 1000,
  maxPlayers: 10,
  turnTimeout: 30,
};

// ============ Player Types ============

export type PlayerStatus = 'waiting' | 'active' | 'folded' | 'all-in' | 'disconnected';

export interface Player {
  id: string;
  nickname: string;
  chips: number;
  seatIndex: number;
  status: PlayerStatus;
  holeCards: Card[];
  currentBet: number;
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
  lastAction?: PlayerAction;
}

export interface PublicPlayer {
  id: string;
  nickname: string;
  chips: number;
  seatIndex: number;
  status: PlayerStatus;
  hasCards: boolean;
  currentBet: number;
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
  lastAction?: PlayerAction;
}

// ============ Pot Types ============

export interface SidePot {
  amount: number;
  eligiblePlayerIds: string[];
}

// ============ Game State ============

export type GamePhase = 'waiting' | 'dealing' | 'betting' | 'showdown' | 'finished';

export interface GameState {
  phase: GamePhase;
  bettingRound: BettingRound;
  players: Player[];
  communityCards: Card[];
  pots: SidePot[];
  currentPlayerIndex: number;
  dealerIndex: number;
  minRaise: number;
  currentBet: number;
  config: GameConfig;
  roundHistory: GameAction[];
}

/** Client-visible game state (hides other players' cards) */
export interface ClientGameState {
  phase: GamePhase;
  bettingRound: BettingRound;
  players: PublicPlayer[];
  myCards: Card[];
  myPlayerId: string;
  communityCards: Card[];
  pots: SidePot[];
  currentPlayerIndex: number;
  dealerIndex: number;
  minRaise: number;
  currentBet: number;
  config: GameConfig;
  availableActions: PlayerAction[];
  roundHistory: GameAction[];
  /** Unix timestamp (ms) when the current player's turn expires */
  turnDeadline: number | null;
}

// ============ Room Types ============

export type RoomStatus = 'waiting' | 'playing';

export interface RoomInfo {
  id: string;
  name: string;
  hostNickname: string;
  playerCount: number;
  maxPlayers: number;
  status: RoomStatus;
  config: GameConfig;
}

// ============ Socket Events ============

export interface ServerToClientEvents {
  'room:state': (room: RoomInfo) => void;
  'room:playerJoined': (player: PublicPlayer) => void;
  'room:playerLeft': (playerId: string) => void;
  'game:state': (state: ClientGameState) => void;
  'game:started': () => void;
  'game:ended': (winners: { playerId: string; amount: number; hand?: HandEvaluation }[]) => void;
  'game:turnTimeout': (playerId: string) => void;
  'chat:message': (msg: ChatMessage) => void;
  'error': (message: string) => void;
  'lan:rooms': (rooms: RoomInfo[]) => void;
}

export interface ClientToServerEvents {
  'room:create': (config: Partial<GameConfig> & { nickname: string }, callback: (roomId: string) => void) => void;
  'room:join': (data: { roomId: string; nickname: string }, callback: (success: boolean, error?: string) => void) => void;
  'room:leave': () => void;
  'game:start': () => void;
  'game:action': (action: Omit<GameAction, 'playerId'>) => void;
  'game:rebuy': (amount: number) => void;
  'chat:send': (content: string) => void;
  'lan:discover': () => void;
}

export interface ChatMessage {
  senderId: string;
  senderNickname: string;
  content: string;
  timestamp: number;
}

// ============ LAN Discovery ============

export interface LanBroadcast {
  type: 'poker-room';
  serverPort: number;
  room: RoomInfo;
}
