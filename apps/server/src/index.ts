import fs from 'node:fs';
import type { IncomingMessage } from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { Server } from 'socket.io';
import {
  DEFAULT_FREE_DAILY_FRIEND_MATCHES,
  GAME_CATALOG,
  type ClientToServerEvents,
  type GameType,
  type ServerToClientEvents,
} from '@partygame/shared';
import { AppDatabase } from './db/database.js';
import { createLimits, sweepLimits } from './lib/rateLimit.js';
import { type AuthedSocketData, RoomManager } from './rooms/roomManager.js';
import { registerApiRoutes } from './routes/api.js';

export interface CreateAppOptions {
  dbPath?: string;
  botDelayMs?: number;
  staticDir?: string;
  /** New guests and accounts need an invite code. */
  inviteRequired?: boolean;
  /** Number of reverse proxies in front (Caddy = 1). Needed for real client IPs; 0 when exposed directly. */
  trustProxy?: number;
  /** Extra origins allowed to call the API. Same-origin pages never need this. */
  allowedOrigins?: string[];
  /** Extra words not allowed in nicknames. */
  nicknameBlocklist?: string[];
  /** Multiplies every rate limit (tests). */
  limitScale?: number;
  /** A disconnected player's turn is played by a bot after this long. */
  awayMs?: number;
  /** A connected player who does nothing for this long gets one step played for them. 0 turns it off. */
  idleMs?: number;
  /** Game types temporarily disabled from lobby & room creation. */
  disabledGames?: ReadonlyArray<GameType>;
  /** Free daily multi-human matches per host (0 disables the quota). */
  freeDailyFriendMatches?: number;
  policy?: Partial<import('./db/partyStore.js').PartyPolicy>;
  /** Whether hard bots require a seated member. */
  hardBotMembersOnly?: boolean;
  log?: boolean;
}

const MAX_SOCKETS_PER_IP = 80;
const MAX_SOCKETS_PER_USER = 8;
const MAINTENANCE_MS = 5 * 60_000;

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), payment=(), microphone=(self)',
  'Content-Security-Policy': [
    "default-src 'self'",
    "img-src 'self' data: blob:",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "media-src 'self' data: blob:",
    "connect-src 'self' ws: wss:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
};

/** Vite puts a content hash in these names, so they can be cached forever. */
const HASHED_ASSET = /-[A-Za-z0-9_-]{8}\.(?:js|css)$/;

function cacheControlFor(file: string): string {
  if (HASHED_ASSET.test(file)) return 'public, max-age=31536000, immutable';
  if (file.endsWith('.html')) return 'no-cache';
  // Artwork keeps its name when redrawn: fresh for a week, then refreshed in the background.
  return 'public, max-age=604800, stale-while-revalidate=2592000';
}

export async function createApp(options: CreateAppOptions = {}) {
  const trustProxy = options.trustProxy ?? 0;
  const fastify = Fastify({
    // Only problems are logged: no request log, so no browsing records are kept.
    logger: options.log ? { level: 'warn' } : false,
    // Trust exactly this many hops; anything a client puts in X-Forwarded-For itself is ignored.
    trustProxy: trustProxy > 0 ? (_addr: string, hop: number) => hop < trustProxy : false,
    bodyLimit: 16 * 1024,
    forceCloseConnections: true,
  });
  if (options.allowedOrigins?.length) {
    await fastify.register(cors, { origin: options.allowedOrigins, methods: ['GET', 'POST', 'PATCH'] });
  }

  fastify.addHook('onSend', async (_req, reply) => {
    reply.headers(SECURITY_HEADERS);
  });
  fastify.setErrorHandler((err: Error & { statusCode?: number }, req, reply) => {
    const status = err.statusCode && err.statusCode >= 400 && err.statusCode < 500 ? err.statusCode : 500;
    if (status === 500) req.log.error(err);
    // Never echo internals back to the client.
    return reply.code(status).send({ error: status === 500 ? '服务器开小差了，请稍后再试' : '请求格式不对' });
  });

  const textRules = { blocked: (options.nicknameBlocklist ?? []).map((w) => w.trim().toLowerCase()).filter(Boolean) };
  const db = new AppDatabase(
    options.dbPath ?? process.env.DATABASE_PATH ?? path.resolve(process.cwd(), 'data/partygame.db'),
    textRules,
  );
  const limits = createLimits(options.limitScale ?? 1);

  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    Record<string, never>,
    AuthedSocketData
  >(fastify.server, {
    ...(options.allowedOrigins?.length && { cors: { origin: options.allowedOrigins } }),
    maxHttpBufferSize: 32 * 1024,
    serveClient: false,
  });

  /** Same rule as Fastify: the n-th address from the right of X-Forwarded-For. */
  const ipOf = (req: IncomingMessage): string => {
    const peer = req.socket.remoteAddress ?? 'unknown';
    if (trustProxy <= 0) return peer;
    const header = req.headers['x-forwarded-for'];
    const hops = (Array.isArray(header) ? header.join(',') : (header ?? '')).split(',').map((s) => s.trim()).filter(Boolean);
    return hops[hops.length - trustProxy] ?? hops[0] ?? peer;
  };

  const disabledGames = [...new Set(options.disabledGames ?? [])];
  const freeDailyFriendMatches = options.freeDailyFriendMatches ?? DEFAULT_FREE_DAILY_FRIEND_MATCHES;
  const hardBotMembersOnly = options.hardBotMembersOnly ?? true;

  const roomManager = new RoomManager(db, io, options.botDelayMs ?? 650, {
    limits,
    awayMs: options.awayMs,
    idleMs: options.idleMs,
    textRules,
    disabledGames: new Set(disabledGames),
    freeDailyFriendMatches,
    hardBotMembersOnly,
    policy: options.policy,
    logError: (err, where) => fastify.log.error({ err, where }, 'room error'),
  });

  const socketsByIp = new Map<string, number>();
  io.use((socket, next) => {
    const ip = ipOf(socket.request);
    if (!limits.connect.hit(ip) || (socketsByIp.get(ip) ?? 0) >= MAX_SOCKETS_PER_IP) {
      next(new Error('TOO_MANY'));
      return;
    }
    const token = socket.handshake.auth?.token as unknown;
    const user = typeof token === 'string' ? db.getUserByToken(token) : null;
    if (!user) {
      next(new Error('UNAUTHORIZED'));
      return;
    }
    let open = 0;
    for (const s of io.sockets.sockets.values()) if (s.data.user?.id === user.id) open += 1;
    if (open >= MAX_SOCKETS_PER_USER) {
      next(new Error('TOO_MANY'));
      return;
    }
    socket.data.user = user;
    socket.data.token = token as string;
    socket.data.ip = ip;
    socket.data.currentRoomCode = null;
    next();
  });

  io.on('connection', (socket) => {
    const ip = socket.data.ip;
    socketsByIp.set(ip, (socketsByIp.get(ip) ?? 0) + 1);
    socket.on('disconnect', () => {
      const left = (socketsByIp.get(ip) ?? 1) - 1;
      if (left > 0) socketsByIp.set(ip, left);
      else socketsByIp.delete(ip);
    });
    roomManager.attachSocket(socket);
  });

  registerApiRoutes(fastify, db, roomManager, {
    limits,
    inviteRequired: options.inviteRequired ?? false,
    disabledGames,
    freeDailyFriendMatches,
    hardBotMembersOnly,
  });

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const defaultStaticDir = path.resolve(__dirname, '../../web/dist');
  const staticDir = options.staticDir ?? defaultStaticDir;

  if (fs.existsSync(staticDir)) {
    await fastify.register(fastifyStatic, {
      root: staticDir,
      prefix: '/',
      cacheControl: false,
      setHeaders: (res, file) => {
        res.setHeader('Cache-Control', cacheControlFor(file));
      },
    });

    fastify.setNotFoundHandler((req, reply) => {
      // A missing file must be a 404: serving index.html as a script breaks pages after an update.
      if (/^\/(api|socket\.io|assets)(\/|\?|$)/.test(req.url) || req.method !== 'GET') {
        return reply.code(404).header('Cache-Control', 'no-store').send({ error: 'Not Found' });
      }
      return reply.sendFile('index.html');
    });
  }

  const maintenance = setInterval(() => {
    try {
      roomManager.sweep();
      sweepLimits(limits);
      db.purgeExpired();
    } catch (err) {
      fastify.log.error(err, 'maintenance failed');
    }
  }, MAINTENANCE_MS);
  maintenance.unref();

  // Before the HTTP server waits for its connections to end: open sockets would keep it waiting forever.
  fastify.addHook('preClose', async () => {
    clearInterval(maintenance);
    roomManager.dispose();
    io.disconnectSockets(true);
    io.engine.close();
  });
  fastify.addHook('onClose', async () => {
    roomManager.dispose();
    await io.close();
    db.close();
  });

  return { fastify, io, db, roomManager, limits };
}

/** "1", "true", "yes", "on" */
function flag(value: string | undefined): boolean {
  return /^(1|true|yes|on)$/i.test(value ?? '');
}

function num(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(n) && n >= 0 ? n : fallback;
}

const isEntrypoint =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const port = num(process.env.PORT, 3001);
  const host = process.env.HOST ?? '0.0.0.0';
  const blockFile = process.env.NICKNAME_BLOCKLIST;
  const validGameIds = new Set<string>(GAME_CATALOG.map((g) => g.id));
  const disabledGames = (process.env.DISABLED_GAMES ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is GameType => validGameIds.has(s));
  const { fastify } = await createApp({
    inviteRequired: flag(process.env.INVITE_REQUIRED),
    trustProxy: num(process.env.TRUST_PROXY, 0),
    allowedOrigins: (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    nicknameBlocklist: blockFile && fs.existsSync(blockFile) ? fs.readFileSync(blockFile, 'utf8').split(/\r?\n/) : [],
    awayMs: num(process.env.AWAY_SECONDS, 60) * 1000,
    idleMs: num(process.env.IDLE_SECONDS, 300) * 1000,
    disabledGames,
    policy: {
      mode: process.env.FREE_PLAY_MODE==='weekly' ? 'weekly' : process.env.FREE_PLAY_MODE==='minutes' ? 'minutes' : 'daily',
      minutes:Math.max(1,Math.floor(num(process.env.FREE_PLAY_MINUTES,45))),
      weekly:Math.max(1,Math.floor(num(process.env.FREE_WEEKLY_PARTIES,3))),
      freeFirstParty:flag(process.env.FREE_FIRST_PARTY),
    },
    freeDailyFriendMatches: num(process.env.FREE_DAILY_FRIEND_MATCHES, DEFAULT_FREE_DAILY_FRIEND_MATCHES),
    hardBotMembersOnly:
      process.env.HARD_BOT_MEMBERS_ONLY === undefined ? true : flag(process.env.HARD_BOT_MEMBERS_ONLY),
    log: process.env.NODE_ENV === 'production',
  });
  await fastify.listen({ port, host });
  console.log(`partygame server listening on http://${host}:${port}`);

  // Restarts and updates: close cleanly so the database is checkpointed and rooms stay saved.
  let stopping = false;
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.on(signal, () => {
      if (stopping) return;
      stopping = true;
      setTimeout(() => process.exit(0), 5000).unref();
      void fastify.close().finally(() => process.exit(0));
    });
  }
  process.on('unhandledRejection', (err) => {
    console.error('unhandledRejection', err);
  });
}
