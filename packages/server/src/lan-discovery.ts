import dgram from 'node:dgram';
import { LAN_BROADCAST_PORT, LAN_BROADCAST_INTERVAL, LanBroadcast, RoomInfo } from '@poker/shared';

export class LanDiscovery {
  private socket: dgram.Socket | null = null;
  private broadcastTimer: ReturnType<typeof setInterval> | null = null;
  private serverPort: number;
  private getRooms: () => RoomInfo[];

  constructor(serverPort: number, getRooms: () => RoomInfo[]) {
    this.serverPort = serverPort;
    this.getRooms = getRooms;
  }

  startBroadcasting(): void {
    try {
      this.socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      this.socket.bind(() => {
        this.socket?.setBroadcast(true);
        console.log(`[LAN] Broadcasting on port ${LAN_BROADCAST_PORT}`);
      });

      this.broadcastTimer = setInterval(() => {
        const rooms = this.getRooms();
        for (const room of rooms) {
          const broadcast: LanBroadcast = {
            type: 'poker-room',
            serverPort: this.serverPort,
            room,
          };
          const msg = Buffer.from(JSON.stringify(broadcast));
          this.socket?.send(msg, 0, msg.length, LAN_BROADCAST_PORT, '255.255.255.255');
        }
      }, LAN_BROADCAST_INTERVAL);
    } catch (err) {
      console.warn('[LAN] Failed to start broadcasting:', err);
    }
  }

  stop(): void {
    if (this.broadcastTimer) {
      clearInterval(this.broadcastTimer);
      this.broadcastTimer = null;
    }
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }
}
