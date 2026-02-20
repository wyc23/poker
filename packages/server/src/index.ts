import express from 'express';
import { createServer } from 'node:http';
import { Server as SocketServer } from 'socket.io';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVER_PORT } from '@poker/shared';
import { RoomManager } from './room-manager';
import { setupSocketHandlers } from './socket-handler';
import { LanDiscovery } from './lan-discovery';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(cors());
app.use(express.json());

// Serve frontend in production
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.join(__dirname, '../../client/dist');
  app.use(express.static(clientDist));
  app.get('*', (_req, res, next) => {
    if (_req.path.startsWith('/api') || _req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const httpServer = createServer(app);

const io = new SocketServer(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager();

// REST endpoints
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', rooms: roomManager.getRoomList().length });
});

app.get('/api/rooms', (_req, res) => {
  res.json(roomManager.getRoomList());
});

// Socket.IO
setupSocketHandlers(io, roomManager);

// LAN Discovery
const lanDiscovery = new LanDiscovery(SERVER_PORT, () => roomManager.getRoomList());
lanDiscovery.startBroadcasting();

// Start server
const port = process.env.PORT ? parseInt(process.env.PORT) : SERVER_PORT;
httpServer.listen(port, '0.0.0.0', () => {
  console.log(`🃏 Poker server running on 0.0.0.0:${port}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  lanDiscovery.stop();
  httpServer.close();
  process.exit(0);
});
