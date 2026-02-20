import { GameConfig, RoomInfo, DEFAULT_GAME_CONFIG } from '@poker/shared';
import { GameController } from './game-controller';

const ROOM_ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class RoomManager {
  private rooms = new Map<string, GameController>();

  createRoom(config: Partial<GameConfig>): string {
    const id = this.generateRoomId();
    const fullConfig = { ...DEFAULT_GAME_CONFIG, ...config };
    const controller = new GameController(id, fullConfig);
    this.rooms.set(id, controller);
    return id;
  }

  getRoom(id: string): GameController | undefined {
    return this.rooms.get(id.toUpperCase());
  }

  removeRoom(id: string): void {
    const room = this.rooms.get(id);
    if (room) {
      room.dispose();
      this.rooms.delete(id);
    }
  }

  getRoomList(): RoomInfo[] {
    const list: RoomInfo[] = [];
    for (const [id, controller] of this.rooms) {
      list.push(controller.getRoomInfo());
    }
    return list;
  }

  /** Remove empty rooms */
  cleanup(): void {
    for (const [id, controller] of this.rooms) {
      if (controller.getPlayerCount() === 0) {
        controller.dispose();
        this.rooms.delete(id);
      }
    }
  }

  private generateRoomId(): string {
    let id: string;
    do {
      id = '';
      for (let i = 0; i < 6; i++) {
        id += ROOM_ID_CHARS[Math.floor(Math.random() * ROOM_ID_CHARS.length)];
      }
    } while (this.rooms.has(id));
    return id;
  }
}
