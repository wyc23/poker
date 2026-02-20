import { GameConfig, GameMode } from './types';

export const SUITS = ['s', 'h', 'd', 'c'] as const;
export const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;

export const RANK_NAMES: Record<number, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

export const SUIT_NAMES: Record<string, string> = {
  s: '♠', h: '♥', d: '♦', c: '♣',
};

export const SUIT_COLORS: Record<string, string> = {
  s: 'black', h: 'red', d: 'red', c: 'black',
};

export const HAND_RANK_NAMES = [
  '高牌', '一对', '两对', '三条', '顺子',
  '同花', '葫芦', '四条', '同花顺', '皇家同花顺',
];

export const SERVER_PORT = 3001;
export const LAN_BROADCAST_PORT = 41234;
export const LAN_BROADCAST_INTERVAL = 3000;
export const RECONNECT_TIMEOUT = 60000;
export const ROOM_ID_LENGTH = 6;
