import {
  GameConfig, GameEngine, GameResult, RoomInfo, RoomStatus,
  ChatMessage, ClientGameState,
} from '@poker/shared';
import { Server as SocketServer, Socket } from 'socket.io';

interface ConnectedPlayer {
  socketId: string;
  playerId: string;
  nickname: string;
  disconnectTimer?: ReturnType<typeof setTimeout>;
}

export class GameController {
  private engine: GameEngine;
  private players = new Map<string, ConnectedPlayer>(); // playerId -> ConnectedPlayer
  private socketToPlayer = new Map<string, string>(); // socketId -> playerId
  private io: SocketServer | null = null;
  private roomId: string;
  private hostId: string | null = null;
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  private config: GameConfig;

  constructor(roomId: string, config: GameConfig) {
    this.roomId = roomId;
    this.config = config;
    this.engine = new GameEngine(config);
  }

  setIO(io: SocketServer): void {
    this.io = io;
  }

  getRoomInfo(): RoomInfo {
    const state = this.engine.getState();
    return {
      id: this.roomId,
      name: `Room ${this.roomId}`,
      hostNickname: this.hostId ? (this.players.get(this.hostId)?.nickname ?? 'Unknown') : 'Unknown',
      playerCount: this.players.size,
      maxPlayers: this.config.maxPlayers,
      status: state.phase === 'waiting' || state.phase === 'finished' ? 'waiting' : 'playing',
      config: this.config,
    };
  }

  getPlayerCount(): number {
    return this.players.size;
  }

  // ============ Player Management ============

  addPlayer(socket: Socket, nickname: string): { success: boolean; error?: string } {
    if (this.players.size >= this.config.maxPlayers) {
      return { success: false, error: '房间已满' };
    }

    // Check if player is reconnecting
    for (const [pid, cp] of this.players) {
      if (cp.nickname === nickname && cp.socketId === '') {
        // Reconnection
        if (cp.disconnectTimer) clearTimeout(cp.disconnectTimer);
        cp.socketId = socket.id;
        cp.disconnectTimer = undefined;
        this.socketToPlayer.set(socket.id, pid);
        socket.join(this.roomId);
        this.broadcastState();
        return { success: true };
      }
    }

    const playerId = `player_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const seatIndex = this.engine.getNextAvailableSeat();
    if (seatIndex === -1) {
      return { success: false, error: '没有空位' };
    }

    this.engine.addPlayer(playerId, nickname, seatIndex);
    this.players.set(playerId, { socketId: socket.id, playerId, nickname });
    this.socketToPlayer.set(socket.id, playerId);

    if (!this.hostId) this.hostId = playerId;

    socket.join(this.roomId);
    this.broadcastRoomInfo();
    this.broadcastState();
    return { success: true };
  }

  removePlayer(socketId: string): void {
    const playerId = this.socketToPlayer.get(socketId);
    if (!playerId) return;

    const state = this.engine.getState();
    if (state.phase === 'betting' || state.phase === 'dealing') {
      // Game in progress - mark as disconnected, start timer
      const cp = this.players.get(playerId);
      if (cp) {
        cp.socketId = '';
        cp.disconnectTimer = setTimeout(() => {
          this.engine.autoFold(playerId);
          this.engine.removePlayer(playerId);
          this.players.delete(playerId);
          this.broadcastState();
          this.broadcastRoomInfo();
        }, 60000);
      }
    } else {
      // Not in game - remove immediately
      this.engine.removePlayer(playerId);
      this.players.delete(playerId);
    }

    this.socketToPlayer.delete(socketId);

    if (this.hostId === playerId && this.players.size > 0) {
      this.hostId = this.players.keys().next().value ?? null;
    }

    this.broadcastRoomInfo();
    this.broadcastState();
  }

  // ============ Game Actions ============

  startGame(socketId: string): { success: boolean; error?: string } {
    const playerId = this.socketToPlayer.get(socketId);
    if (playerId !== this.hostId) {
      return { success: false, error: '只有房主可以开始游戏' };
    }

    if (!this.engine.canStart()) {
      return { success: false, error: '至少需要2名玩家' };
    }

    this.engine.startNewHand();
    this.broadcastState();
    this.startTurnTimer();
    this.io?.to(this.roomId).emit('game:started');
    return { success: true };
  }

  processAction(socketId: string, action: { type: string; amount?: number }): { success: boolean; error?: string } {
    const playerId = this.socketToPlayer.get(socketId);
    if (!playerId) return { success: false, error: 'Player not found' };

    const result = this.engine.processAction({
      type: action.type as any,
      amount: action.amount,
      playerId,
    });

    if (!result.valid) {
      return { success: false, error: result.error };
    }

    this.broadcastState();

    if (result.result) {
      this.handleGameResult(result.result);
    } else {
      this.startTurnTimer();
    }

    return { success: true };
  }

  // ============ Chat ============

  sendChat(socketId: string, content: string): void {
    const playerId = this.socketToPlayer.get(socketId);
    if (!playerId) return;
    const cp = this.players.get(playerId);
    if (!cp) return;

    const msg: ChatMessage = {
      senderId: playerId,
      senderNickname: cp.nickname,
      content: content.slice(0, 200),
      timestamp: Date.now(),
    };
    this.io?.to(this.roomId).emit('chat:message', msg);
  }

  // ============ Rebuy ============

  rebuy(socketId: string, amount: number): { success: boolean; error?: string } {
    const playerId = this.socketToPlayer.get(socketId);
    if (!playerId) return { success: false, error: '玩家不存在' };

    const result = this.engine.rebuy(playerId, amount);
    if (result.success) {
      this.broadcastState();
      this.broadcastRoomInfo();
    }
    return result;
  }

  // ============ Internal ============

  private startTurnTimer(): void {
    this.clearTurnTimer();
    const state = this.engine.getState();
    if (state.phase !== 'betting') return;

    const currentPlayer = state.players[state.currentPlayerIndex];
    if (!currentPlayer) return;

    const deadline = Date.now() + this.config.turnTimeout * 1000;
    this.engine.setTurnDeadline(deadline);
    this.broadcastState();

    this.turnTimer = setTimeout(() => {
      this.engine.setTurnDeadline(null);
      const result = this.engine.autoFold(currentPlayer.id);
      this.io?.to(this.roomId).emit('game:turnTimeout', currentPlayer.id);
      this.broadcastState();
      if (result) {
        this.handleGameResult(result);
      } else {
        this.startTurnTimer();
      }
    }, this.config.turnTimeout * 1000);
  }

  private clearTurnTimer(): void {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
  }

  private handleGameResult(result: GameResult): void {
    this.clearTurnTimer();
    this.io?.to(this.roomId).emit('game:ended', result.winners.map(w => ({
      playerId: w.playerId,
      amount: w.amount,
      hand: w.hand,
    })));

    // Auto-start next hand after delay
    setTimeout(() => {
      if (this.players.size >= 2) {
        this.engine.startNewHand();
        this.broadcastState();
        this.startTurnTimer();
        this.io?.to(this.roomId).emit('game:started');
      }
    }, 5000);
  }

  private broadcastState(): void {
    if (!this.io) return;
    for (const [pid, cp] of this.players) {
      if (cp.socketId) {
        const state = this.engine.getClientState(pid);
        this.io.to(cp.socketId).emit('game:state', state);
      }
    }
  }

  private broadcastRoomInfo(): void {
    this.io?.to(this.roomId).emit('room:state', this.getRoomInfo());
  }

  dispose(): void {
    this.clearTurnTimer();
    for (const [, cp] of this.players) {
      if (cp.disconnectTimer) clearTimeout(cp.disconnectTimer);
    }
  }
}
