import { useEffect, useRef, useCallback, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { ClientGameState, ChatMessage, RoomInfo, HandEvaluation } from '@poker/shared';

interface UseSocketOptions {
  serverUrl: string;
  onGameState: (state: ClientGameState) => void;
  onRoomState: (room: RoomInfo) => void;
  onChatMessage: (msg: ChatMessage) => void;
  onGameStarted: () => void;
  onGameEnded: (winners: { playerId: string; amount: number; hand?: HandEvaluation }[]) => void;
  onError: (message: string) => void;
}

export function useSocket({ serverUrl, onGameState, onRoomState, onChatMessage, onGameStarted, onGameEnded, onError }: UseSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('game:state', onGameState);
    socket.on('room:state', onRoomState);
    socket.on('chat:message', onChatMessage);
    socket.on('game:started', onGameStarted);
    socket.on('game:ended', onGameEnded);
    socket.on('error', onError);

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [serverUrl]);

  const createRoom = useCallback((nickname: string, config: Record<string, unknown> = {}): Promise<string> => {
    return new Promise((resolve) => {
      socketRef.current?.emit('room:create', { nickname, ...config }, (roomId: string) => {
        resolve(roomId);
      });
    });
  }, []);

  const joinRoom = useCallback((roomId: string, nickname: string): Promise<{ success: boolean; error?: string }> => {
    return new Promise((resolve) => {
      socketRef.current?.emit('room:join', { roomId, nickname }, (success: boolean, error?: string) => {
        resolve({ success, error });
      });
    });
  }, []);

  const leaveRoom = useCallback(() => {
    socketRef.current?.emit('room:leave');
  }, []);

  const startGame = useCallback(() => {
    socketRef.current?.emit('game:start');
  }, []);

  const sendAction = useCallback((action: { type: string; amount?: number }) => {
    socketRef.current?.emit('game:action', action);
  }, []);

  const sendChat = useCallback((content: string) => {
    socketRef.current?.emit('chat:send', content);
  }, []);

  const sendRebuy = useCallback((amount: number) => {
    socketRef.current?.emit('game:rebuy', amount);
  }, []);

  return {
    connected,
    createRoom,
    joinRoom,
    leaveRoom,
    startGame,
    sendAction,
    sendChat,
    sendRebuy,
  };
}
