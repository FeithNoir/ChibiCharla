import http from 'http';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  type PlayerSnapshot,
  type ServerMessage,
  ClientMessageSchema,
  MAX_ROOM_PLAYERS,
  REALTIME_PROTOCOL_VERSION,
} from './src/realtime/protocol';
import { CHIBI_CHARLA_MANIFEST } from './src/character-core/manifest/manifest';
import { normalizeAppearance } from './src/character-core/rules/wardrobe-rules';

interface ClientRecord {
  id: string;
  ws: WebSocket;
  room: string | null;
  player: PlayerSnapshot | null;
  lastChatAt: number;
  chatWindowTimestamps: number[];
  lastMoveAt: number;
  moveWindowTimestamps: number[];
  lastLookAt: number;
  lastEmoteAt: number;
}

/**
 * STRICT ZERO-PERSISTENCE IN-MEMORY ROOM STATE.
 * No database, no files, no cookies, no persistent chat logs.
 * When a room empties, it is immediately deleted from memory.
 */
const rooms = new Map<string, Map<string, ClientRecord>>();

function getOrCreateRoom(code: string): Map<string, ClientRecord> {
  let room = rooms.get(code);
  if (!room) {
    room = new Map();
    rooms.set(code, room);
  }
  return room;
}

function sendJson(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastToRoom(
  roomCode: string,
  msg: ServerMessage,
  excludeId?: string
): void {
  const room = rooms.get(roomCode);
  if (!room) return;
  const serialized = JSON.stringify(msg);
  for (const client of room.values()) {
    if (excludeId && client.id === excludeId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(serialized);
    }
  }
}

function allocateUniqueNick(room: Map<string, ClientRecord>, desiredNick: string): string {
  const existing = new Set<string>();
  for (const c of room.values()) {
    if (c.player) existing.add(c.player.nick.toLowerCase());
  }
  if (!existing.has(desiredNick.toLowerCase())) return desiredNick;
  let suffix = 2;
  while (suffix < 200) {
    const candidate = `${desiredNick} (${suffix})`;
    if (!existing.has(candidate.toLowerCase())) return candidate;
    suffix++;
  }
  return `${desiredNick} (${Math.floor(Math.random() * 900 + 100)})`;
}

function findAvailableSiblingRoom(baseRoom: string): string {
  const stripped = baseRoom.replace(/-\d+$/, '');
  for (let i = 2; i <= 50; i++) {
    const candidate = `${stripped}-${i}`;
    const r = rooms.get(candidate);
    if (!r || r.size < MAX_ROOM_PLAYERS) return candidate;
  }
  return `${stripped}-${Math.floor(Math.random() * 90 + 10)}`;
}

function removeClientFromRoom(record: ClientRecord): void {
  const roomCode = record.room;
  if (!roomCode) return;
  const room = rooms.get(roomCode);
  record.room = null;
  record.player = null;
  if (!room) return;

  room.delete(record.id);
  broadcastToRoom(roomCode, {
    v: REALTIME_PROTOCOL_VERSION,
    type: 'presence_leave',
    id: record.id,
  });

  if (room.size === 0) {
    rooms.delete(roomCode);
  }
}

export interface ChibiCharlaRuntimeOptions {
  serveStatic?: boolean;
  attachVite?: boolean;
}

export async function createChibiCharlaRuntime(
  options: ChibiCharlaRuntimeOptions = {}
): Promise<{ app: express.Express; server: http.Server; wss: WebSocketServer }> {
  const serveStatic = options.serveStatic ?? true;
  const attachVite = options.attachVite ?? true;
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 16 * 1024, // 16 KB strict payload ceiling
  });

  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url ?? '').split('?')[0];
    const allowed =
      pathname === '/ws' ||
      pathname === '/api/realtime' ||
      pathname === '/api/realtime/' ||
      pathname === '/api' ||
      pathname === '/api/';
    if (!allowed) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  const sendHealth = (_req: express.Request, res: express.Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.json({ ok: true, mode: 'ephemeral' });
  };

  // Minimal ephemeral health endpoint (no chat/user data ever exposed)
  app.get('/api/health', sendHealth);
  app.get('/health', sendHealth);
  app.get('/api/realtime', sendHealth);

  wss.on('connection', (ws) => {
    const record: ClientRecord = {
      id: randomUUID(),
      ws,
      room: null,
      player: null,
      lastChatAt: 0,
      chatWindowTimestamps: [],
      lastMoveAt: 0,
      moveWindowTimestamps: [],
      lastLookAt: 0,
      lastEmoteAt: 0,
    };

    ws.on('message', (rawData) => {
      if (typeof rawData !== 'string' && !Buffer.isBuffer(rawData)) return;
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawData.toString('utf8'));
      } catch {
        return;
      }

      const validated = ClientMessageSchema.safeParse(parsedJson);
      if (!validated.success) return;

      const msg = validated.data;
      const now = Date.now();

      if (msg.type === 'ping') {
        sendJson(ws, {
          v: REALTIME_PROTOCOL_VERSION,
          type: 'pong',
          t: msg.t,
          serverTime: now,
        });
        return;
      }

      if (msg.type === 'join') {
        if (record.room) removeClientFromRoom(record);
        const room = getOrCreateRoom(msg.room);

        if (room.size >= MAX_ROOM_PLAYERS) {
          sendJson(ws, {
            v: REALTIME_PROTOCOL_VERSION,
            type: 'room_full',
            room: msg.room,
            suggestedRoom: findAvailableSiblingRoom(msg.room),
            capacity: MAX_ROOM_PLAYERS,
          });
          return;
        }

        // Normalize appearance via shared R10 wardrobe rules
        const normalizedLook = normalizeAppearance(msg.look, CHIBI_CHARLA_MANIFEST);
        const uniqueNick = allocateUniqueNick(room, msg.nick);

        // Spread players apart gently if another player already occupies this spot
        let spawnX = msg.x;
        let spawnY = msg.y;
        const isCrowded = (cx: number, cy: number) => {
          for (const existing of room.values()) {
            if (!existing.player) continue;
            if (Math.hypot(existing.player.x - cx, existing.player.y - cy) < 0.1) {
              return true;
            }
          }
          return false;
        };
        if (isCrowded(spawnX, spawnY)) {
          for (let attempt = 0; attempt < 16; attempt++) {
            const angle = (attempt * 1.15) + room.size * 0.7;
            const radius = 0.12 + Math.floor(attempt / 5) * 0.08;
            const candidateX = Math.max(0.14, Math.min(0.86, Math.round((0.5 + Math.cos(angle) * radius) * 1000) / 1000));
            const candidateY = Math.max(0.72, Math.min(0.92, Math.round((0.82 + Math.sin(angle) * radius * 0.45) * 1000) / 1000));
            if (!isCrowded(candidateX, candidateY)) {
              spawnX = candidateX;
              spawnY = candidateY;
              break;
            }
          }
        }

        const player: PlayerSnapshot = {
          id: record.id,
          nick: uniqueNick,
          look: normalizedLook,
          x: spawnX,
          y: spawnY,
          tx: spawnX,
          ty: spawnY,
          facing: spawnX > 0.5 ? 'left' : (msg.facing ?? 'right'),
          emote: null,
          joinedAt: now,
        };

        record.room = msg.room;
        record.player = player;
        room.set(record.id, record);

        const players: PlayerSnapshot[] = [];
        for (const c of room.values()) {
          if (c.player) players.push(c.player);
        }

        sendJson(ws, {
          v: REALTIME_PROTOCOL_VERSION,
          type: 'welcome',
          selfId: record.id,
          selfNick: uniqueNick,
          room: msg.room,
          players,
          serverTime: now,
          capacity: MAX_ROOM_PLAYERS,
        });

        broadcastToRoom(
          msg.room,
          {
            v: REALTIME_PROTOCOL_VERSION,
            type: 'presence_join',
            player,
          },
          record.id
        );
        return;
      }

      // Drop all gameplay/chat events from sockets absent from room Presence
      if (!record.room || !record.player) return;

      if (msg.type === 'move') {
        // Anti-spam: max 10 moves/sec
        record.moveWindowTimestamps = record.moveWindowTimestamps.filter((t) => now - t < 1000);
        if (record.moveWindowTimestamps.length >= 12) {
          return;
        }
        record.moveWindowTimestamps.push(now);
        record.lastMoveAt = now;

        record.player.x = msg.x;
        record.player.y = msg.y;
        record.player.tx = msg.tx;
        record.player.ty = msg.ty;
        record.player.facing = msg.facing;
        if (record.player.emote === 'sit') {
          record.player.emote = null;
        }

        broadcastToRoom(
          record.room,
          {
            v: REALTIME_PROTOCOL_VERSION,
            type: 'move',
            from: record.id,
            x: msg.x,
            y: msg.y,
            tx: msg.tx,
            ty: msg.ty,
            facing: msg.facing,
            sentAt: msg.sentAt,
          },
          record.id
        );
        return;
      }

      if (msg.type === 'chat') {
        // Anti-spam: max 1 chat / 800ms, max 6 / 10s
        if (now - record.lastChatAt < 800) {
          sendJson(ws, {
            v: REALTIME_PROTOCOL_VERSION,
            type: 'rate_limited',
            action: 'chat',
            retryAfterMs: 800 - (now - record.lastChatAt),
          });
          return;
        }
        record.chatWindowTimestamps = record.chatWindowTimestamps.filter((t) => now - t < 10000);
        if (record.chatWindowTimestamps.length >= 6) {
          const oldest = record.chatWindowTimestamps[0];
          sendJson(ws, {
            v: REALTIME_PROTOCOL_VERSION,
            type: 'rate_limited',
            action: 'chat',
            retryAfterMs: Math.max(500, 10000 - (now - oldest)),
          });
          return;
        }
        record.lastChatAt = now;
        record.chatWindowTimestamps.push(now);

        broadcastToRoom(record.room, {
          v: REALTIME_PROTOCOL_VERSION,
          type: 'chat',
          from: record.id,
          nick: record.player.nick,
          text: msg.text,
          at: now,
        });
        return;
      }

      if (msg.type === 'emote') {
        if (now - record.lastEmoteAt < 450) {
          sendJson(ws, {
            v: REALTIME_PROTOCOL_VERSION,
            type: 'rate_limited',
            action: 'emote',
            retryAfterMs: 450 - (now - record.lastEmoteAt),
          });
          return;
        }
        record.lastEmoteAt = now;
        record.player.emote = msg.emote === 'stand' ? null : msg.emote;

        broadcastToRoom(record.room, {
          v: REALTIME_PROTOCOL_VERSION,
          type: 'emote',
          from: record.id,
          emote: msg.emote,
          at: now,
        });
        return;
      }

      if (msg.type === 'look') {
        // Anti-spam: max 1 look swap / 2s
        if (now - record.lastLookAt < 2000) {
          sendJson(ws, {
            v: REALTIME_PROTOCOL_VERSION,
            type: 'rate_limited',
            action: 'look',
            retryAfterMs: 2000 - (now - record.lastLookAt),
          });
          return;
        }
        record.lastLookAt = now;
        const normalizedLook = normalizeAppearance(msg.look, CHIBI_CHARLA_MANIFEST);
        record.player.look = normalizedLook;

        broadcastToRoom(record.room, {
          v: REALTIME_PROTOCOL_VERSION,
          type: 'look',
          from: record.id,
          look: normalizedLook,
        });
        return;
      }

      if (msg.type === 'drink') {
        record.player.drink = msg.drink;
        broadcastToRoom(record.room, {
          v: REALTIME_PROTOCOL_VERSION,
          type: 'drink',
          from: record.id,
          drink: msg.drink,
        });
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(record);
    });

    ws.on('error', () => {
      removeClientFromRoom(record);
    });
  });

  // Periodic WebSocket keepalive heartbeat so idle tabs stay clean
  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.ping();
      }
    }
  }, 25000);
  wss.on('close', () => clearInterval(heartbeat));

  const entry = (process.argv[1] ?? '').replace(/\\/g, '/');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    entry.endsWith('/dist/server.js');
  const distDir = path.resolve(process.cwd(), 'dist');
  const publicDir = path.resolve(process.cwd(), 'public');

  if (serveStatic && fs.existsSync(publicDir)) {
    app.use(
      express.static(publicDir, {
        maxAge: '1h',
        setHeaders(res, filePath) {
          if (filePath.endsWith('.webp') || filePath.endsWith('.png') || filePath.endsWith('.jpg')) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );
  }

  if (attachVite && !isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });

    // Vite 8 still emits transport.connect() inside /@vite/client even with ws:false & hmr:false.
    // Strip only that dead HMR socket handshake so browser consoles stay clean while /ws multiplayer runs normally.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled in Express middlewareMode */'
        );
        res.status(200).type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else if (serveStatic && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, server, wss };
}

function isDirectRun(): boolean {
  const entry = (process.argv[1] ?? '').replace(/\\/g, '/');
  if (!entry) return false;
  try {
    const selfPath = fileURLToPath(import.meta.url).replace(/\\/g, '/');
    if (path.resolve(entry) === path.resolve(selfPath)) return true;
  } catch {
    // Bundled or hosted environments may not expose a matching module path.
  }
  return (
    entry.endsWith('/server.ts') ||
    entry.endsWith('/server.js') ||
    entry.endsWith('/dist/server.js')
  );
}

async function startServer() {
  const { server } = await createChibiCharlaRuntime();
  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`ChibiCharla ephemeral server listening on http://0.0.0.0:${port}`);
  });
}

if (isDirectRun()) {
  startServer().catch((err) => {
    console.error('Failed to start ChibiCharla server:', err);
    process.exit(1);
  });
}
