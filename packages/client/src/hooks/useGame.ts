import { useState, useCallback } from 'react';
import { ClientGameState, ChatMessage, RoomInfo, HandEvaluation } from '@poker/shared';

export interface GameStore {
  gameState: ClientGameState | null;
  roomInfo: RoomInfo | null;
  messages: ChatMessage[];
  winners: { playerId: string; amount: number; hand?: HandEvaluation }[] | null;
  error: string | null;
}

export function useGame() {
  const [store, setStore] = useState<GameStore>({
    gameState: null,
    roomInfo: null,
    messages: [],
    winners: null,
    error: null,
  });

  const onGameState = useCallback((state: ClientGameState) => {
    setStore(prev => ({ ...prev, gameState: state, winners: null }));
  }, []);

  const onRoomState = useCallback((room: RoomInfo) => {
    setStore(prev => ({ ...prev, roomInfo: room }));
  }, []);

  const onChatMessage = useCallback((msg: ChatMessage) => {
    setStore(prev => ({ ...prev, messages: [...prev.messages.slice(-100), msg] }));
  }, []);

  const onGameStarted = useCallback(() => {
    setStore(prev => ({ ...prev, winners: null }));
  }, []);

  const onGameEnded = useCallback((winners: { playerId: string; amount: number; hand?: HandEvaluation }[]) => {
    setStore(prev => ({ ...prev, winners }));
  }, []);

  const onError = useCallback((message: string) => {
    setStore(prev => ({ ...prev, error: message }));
    setTimeout(() => setStore(prev => ({ ...prev, error: null })), 3000);
  }, []);

  return {
    store,
    onGameState,
    onRoomState,
    onChatMessage,
    onGameStarted,
    onGameEnded,
    onError,
  };
}
