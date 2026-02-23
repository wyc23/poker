import { Server as SocketServer, Socket } from 'socket.io';
import { RoomManager } from './room-manager';
import { DEFAULT_GAME_CONFIG } from '@poker/shared';

export function setupSocketHandlers(io: SocketServer, roomManager: RoomManager): void {
  io.on('connection', (socket: Socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);
    let currentRoomId: string | null = null;

    // Create Room
    socket.on('room:create', (data, callback) => {
      const { nickname, ...configOverrides } = data;
      const roomId = roomManager.createRoom(configOverrides);
      const room = roomManager.getRoom(roomId)!;
      room.setIO(io);

      const result = room.addPlayer(socket, nickname);
      if (result.success) {
        currentRoomId = roomId;
        callback(roomId);
      } else {
        callback('');
      }
    });

    // Join Room
    socket.on('room:join', (data, callback) => {
      const { roomId, nickname } = data;
      const room = roomManager.getRoom(roomId);
      if (!room) {
        callback(false, '房间不存在');
        return;
      }
      room.setIO(io);

      const result = room.addPlayer(socket, nickname);
      if (result.success) {
        currentRoomId = roomId;
        callback(true);
      } else {
        callback(false, result.error);
      }
    });

    // Leave Room
    socket.on('room:leave', () => {
      if (currentRoomId) {
        const room = roomManager.getRoom(currentRoomId);
        room?.removePlayer(socket.id);
        socket.leave(currentRoomId);
        currentRoomId = null;
        roomManager.cleanup();
      }
    });

    // Start Game
    socket.on('game:start', () => {
      if (!currentRoomId) return;
      const room = roomManager.getRoom(currentRoomId);
      if (!room) return;
      const result = room.startGame(socket.id);
      if (!result.success) {
        socket.emit('error', result.error ?? '无法开始游戏');
      }
    });

    // Game Action
    socket.on('game:action', (action) => {
      if (!currentRoomId) return;
      const room = roomManager.getRoom(currentRoomId);
      if (!room) return;
      const result = room.processAction(socket.id, action);
      if (!result.success) {
        socket.emit('error', result.error ?? '无效操作');
      }
    });

    // Chat
    socket.on('chat:send', (content: string) => {
      if (!currentRoomId) return;
      const room = roomManager.getRoom(currentRoomId);
      room?.sendChat(socket.id, content);
    });

    // Rebuy
    socket.on('game:rebuy', (amount: number) => {
      if (!currentRoomId) return;
      const room = roomManager.getRoom(currentRoomId);
      if (!room) return;
      const result = room.rebuy(socket.id, amount);
      if (!result.success) {
        socket.emit('error', result.error ?? '补充筹码失败');
      }
    });

    // LAN Discovery
    socket.on('lan:discover', () => {
      const rooms = roomManager.getRoomList();
      socket.emit('lan:rooms', rooms);
    });

    // Disconnect
    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${socket.id}`);
      if (currentRoomId) {
        const room = roomManager.getRoom(currentRoomId);
        room?.removePlayer(socket.id);
        roomManager.cleanup();
      }
    });
  });
}
