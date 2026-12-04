import crypto, { randomInt } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
  AVATARS,
  BOT_NAMES,
  DEFAULT_FREE_DAILY_FRIEND_MATCHES,
  type BotLevel,
  type ClientAck,
  type ClientToServerEvents,
  type EmoteBroadcast,
  type PrankBroadcast,
  type GameEngine,
  type GameType,
  type MatchResult,
  type MonoConfig,
  type RoomSeat,
  type RoomSpectator,
  type RoomState,
  type RoomStatus,
  type RoomVisibility,
  type ServerToClientEvents,
  type TableThemeId,
  type UserProfile,
  gemsEngine,
  isBotLevel,
  isSupporter,
  levelForXp,
  isValidRoomCode,
  ludoEngine,
  valleyEngine,
  talismanEngine,
  fengshengEngine,
  luckyboxEngine,
  railwayEngine,
  sixthEngine,
  isleEngine,
  avalonEngine,
  lastcardEngine,
  citadelsEngine,
  arknovaEngine,
  greedEngine,
  codenamesEngine,
  monopolyEngine,
  mosaicEngine,
  duelEngine,
  foundryEngine,
  driftEngine,
  gomokuEngine,
  xiangqiEngine,
  holdemEngine,
  dengyanEngine,
  doudizhuEngine,
  guandanEngine,
  drawEngine,
  drawApplyStroke,
  gameAllowsBots,
  type DrawState,
  normalizeRoomCode,
  QUICK_EMOTES,
  PENNANT_LINES,
  getGrowthItem,
  isPrankItem,
  prankSelfOk,
  prankUsableWhen,
  GAME_CATALOG,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
} from '@partygame/shared';
import { DELETED_NICKNAME, type AppDatabase } from '../db/database.js';
import { createLimits, type Limits } from '../lib/rateLimit.js';
import { parseAction, SPEECH_MAX } from '../lib/actionSchemas.js';
import { cleanSpeech, isPlainPayload, type NicknameRules } from '../lib/validate.js';

/** After this many unknown room codes in the window, a user must wait before trying again. */
const JOIN_MISS_LIMIT = 12;
const JOIN_MISS_WINDOW_MS = 60_000;

const MAX_ROOMS = 500;
/** Unfinished rooms one person may be hosting at the same time. */
const MAX_HOSTED_ROOMS = 4;
const MAX_SPECTATORS = 30;

const MIN = 60_000;
/** Shortest time between two throws by one player: fast enough to pelt someone, not to flood the table. */
const PRANK_GAP_MS = 350;
/** How long a room survives without activity, by whether anyone still has it open. */
const ROOM_TTL_MS = {
  waiting: { empty: 30 * MIN, open: 12 * 60 * MIN },
  playing: { empty: 12 * 60 * MIN, open: 24 * 60 * MIN },
  finished: { empty: 30 * MIN, open: 6 * 60 * MIN },
} as const;

export interface RoomManagerOptions {
  limits?: Limits;
  /** A disconnected player's turn is played by a bot after this long. */
  awayMs?: number;
  /** A connected player who does nothing for this long gets one step played for them; 0 = never. */
  idleMs?: number;
  logError?: (err: unknown, where: string) => void;
  /** Words not allowed in free text. */
  textRules?: NicknameRules;
  /** Game types temporarily disabled by server configuration. */
  disabledGames?: ReadonlySet<GameType>;
  /** Free daily multi-human matches per host (0 disables the quota). */
  freeDailyFriendMatches?: number;
  /** Whether hard bots require the host to have an active membership. */
  hardBotMembersOnly?: boolean;
}

interface InternalRoom {
  code: string;
  gameType: GameType;
  visibility: RoomVisibility;
  status: RoomStatus;
  maxSeats: number;
  config: unknown;
  seats: RoomSeat[];
  spectators: RoomSpectator[];
  rawGameState: unknown | null;
  result: MatchResult | null;
  tableTheme?: TableThemeId;
  hostIsMember?: boolean;
  tableHasMember?: boolean;
  hostDailyFriendMatchesUsed?: number;
  /** Host's treat card on the next match; used when it finishes. */
  treat?: { userId: string; nickname: string } | null;
  /** Who already threw confetti on this finished match. */
  confettiBy?: string[];
  /** Users who threw their free tomato this match. */
  freeTomatoBy?: string[];
  startedAt: number | null;
  createdAt: number;
  updatedAt: number;
  /** Last time the game itself moved on (start or any accepted action). */
  lastActionAt?: number;
}

export interface AuthedSocketData {
  user: UserProfile;
  token: string;
  ip: string;
  currentRoomCode: string | null;
}

type TypedServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, AuthedSocketData>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, AuthedSocketData>;

const ENGINES: Partial<Record<GameType, GameEngine<any, any, any, any>>> = {
  ludo: ludoEngine,
  gems: gemsEngine,
  valley: valleyEngine,
  talisman: talismanEngine,
  fengsheng: fengshengEngine,
  luckybox: luckyboxEngine,
  railway: railwayEngine,
  sixth: sixthEngine,
  isle: isleEngine,
  avalon: avalonEngine,
  lastcard: lastcardEngine,
  citadels: citadelsEngine,
  arknova: arknovaEngine,
  greed: greedEngine,
  codenames: codenamesEngine,
  monopoly: monopolyEngine,
  mosaic: mosaicEngine,
  duel: duelEngine,
  foundry: foundryEngine,
  drift: driftEngine,
  gomoku: gomokuEngine,
  xiangqi: xiangqiEngine,
  holdem: holdemEngine,
  dengyan: dengyanEngine,
  draw: drawEngine,
  doudizhu: doudizhuEngine,
  guandan: guandanEngine,
};

/** Seat range for a game, from the catalog. */
function seatLimits(gameType: GameType): { min: number; max: number } {
  const g = GAME_CATALOG.find((x) => x.id === gameType);
  return { min: Math.max(1, g?.minPlayers ?? 2), max: g?.maxPlayers ?? 4 };
}

/** Big tables (风声 9, 幸运盒子 12) open with 4 seats; the host adds more as needed. */
function defaultSeats(gameType: GameType): number {
  const { min, max } = seatLimits(gameType);
  return Math.min(max, Math.max(min, 4));
}

export class RoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly botTimers = new Map<string, NodeJS.Timeout>();
  private readonly emoteCooldowns = new Map<string, number>();
  /** When each user last threw something. */
  private readonly prankLast = new Map<string, number>();
  /** Timers that play for someone who is disconnected or idle. */
  private readonly awayTimers = new Map<string, NodeJS.Timeout>();
  /** Timed games (你画我猜): the next `tick` the server sends the engine, and a lazy save of live drawing. */
  private readonly clockTimers = new Map<string, NodeJS.Timeout>();
  private readonly strokeSaves = new Map<string, NodeJS.Timeout>();
  private readonly limits: Limits;
  private readonly awayMs: number;
  private readonly idleMs: number;
  private disposed = false;
  private readonly textRules: NicknameRules;
  private readonly disabledGames: ReadonlySet<GameType>;
  private readonly freeDailyFriendMatches: number;
  private readonly hardBotMembersOnly: boolean;
  private readonly logError: (err: unknown, where: string) => void;

  constructor(
    private readonly db: AppDatabase,
    private readonly io: TypedServer,
    private readonly botDelayMs = 650,
    options: RoomManagerOptions = {},
  ) {
    this.limits = options.limits ?? createLimits();
    this.awayMs = options.awayMs ?? 60_000;
    this.idleMs = options.idleMs ?? 5 * MIN;
    this.textRules = options.textRules ?? { blocked: [] };
    this.disabledGames = options.disabledGames ?? new Set();
    this.freeDailyFriendMatches = options.freeDailyFriendMatches ?? DEFAULT_FREE_DAILY_FRIEND_MATCHES;
    this.hardBotMembersOnly = options.hardBotMembersOnly ?? true;
    this.logError = options.logError ?? (() => {});
    this.restoreFromSnapshots();
  }

  private restoreFromSnapshots(): void {
    const snapshots = this.db.loadActiveRoomSnapshots();
    for (const { code, snapshot } of snapshots) {
      if (!snapshot || typeof snapshot !== 'object') continue;
      const room = snapshot as InternalRoom;
      if (!ENGINES[room.gameType]) continue;
      const now = Date.now();
      // Mark all seats disconnected until clients reconnect
      room.seats = (room.seats ?? []).map((s) => ({
        ...s,
        ...(s.isBot && { botLevel: s.botLevel ?? 'normal' }),
        connected: s.isBot ? true : false,
        // A restart drops everyone: the grace period starts over.
        ...(!s.isBot && { disconnectedAt: now }),
      }));
      room.spectators = [];
      room.lastActionAt = now;
      try {
        // A snapshot an updated engine can no longer read must not take the server down on every start.
        if (room.gameType === 'monopoly') {
          // Waiting rooms predate map selection too, and may start their first game after a restart.
          const config = room.config as Partial<MonoConfig> | null;
          const game = room.rawGameState as { mapId?: string } | null;
          room.config = monopolyEngine.normalizeConfig({
            ...config, mapId: (game ? game.mapId : config?.mapId) ?? 'quick28',
          });
        }
        this.refreshRoomMembership(room);
        this.projectRoomForViewer(room, null);
        this.rooms.set(code, room);
        if (room.status === 'playing') this.scheduleBotTurnIfNeeded(room);
      } catch (err) {
        this.logError(err, `restore ${code}`);
        this.clearBotTimer(code);
        this.rooms.delete(code);
        this.db.deleteRoomSnapshot(code);
      }
    }
  }

  private getEngine(gameType: GameType): GameEngine<any, any, any, any> {
    const engine = Object.hasOwn(ENGINES, gameType) ? ENGINES[gameType] : undefined;
    if (!engine) {
      throw new Error('该游戏暂未开放，敬请期待');
    }
    return engine;
  }

  private generateRoomCode(): string {
    for (let i = 0; i < 40; i++) {
      let code = '';
      for (let j = 0; j < ROOM_CODE_LENGTH; j++) {
        code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('暂无可用房间号，请重试');
  }

  /** Failed room lookups per user, to slow down anyone trying to guess codes. */
  private readonly joinMisses = new Map<string, { count: number; since: number }>();

  /** True when this user (or IP) has looked up too many unknown room codes recently. */
  tooManyMisses(userId: string): boolean {
    const entry = this.joinMisses.get(userId);
    if (!entry) return false;
    if (Date.now() - entry.since > JOIN_MISS_WINDOW_MS) {
      this.joinMisses.delete(userId);
      return false;
    }
    return entry.count >= JOIN_MISS_LIMIT;
  }

  recordMiss(userId: string): void {
    const now = Date.now();
    const entry = this.joinMisses.get(userId);
    if (!entry || now - entry.since > JOIN_MISS_WINDOW_MS) {
      this.joinMisses.set(userId, { count: 1, since: now });
    } else {
      entry.count += 1;
    }
  }

  private refreshRoomMembership(room: InternalRoom): void {
    const now = Date.now();
    const hostSeat = room.seats.find((s) => s.isHost && !s.isBot);
    const hostUser = hostSeat ? this.db.getUser(hostSeat.userId) : null;
    const hostIsMember = isSupporter(hostUser, now);
    const humanSeats = room.seats.filter((s) => !s.isBot);
    // Seats wear the player's current growth title and frame.
    for (const s of humanSeats) {
      const u = this.db.getUser(s.userId);
      s.titleId = u?.titleId ?? null;
      s.frameId = u?.frameId ?? null;
      s.level = levelForXp(u?.xp ?? 0);
      s.isMember = isSupporter(u, now);
    }
    const tableHasMember =
      hostIsMember || humanSeats.some((s) => s.isMember);

    // A treat stays only while its owner is still the host and still holds a card.
    if (room.treat && (room.treat.userId !== hostSeat?.userId || this.db.itemCount(room.treat.userId, 'treat') <= 0)) {
      room.treat = null;
    }
    if (room.treat && hostSeat) room.treat.nickname = hostSeat.nickname;

    room.hostIsMember = hostIsMember;
    room.tableHasMember = tableHasMember;
    room.tableTheme = hostIsMember && hostUser?.tableTheme ? hostUser.tableTheme : 'classic';
    room.hostDailyFriendMatchesUsed =
      this.freeDailyFriendMatches > 0 && !tableHasMember && hostSeat
        ? this.db.getDailyFriendMatchCount(hostSeat.userId, now)
        : 0;

    if (room.status === 'waiting' && this.hardBotMembersOnly && !tableHasMember) {
      for (const s of room.seats) {
        if (s.isBot && s.botLevel === 'hard') s.botLevel = 'normal';
      }
    }
  }

  /** Refreshes and broadcasts rooms containing a user after profile/membership changes. */
  syncUserInRooms(userId: string): void {
    for (const room of this.rooms.values()) {
      if (!room.seats.some((s) => !s.isBot && s.userId === userId)) continue;
      this.refreshRoomMembership(room);
      this.persistRoom(room);
      this.broadcastRoom(room);
    }
  }

  private projectRoomForViewer(room: InternalRoom, viewerUserId: string | null): RoomState {
    const engine = ENGINES[room.gameType];
    const seat = viewerUserId ? room.seats.find((s) => s.userId === viewerUserId) : undefined;
    const viewerSeatIndex = seat ? seat.seatIndex : null;
    const gameView =
      room.rawGameState && engine
        ? engine.projectStateForViewer(room.rawGameState, viewerSeatIndex)
        : null;

    return {
      code: room.code,
      gameType: room.gameType,
      visibility: room.visibility,
      status: room.status,
      maxSeats: room.maxSeats,
      config: room.config,
      seats: room.seats,
      spectators: room.spectators,
      game: gameView,
      result: room.result,
      tableTheme: room.tableTheme ?? 'classic',
      hostIsMember: room.hostIsMember ?? false,
      tableHasMember: room.tableHasMember ?? false,
      hostDailyFriendMatchesUsed: room.hostDailyFriendMatchesUsed ?? 0,
      treat: room.treat ?? null,
      freeTomatoBy: room.freeTomatoBy ?? [],
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
    };
  }

  getRoomSummary(code: string, viewerUserId: string | null): RoomState | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    return this.projectRoomForViewer(room, viewerUserId);
  }

  private persistRoom(room: InternalRoom): void {
    if (room.status === 'finished') {
      this.db.deleteRoomSnapshot(room.code);
      return;
    }
    this.db.saveRoomSnapshot(room.code, room.gameType, room.status, room);
  }

  /** Is anyone (player or spectator) looking at this room right now? */
  private roomIsOpen(code: string): boolean {
    return (this.io.sockets.adapter.rooms.get(code)?.size ?? 0) > 0;
  }

  private closeRoom(code: string, reason: string): void {
    this.clearBotTimer(code);
    this.rooms.delete(code);
    this.db.deleteRoomSnapshot(code);
    this.io.to(code).emit('room:closed', { code, reason });
    this.io.in(code).socketsLeave(code);
  }

  /** Drops abandoned rooms and stale bookkeeping. Called every few minutes. */
  sweep(now = Date.now()): void {
    for (const room of [...this.rooms.values()]) {
      const ttl = ROOM_TTL_MS[room.status][this.roomIsOpen(room.code) ? 'open' : 'empty'];
      if (now - room.updatedAt > ttl) this.closeRoom(room.code, '房间太久没有动静，已经解散');
    }
    for (const [id, at] of this.emoteCooldowns) if (now - at > MIN) this.emoteCooldowns.delete(id);
    for (const [id, at] of this.prankLast) if (now - at > MIN) this.prankLast.delete(id);
    for (const [id, e] of this.joinMisses) if (now - e.since > JOIN_MISS_WINDOW_MS) this.joinMisses.delete(id);
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  /** Disconnects matching sockets, e.g. after a password change. */
  dropSessions(match: (token: string, userId: string) => boolean): void {
    for (const sock of this.io.sockets.sockets.values()) {
      if (sock.data.user && match(sock.data.token, sock.data.user.id)) sock.disconnect(true);
    }
  }

  /** After an account is deleted: take its name out of live rooms and cut its connections. */
  forgetUser(userId: string): void {
    this.dropSessions((_token, id) => id === userId);
    for (const room of [...this.rooms.values()]) {
      const seat = room.seats.find((s) => s.userId === userId);
      const watching = room.spectators.some((s) => s.userId === userId);
      if (!seat && !watching) continue;
      room.spectators = room.spectators.filter((s) => s.userId !== userId);
      if (seat && room.status === 'waiting') {
        room.seats = room.seats.filter((s) => s !== seat);
        if (!room.seats.some((s) => !s.isBot)) {
          this.closeRoom(room.code, '房主离开，房间已经解散');
          continue;
        }
        this.reindexWaitingSeats(room);
      } else if (seat) {
        this.renameInGame(room, seat.nickname);
        seat.nickname = DELETED_NICKNAME;
        this.markDisconnected(seat);
      }
      this.refreshRoomMembership(room);
      this.persistRoom(room);
      this.broadcastRoom(room);
      this.scheduleBotTurnIfNeeded(room);
    }
  }

  /** Engines copy the seat names into `players` and into the sentences of their logs. */
  private renameInGame(room: InternalRoom, nickname: string): void {
    const replace = (v: unknown): unknown => {
      if (typeof v === 'string') return v.split(nickname).join(DELETED_NICKNAME);
      if (Array.isArray(v)) return v.map(replace);
      if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, replace(x)]));
      return v;
    };
    const rename = (v: unknown, key: string): unknown => {
      if (/^(log|logs|events|speeches)$/.test(key)) return replace(v);
      if (key === 'nickname') return v === nickname ? DELETED_NICKNAME : v;
      if (Array.isArray(v)) return v.map((x) => rename(x, ''));
      if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rename(x, k)]));
      return v;
    };
    if (room.rawGameState && nickname) room.rawGameState = rename(room.rawGameState, '');
  }

  private markDisconnected(seat: RoomSeat): void {
    if (seat.isBot) return;
    if (seat.connected || seat.disconnectedAt === undefined) seat.disconnectedAt = Date.now();
    seat.connected = false;
  }

  private markConnected(seat: RoomSeat): void {
    seat.connected = true;
    delete seat.disconnectedAt;
    delete seat.autoPlay;
  }

  private broadcastRoom(room: InternalRoom): void {
    const roomSockets = this.io.sockets.adapter.rooms.get(room.code);
    if (!roomSockets) return;
    for (const socketId of roomSockets) {
      const sock = this.io.sockets.sockets.get(socketId);
      if (!sock) continue;
      const userId = sock.data.user?.id ?? null;
      sock.emit('room:state', this.projectRoomForViewer(room, userId));
    }
  }

  private clearBotTimer(code: string): void {
    const timer = this.botTimers.get(code);
    if (timer) {
      clearTimeout(timer);
      this.botTimers.delete(code);
    }
    const away = this.awayTimers.get(code);
    if (away) {
      clearTimeout(away);
      this.awayTimers.delete(code);
    }
    this.clearClock(code);
  }

  // ---- Game clock (你画我猜) -------------------------------------------------------------------
  // Engines have no timers: one that answers getNextDeadline gets a server-only `{ type: 'tick' }`
  // at that time. Clients cannot send `tick` (no action schema), and the engine checks the time itself.

  private clearClock(code: string): void {
    const timer = this.clockTimers.get(code);
    if (timer) clearTimeout(timer);
    this.clockTimers.delete(code);
  }

  private scheduleClock(room: InternalRoom): void {
    const old = this.clockTimers.get(room.code);
    if (old) clearTimeout(old);
    this.clockTimers.delete(room.code);
    const engine = ENGINES[room.gameType];
    if (this.disposed || room.status !== 'playing' || !room.rawGameState || !engine?.getNextDeadline) return;
    const due = engine.getNextDeadline(room.rawGameState);
    if (due === null) return;
    const timer = setTimeout(() => {
      this.clockTimers.delete(room.code);
      if (this.rooms.get(room.code) !== room || room.status !== 'playing' || !room.rawGameState) return;
      const away = room.seats.filter((s) => !s.isBot && !s.connected).map((s) => s.seatIndex);
      try {
        this.executeActionInternal(room, -1, { type: 'tick', away });
      } catch (err) {
        // Woke a little early, or the engine had nothing due: look again shortly.
        if (!(err instanceof Error && err.message === '还没到时间')) this.logError(err, `clock ${room.gameType} ${room.code}`);
        const retry = setTimeout(() => {
          this.clockTimers.delete(room.code);
          if (this.rooms.get(room.code) === room) this.scheduleClock(room);
        }, 250);
        retry.unref();
        this.clockTimers.set(room.code, retry);
      }
    }, Math.max(0, due - Date.now()) + 15);
    timer.unref();
    this.clockTimers.set(room.code, timer);
  }

  /** Strokes change the game without a full broadcast; save them a few seconds later, once. */
  private saveStrokesSoon(room: InternalRoom): void {
    if (this.strokeSaves.has(room.code)) return;
    const timer = setTimeout(() => {
      this.strokeSaves.delete(room.code);
      if (this.rooms.get(room.code) === room && room.status === 'playing') this.persistRoom(room);
    }, 3000);
    timer.unref();
    this.strokeSaves.set(room.code, timer);
  }

  /**
   * Bots wait a bit longer when the previous action was a move, so clients have time to
   * play the animations (dice throw ~1.15s, moves up to ~2s) before the next roll.
   */
  private botDelayFor(room: InternalRoom): number {
    const phase = (room.rawGameState as { phase?: string } | null)?.phase;
    if (room.gameType === 'valley') {
      // 山谷集市: let the dice land (adjust) and the coins fly (build) before the next step.
      if (phase === 'adjust') return Math.round(this.botDelayMs * 2.2);
      if (phase === 'build') return Math.round(this.botDelayMs * 3);
      return Math.round(this.botDelayMs * 1.6);
    }
    if (room.gameType === 'talisman') {
      // 糊涂符师: each call has a ~1s reveal; a finished round shows every hidden talisman first.
      const st = room.rawGameState as { turnCasts?: number; turnCount?: number; lastRound?: { atTurn: number } | null };
      if (st.lastRound && st.turnCount === st.lastRound.atTurn + 1 && !st.turnCasts) return Math.round(this.botDelayMs * 5);
      return Math.round(this.botDelayMs * (st.turnCasts ? 2 : 2.6));
    }
    if (room.gameType === 'fengsheng') {
      // 风声: quick "no response" passes, a beat to read a card someone just played, longer for real choices.
      const st = room.rawGameState as { prompt: { kind: string }; window: { stack: unknown[] } | null };
      const k = st.prompt.kind;
      if (k === 'respond') return Math.round(this.botDelayMs * (st.window && st.window.stack.length ? 1.4 : 0.7));
      if (k === 'decide') return Math.round(this.botDelayMs * 1.8);
      if (k === 'main') return Math.round(this.botDelayMs * 2.4);
      return Math.round(this.botDelayMs * 1.1);
    }
    if (room.gameType === 'sixth') {
      // 第六张: after a reveal, let the cards slide into their rows (and a new round deal) before
      // bots pick again; within a turn, bots put their hidden cards down in quick succession.
      const st = room.rawGameState as {
        players: Array<{ chosen: number | null }>;
        last: { steps: unknown[]; roundEnd: unknown } | null;
        pending: unknown[];
      };
      // Client animation lengths (ms) are tuned for the default 650 ms delay.
      const k = this.botDelayMs / 650;
      if (phase === 'pick') return Math.round(k * (1700 + st.pending.length * 480));
      if (st.players.some((p) => p.chosen !== null)) return Math.round(this.botDelayMs * 0.45);
      if (!st.last) return Math.round(this.botDelayMs * 1.6);
      return Math.round(k * (1300 + st.last.steps.length * 480 + (st.last.roundEnd ? 2600 : 0)));
    }
    if (room.gameType === 'isle') {
      // 丰饶岛: after a roll let the dice land and the resource cards fly to their owners;
      // trade answers and discards are quick, the rest a normal beat.
      const st = room.rawGameState as { offer: unknown; events: Array<{ kind: string }> };
      const k = this.botDelayMs / 650;
      if (phase === 'discard') return Math.round(this.botDelayMs * 0.8);
      if (st.offer) return Math.round(this.botDelayMs * 1.1);
      const last = st.events[st.events.length - 1]?.kind;
      if (last === 'roll') return Math.round(k * 2100);
      if (last === 'turn') return Math.round(k * 1100);
      if (phase === 'robber' || phase === 'steal') return Math.round(k * 1000);
      return Math.round(k * 900);
    }
    if (room.gameType === 'avalon') {
      // 阿瓦隆: give players time to read revealed votes and mission cards; simultaneous hidden picks follow quickly.
      const st = room.rawGameState as {
        votes: Record<number, boolean>;
        questPlays: Record<number, boolean>;
        events: Array<{ kind: string }>;
      };
      const k = this.botDelayMs / 650;
      if (phase === 'vote' && Object.keys(st.votes).length > 0) return Math.round(this.botDelayMs * 0.45);
      if (phase === 'quest' && Object.keys(st.questPlays).length > 0) return Math.round(this.botDelayMs * 0.55);
      if (phase === 'assassinate') return Math.round(k * 2200);
      // Each bot holds the floor long enough for its speech bubble to be read.
      if (phase === 'discuss') return Math.round(k * 1500);
      const last = st.events[st.events.length - 1]?.kind;
      // Cards fly to the table, then flip one by one (~0.7s + 0.26s each) before the result lands.
      if (last === 'questReveal') return Math.round(k * 3300);
      if (last === 'voteReveal') return Math.round(k * 1900);
      if (last === 'lady') return Math.round(k * 1500);
      if (last === 'propose') return Math.round(k * 1100);
      return Math.round(k * 1300);
    }
    if (room.gameType === 'lastcard') {
      // 喊一张: a played card flies to the pile (~0.5s); drawn cards fly in one after another.
      const st = room.rawGameState as { events: Array<{ kind: string; count?: number }> };
      const k = this.botDelayMs / 650;
      const last = st.events[st.events.length - 1];
      if (phase === 'drawn') return Math.round(k * 700);
      if (last?.kind === 'draw') return Math.round(k * (650 + Math.min(8, last.count ?? 1) * 140));
      if (last?.kind === 'skip' || last?.kind === 'reverse') return Math.round(k * 1250);
      // A challenge result (and the revealed hand) needs a moment to read.
      if (last?.kind === 'challenge') return Math.round(k * 1800);
      return Math.round(k * 1000);
    }
    if (room.gameType === 'citadels') {
      // 富饶之城: quick secret draft picks; give dramatic beats for reveals, builds, steals, and destructions.
      const st = room.rawGameState as { events: Array<{ kind: string }> };
      const k = this.botDelayMs / 650;
      if (phase === 'draft') return Math.round(k * 650);
      if (phase === 'choose_draw' || phase === 'graveyard') return Math.round(k * 750);
      const last = st.events[st.events.length - 1]?.kind;
      if (last === 'call_char' || last === 'steal_trigger' || last === 'destroy') return Math.round(k * 1450);
      if (last === 'assassinate' || last === 'steal_declare' || last === 'build') return Math.round(k * 1100);
      return Math.round(k * 850);
    }
    if (room.gameType === 'arknova') {
      // 方舟动物园: fast simultaneous barriers, crisp beats for building/animals/breaks.
      const st = room.rawGameState as { events: Array<{ kind: string }> };
      const k = this.botDelayMs / 650;
      if (phase === 'opening_draft' || phase === 'break_discard' || phase === 'cp10_discard') return Math.round(k * 380);
      const last = st.events[st.events.length - 1]?.kind;
      if (last === 'break' || last === 'end_trigger') return Math.round(k * 1350);
      if (last === 'animal' || last === 'project' || last === 'sponsor') return Math.round(k * 950);
      return Math.round(k * 700);
    }
    if (room.gameType === 'greed') {
      // 贪心秘境: quick hidden decision stagger; leave time to read revealed cards & round summaries.
      const st = room.rawGameState as {
        players: Array<{ inTemple: boolean; choice: unknown }>;
        lastStep: { roundEnd: unknown } | null;
      };
      const k = this.botDelayMs / 650;
      if (st.players.some((p) => p.inTemple && p.choice !== null)) {
        return Math.round(this.botDelayMs * 0.4);
      }
      if (st.lastStep?.roundEnd) return Math.round(k * 3400);
      if (st.lastStep) return Math.round(k * 1750);
      return Math.round(k * 1200);
    }
    if (room.gameType === 'codenames') {
      // 暗语行动: pause cleanly for reading clues and revealing cards.
      const k = this.botDelayMs / 650;
      if (phase === 'clue') return Math.round(k * 1500);
      return Math.round(k * 1250);
    }
    if (room.gameType === 'monopoly') {
      // 地产强手: crisp beat for dice, buying, trading, and debt decisions.
      const k = this.botDelayMs / 650;
      if (phase === 'buy' || phase === 'trade' || phase === 'debt') return Math.round(k * 900);
      if (phase === 'manage') return Math.round(k * 850);
      return Math.round(k * 1250);
    }
    if (room.gameType === 'mosaic') {
      // 琉璃拼砖: pause briefly after a round-end tiling score, brisk drafting beats otherwise.
      const st = room.rawGameState as { events: Array<{ kind: string }> };
      const k = this.botDelayMs / 650;
      const last = st.events[st.events.length - 1]?.kind;
      if (last === 'round_score') return Math.round(k * 1900);
      return Math.round(k * 850);
    }
    if (room.gameType === 'duel') {
      // 双城对弈: brisk drafting & wonder beats; pause slightly longer on age transitions or token triggers.
      const st = room.rawGameState as { events: Array<{ kind: string }> };
      const k = this.botDelayMs / 650;
      const last = st.events[st.events.length - 1]?.kind;
      if (phase === 'wonder_draft') return Math.round(k * 700);
      if (last === 'age_start' || last === 'wonder') return Math.round(k * 1350);
      return Math.round(k * 900);
    }
    if (room.gameType === 'drift') {
      // 雾海孤舟: quick salvage picks, a readable beat for fights and the dusk sea card.
      const st = room.rawGameState as { events: Array<{ kind: string }> };
      const k = this.botDelayMs / 650;
      const last = st.events[st.events.length - 1]?.kind;
      if (phase === 'salvage') return Math.round(k * 800);
      if (last === 'grab' || last === 'seize' || last === 'death' || last === 'sea') return Math.round(k * 1500);
      return Math.round(k * 1050);
    }
    if (room.gameType === 'foundry') {
      // 煤铁纪元: measured beat for industrial planning, pause slightly on era transitions or round ends.
      const st = room.rawGameState as { events: Array<{ kind: string }> };
      const k = this.botDelayMs / 650;
      const last = st.events[st.events.length - 1]?.kind;
      if (phase === 'bonus_develop' || phase === 'debt') return Math.round(k * 800);
      if (last === 'era_start' || last === 'era_score' || last === 'round_end') return Math.round(k * 1500);
      return Math.round(k * 1050);
    }
    if (room.gameType === 'gomoku' || room.gameType === 'xiangqi') {
      // 五子棋 / 中国象棋: a short think before each move; answers to undo or draw requests come quickly.
      const st = room.rawGameState as { request: unknown };
      const k = this.botDelayMs / 650;
      return Math.round(k * (st.request ? 700 : 900));
    }
    if (room.gameType === 'holdem') {
      // 德州扑克: crisp betting tempo; give showdown a readable pause when bots auto-advance.
      const k = this.botDelayMs / 650;
      return Math.round(k * (phase === 'hand_over' ? 1600 : 850));
    }
    if (room.gameType === 'doudizhu' || room.gameType === 'guandan') {
      // 斗地主 / 掼蛋: a card player's rhythm; a longer look at the result between hands.
      const k = this.botDelayMs / 650;
      return Math.round(k * (phase === 'round_over' || phase === 'hand_over' ? 1600 : phase === 'bidding' || phase === 'tribute' ? 900 : 800));
    }
    if (room.gameType === 'dengyan') {
      // 干瞪眼: brisk card-shedding rhythm; brief pause on round settlement.
      const k = this.botDelayMs / 650;
      return Math.round(k * (phase === 'round_over' ? 1500 : 750));
    }
    if (room.gameType === 'railway') return Math.round(this.botDelayMs * (phase === 'second' ? 0.7 : 1.3));
    if (room.gameType === 'luckybox') {
      // 超级幸运盒子: everyone plays at once — give a fresh number a beat, then let the rest follow quickly.
      const st = room.rawGameState as { players: Array<{ status: string }> };
      if (phase === 'draft') return Math.round(this.botDelayMs * 1.6);
      const someoneDone = st.players.some((p) => p.status === 'done');
      return Math.round(this.botDelayMs * (someoneDone ? 0.4 : 1.6));
    }
    if (phase === 'discard') return Math.round(this.botDelayMs * 0.8); // 宝石工坊: returning extra gems
    return phase === 'roll' ? Math.round(this.botDelayMs * 2.2) : Math.round(this.botDelayMs * 2);
  }

  private scheduleBotTurnIfNeeded(room: InternalRoom): void {
    this.clearBotTimer(room.code);
    if (this.disposed || room.status !== 'playing' || !room.rawGameState) return;
    const engine = ENGINES[room.gameType];
    if (!engine) return;
    this.scheduleClock(room);

    if (!this.activeSeats(room, engine).some((s) => s.isBot)) {
      this.scheduleAwayPlay(room, engine);
      return;
    }

    const timer = setTimeout(() => {
      this.botTimers.delete(room.code);
      try {
        const live = this.rooms.get(room.code);
        if (live !== room || room.status !== 'playing' || !room.rawGameState) return;
        // Bots act one at a time. One may have nothing to do until a human answers: try the next.
        for (const seat of this.activeSeats(room, engine)) {
          if (seat.isBot && this.playFor(room, engine, seat, seat.botLevel ?? 'normal')) return;
        }
        this.scheduleAwayPlay(room, engine);
      } catch (err) {
        this.logError(err, `bot ${room.gameType} ${room.code}`);
      }
    }, this.botDelayFor(room));

    this.botTimers.set(room.code, timer);
  }

  /** Seats that still have to act. Simultaneous games list several. */
  private activeSeats(room: InternalRoom, engine: GameEngine<any, any, any, any>): RoomSeat[] {
    const state = room.rawGameState;
    const turn = engine.getActiveSeats ? null : engine.getCurrentTurnSeat(state);
    const indexes = engine.getActiveSeats ? engine.getActiveSeats(state) : turn === null ? [] : [turn];
    return indexes
      .map((idx) => room.seats.find((s) => s.seatIndex === idx))
      .filter((s): s is RoomSeat => s !== undefined);
  }

  /** Lets the bot logic play one step for a seat. False when there was nothing it could do. */
  private playFor(room: InternalRoom, engine: GameEngine<any, any, any, any>, seat: RoomSeat, level: BotLevel): boolean {
    let failure: unknown;
    try {
      const action: unknown = engine.chooseBotAction(room.rawGameState, seat.seatIndex, undefined, level);
      // Nothing to do right now, e.g. waiting for a human to answer.
      if (!action) return false;
      this.executeActionInternal(room, seat.seatIndex, action);
      return true;
    } catch (err) {
      failure = err;
    }
    // A bot that picks an illegal move would freeze the table for everyone: make any legal move instead.
    this.logError(failure, `bot ${room.gameType} ${room.code}`);
    try {
      const options = (engine.getLegalActions(room.rawGameState, seat.seatIndex) as unknown[])
        .map((action) => ({ action, order: Math.random() }))
        .sort((a, b) => a.order - b.order);
      for (const { action } of options.slice(0, 200)) {
        try {
          this.executeActionInternal(room, seat.seatIndex, action);
          return true;
        } catch {
          // Try the next one
        }
      }
    } catch (err) {
      this.logError(err, `legal actions ${room.gameType} ${room.code}`);
    }
    return false;
  }

  /**
   * Keeps a table moving when a human does not: after `awayMs` for someone who lost the connection
   * (until they return), after `idleMs` for someone who is there but does nothing (one step).
   * Only when another human is waiting: a solo game simply stays where it was.
   */
  private scheduleAwayPlay(room: InternalRoom, engine: GameEngine<any, any, any, any>): void {
    const dueAt = (seat: RoomSeat): number => {
      const someoneWaits = room.seats.some((s) => !s.isBot && s.connected && s !== seat);
      if (seat.isBot || !someoneWaits) return Infinity;
      if (!seat.connected) return (seat.disconnectedAt ?? 0) + this.awayMs;
      return this.idleMs > 0 ? (room.lastActionAt ?? room.updatedAt) + this.idleMs : Infinity;
    };
    const due = Math.min(...this.activeSeats(room, engine).map(dueAt));
    if (!Number.isFinite(due)) return;

    const wait = Math.max(due - Date.now(), this.botDelayFor(room));
    const timer = setTimeout(() => {
      this.awayTimers.delete(room.code);
      try {
        if (this.rooms.get(room.code) !== room || room.status !== 'playing' || !room.rawGameState) return;
        for (const seat of this.activeSeats(room, engine)) {
          if (dueAt(seat) > Date.now()) continue;
          const away = !seat.connected;
          const firstTime = away && !seat.autoPlay;
          if (away) seat.autoPlay = true;
          if (this.playFor(room, engine, seat, 'normal')) {
            if (!away) this.notify(room.code, `${seat.nickname} 很久没操作，电脑代走了一步`);
            else if (firstTime) this.notify(room.code, `${seat.nickname} 掉线了，由电脑先代打`);
            return;
          }
          if (firstTime) delete seat.autoPlay;
        }
        // Nothing could be played (or a clock was early): look again later instead of stalling for good.
        this.retryAwayPlay(room, engine);
      } catch (err) {
        this.logError(err, `away ${room.gameType} ${room.code}`);
      }
    }, wait);
    timer.unref();
    this.awayTimers.set(room.code, timer);
  }

  private retryAwayPlay(room: InternalRoom, engine: GameEngine<any, any, any, any>): void {
    const timer = setTimeout(() => {
      this.awayTimers.delete(room.code);
      if (this.rooms.get(room.code) === room && room.status === 'playing') this.scheduleAwayPlay(room, engine);
    }, Math.max(1000, this.botDelayMs));
    timer.unref();
    this.awayTimers.set(room.code, timer);
  }

  private notify(code: string, text: string): void {
    this.io.to(code).emit('room:notice', { code, text });
  }

  private executeActionInternal(room: InternalRoom, seatIndex: number, action: unknown): void {
    const engine = this.getEngine(room.gameType);
    const outcome = engine.applyAction(room.rawGameState, seatIndex, action);
    // Prove the new state can be shown before committing to it: a bad one would break the room for everyone.
    for (const viewer of [null, ...room.seats.map((s) => s.seatIndex)]) {
      engine.projectStateForViewer(outcome.state, viewer);
    }
    const finalResult = outcome.finished ? engine.extractMatchResult(outcome.state) : null;
    room.rawGameState = outcome.state;
    room.updatedAt = Date.now();
    room.lastActionAt = room.updatedAt;

    if (finalResult) {
      this.clearBotTimer(room.code);
      room.status = 'finished';
      const extracted = finalResult;
      const durationSec = room.startedAt
        ? Math.max(1, Math.round((Date.now() - room.startedAt) / 1000))
        : 1;
      const result: MatchResult = {
        gameType: room.gameType,
        winnerSeatIndex: extracted.winnerSeatIndex,
        durationSec,
        finishedAt: Date.now(),
        participants: extracted.participants,
      };
      room.result = result;
      room.confettiBy = [];
      const treatUserId = room.treat?.userId ?? null;
      room.treat = null;
      try {
        this.db.saveMatchResult(room.code, result, treatUserId);
      } catch (err) {
        // Players should still see who won.
        this.logError(err, `save result ${room.code}`);
      }
      this.persistRoom(room);
      this.broadcastRoom(room);
      return;
    }

    this.persistRoom(room);
    this.broadcastRoom(room);
    this.scheduleBotTurnIfNeeded(room);
  }

  private joinSocketRoom(socket: TypedSocket, code: string): void {
    const prev = socket.data.currentRoomCode;
    if (prev && prev !== code) {
      socket.leave(prev);
      this.leaveQuietly(prev, socket.data.user.id);
    }
    socket.join(code);
    socket.data.currentRoomCode = code;
  }

  /** A connection went away from a room. The seat counts as disconnected once none are left for that user. */
  private leaveQuietly(code: string, userId: string): void {
    const room = this.rooms.get(code);
    if (!room) return;
    for (const sid of this.io.sockets.adapter.rooms.get(code) ?? []) {
      if (this.io.sockets.sockets.get(sid)?.data.user?.id === userId) return;
    }
    const seat = room.seats.find((s) => s.userId === userId);
    if (seat) this.markDisconnected(seat);
    room.spectators = room.spectators.filter((sp) => sp.userId !== userId);
    this.persistRoom(room);
    this.broadcastRoom(room);
    this.rescheduleAfterPresence(room);
  }

  private reindexWaitingSeats(room: InternalRoom): void {
    room.seats.sort((a, b) => a.seatIndex - b.seatIndex);
    room.seats.forEach((s, idx) => {
      s.seatIndex = idx;
    });
    if (!room.seats.some((s) => s.isHost)) {
      const firstHuman = room.seats.find((s) => !s.isBot);
      if (firstHuman) {
        firstHuman.isHost = true;
        firstHuman.ready = true;
      }
    }
  }

  /** Someone came or went: whether a seat is played by a bot may have changed. Never delays a running bot. */
  private rescheduleAfterPresence(room: InternalRoom): void {
    if (room.status !== 'playing' || !room.rawGameState || this.botTimers.has(room.code)) return;
    this.scheduleBotTurnIfNeeded(room);
  }

  attachSocket(socket: TypedSocket): void {
    const user = socket.data.user;

    /**
     * Everything a client sends goes through here. Nothing about it can be trusted: the payload may be
     * missing or of any type, the callback may not be a function, and it may arrive a thousand times.
     */
    const on = <E extends keyof ClientToServerEvents>(
      event: E,
      handler: (payload: Parameters<ClientToServerEvents[E]>[0], cb: (ack: ClientAck<any>) => void) => void,
    ): void => {
      const listener = (...args: unknown[]): void => {
        const last = args[args.length - 1];
        let answered = false;
        const cb = (ack: ClientAck<any>): void => {
          if (answered) return;
          answered = true;
          if (typeof last === 'function') (last as (a: ClientAck<any>) => void)(ack);
        };
        try {
          if (!this.limits.event.hit(socket.id)) {
            cb({ ok: false, error: '操作太快了，歇一下再试' });
            return;
          }
          // Signed out, deleted or password reset since connecting: stop here.
          const fresh = this.db.getUserByToken(socket.data.token);
          if (!fresh) {
            cb({ ok: false, error: '登录已失效，请刷新页面' });
            socket.disconnect(true);
            return;
          }
          Object.assign(user, fresh);
          const payload = args[0];
          if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !isPlainPayload(payload)) {
            cb({ ok: false, error: '请求格式不对' });
            return;
          }
          handler(payload as Parameters<ClientToServerEvents[E]>[0], cb);
        } catch (err) {
          this.logError(err, event);
          cb({ ok: false, error: '操作失败，请重试' });
        }
      };
      socket.on(event as string as any, listener as any);
    };

    on('room:create', (payload, cb) => {
      try {
        if (this.disabledGames.has(payload.gameType)) {
          throw new Error('该游戏暂时维护中，请先换一款玩吧');
        }
        const engine = this.getEngine(payload.gameType);
        const hosting = [...this.rooms.values()].filter(
          (r) => r.status !== 'finished' && r.seats.some((s) => s.isHost && s.userId === user.id),
        );
        if (hosting.length >= MAX_HOSTED_ROOMS) {
          // Make room by dropping the oldest one nobody has open, lobbies before games in progress.
          const stale = hosting
            .filter((r) => !this.roomIsOpen(r.code))
            .sort((a, b) => Number(a.status === 'playing') - Number(b.status === 'playing') || a.updatedAt - b.updatedAt)[0];
          if (!stale) throw new Error(`最多同时开 ${MAX_HOSTED_ROOMS} 个房间，先离开一个再开`);
          this.closeRoom(stale.code, '房主开了新房间，这个房间已经解散');
        }
        if (this.rooms.size >= MAX_ROOMS) throw new Error('现在房间太多了，过一会儿再开吧');
        if (!this.limits.roomUser.hit(user.id) || !this.limits.roomIp.hit(socket.data.ip)) {
          throw new Error('开房太频繁了，过几分钟再试');
        }
        const code = this.generateRoomCode();
        const now = Date.now();
        const room: InternalRoom = {
          code,
          gameType: payload.gameType,
          visibility: payload.visibility === 'public' ? 'public' : 'private',
          status: 'waiting',
          maxSeats: defaultSeats(payload.gameType),
          config: engine.normalizeConfig(payload.config),
          seats: [
            {
              seatIndex: 0,
              userId: user.id,
              nickname: user.nickname,
              avatarId: user.avatarId,
              isBot: false,
              isHost: true,
              ready: true,
              connected: true,
            },
          ],
          spectators: [],
          rawGameState: null,
          result: null,
          startedAt: null,
          createdAt: now,
          updatedAt: now,
        };

        this.refreshRoomMembership(room);
        this.rooms.set(code, room);
        this.persistRoom(room);
        this.joinSocketRoom(socket, code);
        cb({ ok: true, data: { room: this.projectRoomForViewer(room, user.id) } });
      } catch (err) {
        cb({ ok: false, error: err instanceof Error ? err.message : '创建房间失败' });
      }
    });

    const handleJoinOrSync = (
      codeRaw: string,
      cb: (ack: { ok: boolean; data?: { room: RoomState; role: 'player' | 'spectator' }; error?: string }) => void,
    ) => {
      if (this.tooManyMisses(user.id)) {
        cb({ ok: false, error: '尝试次数过多，请稍后再试' });
        return;
      }
      const code = normalizeRoomCode(codeRaw);
      const room = isValidRoomCode(code) ? this.rooms.get(code) : undefined;
      if (!room) {
        this.recordMiss(user.id);
        cb({ ok: false, error: '房间不存在或已解散' });
        return;
      }

      // Check existing seat (reconnect)
      const existingSeat = room.seats.find((s) => s.userId === user.id);
      if (existingSeat) {
        this.markConnected(existingSeat);
        existingSeat.nickname = user.nickname;
        existingSeat.avatarId = user.avatarId;
        this.refreshRoomMembership(room);
        this.joinSocketRoom(socket, code);
        this.persistRoom(room);
        this.broadcastRoom(room);
        this.rescheduleAfterPresence(room);
        cb({
          ok: true,
          data: { room: this.projectRoomForViewer(room, user.id), role: 'player' },
        });
        return;
      }

      // If waiting and space available, join as player
      if (room.status === 'waiting' && room.seats.length < room.maxSeats) {
        room.seats.push({
          seatIndex: room.seats.length,
          userId: user.id,
          nickname: user.nickname,
          avatarId: user.avatarId,
          isBot: false,
          isHost: false,
          ready: false,
          connected: true,
        });
        room.updatedAt = Date.now();
        this.refreshRoomMembership(room);
        this.joinSocketRoom(socket, code);
        this.persistRoom(room);
        this.broadcastRoom(room);
        cb({
          ok: true,
          data: { room: this.projectRoomForViewer(room, user.id), role: 'player' },
        });
        return;
      }

      // Otherwise join as spectator
      if (!room.spectators.some((sp) => sp.userId === user.id)) {
        if (room.spectators.length >= MAX_SPECTATORS) {
          cb({ ok: false, error: '观战的人太多了，晚点再来' });
          return;
        }
        room.spectators.push({
          userId: user.id,
          nickname: user.nickname,
          avatarId: user.avatarId,
        });
      }
      this.joinSocketRoom(socket, code);
      this.broadcastRoom(room);
      cb({
        ok: true,
        data: { room: this.projectRoomForViewer(room, user.id), role: 'spectator' },
      });
    };

    on('room:join', (payload, cb) => handleJoinOrSync(payload.code, cb));
    on('room:sync', (payload, cb) => handleJoinOrSync(payload.code, cb));

    on('room:leave', (payload, cb) => {
      const code = normalizeRoomCode(payload.code);
      const room = this.rooms.get(code);
      socket.leave(code);
      if (socket.data.currentRoomCode === code) {
        socket.data.currentRoomCode = null;
      }

      if (!room) {
        cb({ ok: true });
        return;
      }

      room.spectators = room.spectators.filter((sp) => sp.userId !== user.id);

      const seatIdx = room.seats.findIndex((s) => s.userId === user.id);
      if (seatIdx !== -1) {
        if (room.status === 'waiting') {
          room.seats.splice(seatIdx, 1);
          const hasHumans = room.seats.some((s) => !s.isBot);
          if (!hasHumans) {
            this.closeRoom(code, '房主离开，房间已经解散');
            cb({ ok: true });
            return;
          }
          this.reindexWaitingSeats(room);
        } else {
          this.markDisconnected(room.seats[seatIdx]);
        }
      }

      room.updatedAt = Date.now();
      this.refreshRoomMembership(room);
      this.persistRoom(room);
      this.broadcastRoom(room);
      this.rescheduleAfterPresence(room);
      cb({ ok: true });
    });

    on('room:ready', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'waiting') {
        cb({ ok: false, error: '当前无法修改准备状态' });
        return;
      }
      const seat = room.seats.find((s) => s.userId === user.id);
      if (!seat) {
        cb({ ok: false, error: '你不在座位中' });
        return;
      }
      seat.ready = seat.isHost ? true : Boolean(payload.ready);
      room.updatedAt = Date.now();
      this.persistRoom(room);
      this.broadcastRoom(room);
      cb({ ok: true });
    });

    on('room:update_config', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'waiting') {
        cb({ ok: false, error: '仅在等待阶段可修改房规' });
        return;
      }
      const seat = room.seats.find((s) => s.userId === user.id);
      if (!seat?.isHost) {
        cb({ ok: false, error: '只有房主可以修改房规' });
        return;
      }
      const engine = this.getEngine(room.gameType);
      room.config = engine.normalizeConfig(payload.config);
      room.updatedAt = Date.now();
      this.persistRoom(room);
      this.broadcastRoom(room);
      cb({ ok: true });
    });

    on('room:add_bot', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'waiting') {
        cb({ ok: false, error: '仅在等待阶段可添加人机' });
        return;
      }
      const seat = room.seats.find((s) => s.userId === user.id);
      if (!seat?.isHost) {
        cb({ ok: false, error: '只有房主可以添加人机' });
        return;
      }
      if (!gameAllowsBots(room.gameType)) {
        cb({ ok: false, error: '这款游戏只能真人玩，电脑不会画画，快去拉好友吧' });
        return;
      }
      const level = payload.level === undefined ? 'normal' : payload.level;
      if (!isBotLevel(level)) {
        cb({ ok: false, error: '人机水平无效' });
        return;
      }
      if (level !== 'normal' && !this.getEngine(room.gameType).supportsBotLevels) {
        cb({ ok: false, error: '该游戏不支持调整人机水平' });
        return;
      }
      if (level === 'hard' && this.hardBotMembersOnly && !isSupporter(user)) {
        cb({ ok: false, error: '高手 AI 为桌友会员房主专属权益，开通会员即可全桌畅玩', code: 'MEMBER_REQUIRED' });
        return;
      }
      if (room.seats.length >= room.maxSeats) {
        // The host adding a bot to a full table opens one more seat, up to the game's limit.
        if (room.maxSeats >= seatLimits(room.gameType).max) {
          cb({ ok: false, error: '房间已满' });
          return;
        }
        room.maxSeats += 1;
      }
      // Random name not already used at this table (no numeric suffixes)
      const taken = new Set(room.seats.map((s) => s.nickname));
      const free = BOT_NAMES.filter((n) => !taken.has(n));
      const pool = free.length > 0 ? free : BOT_NAMES;
      const botName = pool[Math.floor(Math.random() * pool.length)];
      const botAvatar = AVATARS[(room.seats.length + 2) % AVATARS.length].id;

      room.seats.push({
        seatIndex: room.seats.length,
        userId: `bot_${crypto.randomUUID().slice(0, 8)}`,
        nickname: botName,
        avatarId: botAvatar,
        isBot: true,
        botLevel: level,
        isHost: false,
        ready: true,
        connected: true,
      });
      room.updatedAt = Date.now();
      this.persistRoom(room);
      this.broadcastRoom(room);
      cb({ ok: true });
    });

    on('room:set_seats', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'waiting') {
        cb({ ok: false, error: '仅在等待阶段可调整座位' });
        return;
      }
      if (!room.seats.some((s) => s.userId === user.id && s.isHost)) {
        cb({ ok: false, error: '只有房主可以调整座位' });
        return;
      }
      const { min, max } = seatLimits(room.gameType);
      const count = Math.floor(Number(payload.count));
      if (!Number.isFinite(count) || count > max) {
        cb({ ok: false, error: `最多 ${max} 个座位` });
        return;
      }
      if (count < Math.max(min, room.seats.length)) {
        cb({ ok: false, error: count < room.seats.length ? '座位上还有人，先请对方离开或移除人机' : `至少保留 ${min} 个座位` });
        return;
      }
      room.maxSeats = count;
      room.updatedAt = Date.now();
      this.persistRoom(room);
      this.broadcastRoom(room);
      cb({ ok: true });
    });

    on('room:set_bot_level', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'waiting') {
        cb({ ok: false, error: '仅在等待阶段可修改人机水平' });
        return;
      }
      if (!room.seats.some((s) => s.userId === user.id && s.isHost)) {
        cb({ ok: false, error: '只有房主可以修改人机水平' });
        return;
      }
      if (!isBotLevel(payload.level)) {
        cb({ ok: false, error: '人机水平无效' });
        return;
      }
      if (!this.getEngine(room.gameType).supportsBotLevels) {
        cb({ ok: false, error: '该游戏不支持调整人机水平' });
        return;
      }
      if (payload.level === 'hard' && this.hardBotMembersOnly && !isSupporter(user)) {
        cb({ ok: false, error: '高手 AI 为桌友会员房主专属权益，开通会员即可全桌畅玩', code: 'MEMBER_REQUIRED' });
        return;
      }
      const bot = room.seats.find((s) => s.seatIndex === payload.seatIndex && s.isBot);
      if (!bot) {
        cb({ ok: false, error: '未找到该人机座位' });
        return;
      }
      bot.botLevel = payload.level;
      room.updatedAt = Date.now();
      this.persistRoom(room);
      this.broadcastRoom(room);
      cb({ ok: true });
    });

    on('room:remove_bot', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'waiting') {
        cb({ ok: false, error: '仅在等待阶段可移除人机' });
        return;
      }
      const host = room.seats.find((s) => s.userId === user.id);
      if (!host?.isHost) {
        cb({ ok: false, error: '只有房主可以移除人机' });
        return;
      }
      const idx = room.seats.findIndex((s) => s.seatIndex === payload.seatIndex && s.isBot);
      if (idx === -1) {
        cb({ ok: false, error: '未找到该人机座位' });
        return;
      }
      room.seats.splice(idx, 1);
      this.reindexWaitingSeats(room);
      room.updatedAt = Date.now();
      this.persistRoom(room);
      this.broadcastRoom(room);
      cb({ ok: true });
    });

    on('room:start', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'waiting') {
        cb({ ok: false, error: '房间当前无法开局' });
        return;
      }
      const host = room.seats.find((s) => s.userId === user.id);
      if (!host?.isHost) {
        cb({ ok: false, error: '只有房主可以开始游戏' });
        return;
      }
      const minPlayers = GAME_CATALOG.find((g) => g.id === room.gameType)?.minPlayers ?? 2;
      if (room.seats.length < minPlayers) {
        cb({ ok: false, error: gameAllowsBots(room.gameType) ? `至少需要 ${minPlayers} 位玩家（可添加人机补位）` : `至少需要 ${minPlayers} 位玩家，快去邀请好友` });
        return;
      }
      if (!room.seats.every((s) => s.ready || s.isHost || s.isBot)) {
        cb({ ok: false, error: '还有玩家未准备' });
        return;
      }

      const engine = this.getEngine(room.gameType);
      const initialState = engine.createInitialState(room.seats, room.config);
      const humanSeats = room.seats.filter((s) => !s.isBot);
      if (humanSeats.length >= 2 && this.freeDailyFriendMatches > 0) {
        const now = Date.now();
        const anyMember = humanSeats.some((s) => isSupporter(this.db.getUser(s.userId), now));
        if (!anyMember) {
          const quota = this.db.consumeDailyFriendMatch(host.userId, this.freeDailyFriendMatches, now);
          if (!quota.allowed) {
            this.refreshRoomMembership(room);
            cb({
              ok: false,
              error: `今日免费好友开局已用完（${quota.used}/${quota.limit} 局），房主开通 ¥6/月 桌友会员即可全桌无限畅玩`,
              code: 'QUOTA_EXCEEDED',
            });
            return;
          }
        }
      }

      room.rawGameState = initialState;
      room.status = 'playing';
      room.result = null;
      room.freeTomatoBy = [];
      room.startedAt = Date.now();
      room.updatedAt = Date.now();
      room.lastActionAt = room.updatedAt;
      this.refreshRoomMembership(room);
      this.persistRoom(room);
      this.broadcastRoom(room);
      this.scheduleBotTurnIfNeeded(room);
      cb({ ok: true });
    });

    on('room:rematch', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'finished') {
        cb({ ok: false, error: '对局尚未结束' });
        return;
      }
      const seat = room.seats.find((s) => s.userId === user.id);
      if (!seat) {
        cb({ ok: false, error: '仅局内玩家可发起再来一局' });
        return;
      }
      this.clearBotTimer(room.code);
      room.status = 'waiting';
      room.rawGameState = null;
      room.result = null;
      room.startedAt = null;
      room.seats = room.seats.map((s) => ({
        ...s,
        ready: s.isHost || s.isBot,
      }));
      room.updatedAt = Date.now();
      this.refreshRoomMembership(room);
      this.persistRoom(room);
      this.broadcastRoom(room);
      cb({ ok: true });
    });

    on('game:action', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'playing' || !room.rawGameState) {
        cb({ ok: false, error: '对局未进行中' });
        return;
      }
      const seat = room.seats.find((s) => s.userId === user.id);
      if (!seat) {
        cb({ ok: false, error: '观战玩家无法操作' });
        return;
      }
      const action = parseAction(room.gameType, payload.action);
      if (!action) {
        cb({ ok: false, error: '操作格式不对，刷新页面再试' });
        return;
      }
      try {
        const say = action.say as { text?: string } | undefined;
        if (typeof say?.text === 'string') action.say = { ...say, text: cleanSpeech(say.text, SPEECH_MAX, this.textRules) };
        if (room.gameType === 'codenames' && action.type === 'clue' && typeof action.word === 'string') {
          action.word = cleanSpeech(action.word, 16, this.textRules);
        }
        if (room.gameType === 'draw' && action.type === 'guess' && typeof action.text === 'string') {
          action.text = cleanSpeech(action.text, 30, this.textRules);
        }
        this.executeActionInternal(room, seat.seatIndex, action);
        cb({ ok: true });
      } catch (err) {
        cb({ ok: false, error: err instanceof Error ? err.message : '操作失败' });
      }
    });

    on('room:emote', (payload, cb) => {
      const code = normalizeRoomCode(payload.code);
      const room = this.rooms.get(code);
      if (!room) {
        cb({ ok: false, error: '房间不存在' });
        return;
      }
      const emote = QUICK_EMOTES.find((e) => e.id === payload.emoteId);
      if (!emote) {
        cb({ ok: false, error: '无效表情' });
        return;
      }
      const now = Date.now();
      const last = this.emoteCooldowns.get(user.id) ?? 0;
      if (now - last < 1200) {
        cb({ ok: false, error: '发送太快啦，稍等一秒' });
        return;
      }
      this.emoteCooldowns.set(user.id, now);

      const broadcast: EmoteBroadcast = {
        id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
        roomCode: code,
        userId: user.id,
        nickname: user.nickname,
        avatarId: user.avatarId,
        emoteId: emote.id,
        emoji: emote.emoji,
        text: emote.text,
        createdAt: now,
      };
      this.io.to(code).emit('room:emote', broadcast);
      cb({ ok: true });
    });

    on('room:treat', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'waiting') {
        cb({ ok: false, error: '只能在开局前请客' });
        return;
      }
      const host = room.seats.find((s) => s.userId === user.id && !s.isBot);
      if (!host?.isHost) {
        cb({ ok: false, error: '只有房主可以请客' });
        return;
      }
      if (payload.on === true) {
        if (this.db.itemCount(user.id, 'treat') <= 0) {
          cb({ ok: false, error: '没有请客卡了，Lv.20 起升级会发' });
          return;
        }
        room.treat = { userId: user.id, nickname: host.nickname };
      } else {
        room.treat = null;
      }
      room.updatedAt = Date.now();
      this.persistRoom(room);
      this.broadcastRoom(room);
      cb({ ok: true });
    });

    on('room:confetti', (payload, cb) => {
      const code = normalizeRoomCode(payload.code);
      const room = this.rooms.get(code);
      if (!room || room.status !== 'finished') {
        cb({ ok: false, error: '对局结束后才能放彩带' });
        return;
      }
      const seat = room.seats.find((s) => s.userId === user.id && !s.isBot);
      if (!seat) {
        cb({ ok: false, error: '只有这局的玩家可以放彩带' });
        return;
      }
      room.confettiBy ??= [];
      if (room.confettiBy.includes(user.id)) {
        cb({ ok: false, error: '这局已经放过彩带了' });
        return;
      }
      if (!this.db.useItem(user.id, 'confetti')) {
        cb({ ok: false, error: '没有结算彩带了，Lv.20 起升级会发' });
        return;
      }
      room.confettiBy.push(user.id);
      const now = Date.now();
      this.io.to(code).emit('room:confetti', {
        id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
        roomCode: code,
        userId: user.id,
        nickname: seat.nickname,
      });
      cb({ ok: true });
    });

    on('room:prank', (payload, cb) => {
      const code = normalizeRoomCode(payload.code);
      const room = this.rooms.get(code);
      if (!room) {
        cb({ ok: false, error: '房间不存在' });
        return;
      }
      const item = payload.item;
      const free = payload.free === true;
      if (!isPrankItem(item) || (free && item !== 'tomato')) {
        cb({ ok: false, error: '没有这种东西' });
        return;
      }
      const name = getGrowthItem(item)!.name;
      if (!prankUsableWhen(item, room.status)) {
        cb({ ok: false, error: room.status === 'waiting' ? '开局以后才能扔' : `对局结束后才能用${name}` });
        return;
      }
      const me = room.seats.find((s) => s.userId === user.id && !s.isBot);
      if (!me) {
        cb({ ok: false, error: '观战时不能扔' });
        return;
      }
      const target = typeof payload.target === 'number' ? room.seats.find((s) => s.seatIndex === payload.target) : undefined;
      if (!target) {
        cb({ ok: false, error: '先选一位玩家' });
        return;
      }
      if (target.seatIndex === me.seatIndex && !prankSelfOk(item)) {
        cb({ ok: false, error: `${name}不能扔自己` });
        return;
      }
      const line = item === 'pennant' ? PENNANT_LINES.find((l) => l.id === payload.line) : undefined;
      if (item === 'pennant' && !line) {
        cb({ ok: false, error: '先挑一句锦旗上的字' });
        return;
      }
      const now = Date.now();
      if (now - (this.prankLast.get(user.id) ?? 0) < PRANK_GAP_MS) {
        cb({ ok: false, error: '手速太快了，缓一下' });
        return;
      }
      room.freeTomatoBy ??= [];
      if (free && room.freeTomatoBy.includes(user.id)) {
        cb({ ok: false, error: '这局的免费番茄扔过了' });
        return;
      }
      if (!free && !this.db.useItem(user.id, item)) {
        cb({ ok: false, error: `${name}用完了，去商店买点` });
        return;
      }
      this.prankLast.set(user.id, now);
      if (free) {
        room.freeTomatoBy.push(user.id);
        this.persistRoom(room);
        this.broadcastRoom(room);
      }
      const broadcast: PrankBroadcast = {
        id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
        roomCode: code,
        item,
        fromSeat: me.seatIndex,
        fromName: me.nickname,
        toSeat: target.seatIndex,
        toName: target.nickname,
        ...(line ? { line: line.text } : {}),
        ...(free ? { free: true } : {}),
      };
      this.io.to(code).emit('room:prank', broadcast);
      cb({ ok: true });
    });

    // 你画我猜: the drawer's stroke points. Not a game:action on purpose: an action re-projects the game for
    // every viewer, saves a snapshot and sends the whole canvas to everyone, several times a second while
    // drawing. Here only the new points go out, to the others; the canvas still lives in the game state, so
    // anyone joining or reconnecting gets it with room:state. Same guard (rate limit, login, plain payload).
    on('game:stroke', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.gameType !== 'draw' || room.status !== 'playing' || !room.rawGameState) {
        cb({ ok: false, error: '现在不能画' });
        return;
      }
      const seat = room.seats.find((s) => s.userId === user.id);
      if (!seat) {
        cb({ ok: false, error: '观战玩家不能画' });
        return;
      }
      try {
        const stroke = drawApplyStroke(room.rawGameState as DrawState, seat.seatIndex, payload.stroke);
        room.updatedAt = Date.now();
        socket.to(room.code).emit('game:stroke', { code: room.code, stroke });
        this.saveStrokesSoon(room);
        cb({ ok: true });
      } catch (err) {
        cb({ ok: false, error: err instanceof Error ? err.message : '没画上' });
      }
    });

    socket.on('disconnect', () => {
      this.limits.event.reset(socket.id);
      const code = socket.data.currentRoomCode;
      if (!code) return;
      try {
        this.leaveQuietly(code, user.id);
      } catch (err) {
        this.logError(err, 'disconnect');
      }
    });
  }

  dispose(): void {
    this.disposed = true;
    for (const timer of [...this.botTimers.values(), ...this.awayTimers.values(), ...this.clockTimers.values(), ...this.strokeSaves.values()]) {
      clearTimeout(timer);
    }
    this.botTimers.clear();
    this.awayTimers.clear();
    this.clockTimers.clear();
    this.strokeSaves.clear();
  }
}
