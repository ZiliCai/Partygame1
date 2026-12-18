import {RoomMembership} from './membership.js';
import {botDelayFor} from './botTiming.js';
import {activeSeats,advanceClocks,dueAt as actionDue,thinkingMs,viewerClock} from './turns.js';
import { ENGINES, defaultSeats, seatLimits } from './registry.js';
import type { InternalRoom } from './model.js';
import { changeParty, reactionFor, settleParty, readyForAnother, activityFor, clearVotes, addComputer } from './party.js';
import { defaultPolicy, type PartyPolicy } from '../db/partyStore.js';
import { PARTY_CAPACITY, dealForLearner, emptyReport, startBlock } from '@partygame/shared';
import crypto, { randomInt } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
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
  type OpenTable,
  type RoomState,
  MEMBER_ROOM_KEEP_DAYS,
  type ServerToClientEvents,
  type UserProfile,
  isBotLevel,
  isValidRoomCode,
  monopolyEngine,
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
/** A member's table that stopped mid-game waits this long for the same players. */
const MEMBER_KEEP_MS = MEMBER_ROOM_KEEP_DAYS * 24 * 60 * MIN;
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
  policy?: Partial<PartyPolicy>;
  /** Whether hard bots require the host to have an active membership. */
  hardBotMembersOnly?: boolean;
}

export interface AuthedSocketData {
  user: UserProfile;
  token: string;
  ip: string;
  currentRoomCode: string | null;
}

type TypedServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, AuthedSocketData>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, AuthedSocketData>;

export class RoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly membership:RoomMembership;
  private readonly reactionAt=new Map<string,number>();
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

    this.logError = options.logError ?? (() => {});
    this.membership=new RoomMembership(db,{...defaultPolicy,...options.policy},options.freeDailyFriendMatches??DEFAULT_FREE_DAILY_FRIEND_MATCHES,options.hardBotMembersOnly??true);
    this.restoreFromSnapshots();
  }

  private restoreFromSnapshots(): void {
    const snapshots = this.db.loadActiveRoomSnapshots();
    for (const { code, snapshot } of snapshots) {
      if (!snapshot || typeof snapshot !== 'object') continue;
      const room = snapshot as InternalRoom;
      if (!Object.hasOwn(ENGINES,room.gameType)) continue;
      room.gatheringId ??= crypto.randomUUID();
      room.party ??= {picking:false,votes:[],report:emptyReport(room.createdAt)};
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
      delete room.actingSince;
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
        this.membership.refresh(room);
        advanceClocks(room,now);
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
    // Snapshots are kept as long as a member's table may wait; everything older goes now.
    this.sweep();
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

  profileQuota(userId:string){return this.membership.profileQuota(userId);}

  /** Refreshes and broadcasts rooms containing a user after profile/membership changes. */
  syncUserInRooms(userId: string): void {
    for (const room of this.rooms.values()) {
      const record=room.party.report.players.find(p=>p.id===userId);
      if (!room.seats.some((s) => !s.isBot && s.userId === userId)){
        if(!record)continue;
        const profile=this.db.getUser(userId);
        if(!profile)continue;
        record.hideAwards=profile.hideAwards;
        record.nickname=profile.nickname;
        record.avatarId=profile.avatarId;
      }
      this.membership.refresh(room);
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

    const companions=this.membership.companionsFor(room,seat);
    const turnClock=viewerClock(room,seat,this.awayMs,this.idleMs);
    const involved=seat || room.spectators.some(s=>s.userId===viewerUserId);
    return {
      myTurn:!!turnClock,turnClock,
      party: involved ? {...room.party,companions,
        votes:room.party.votes.filter(v=>!this.disabledGames.has(v.game)&&room.seats.some(s=>s.userId===v.userId&&s.connected))
      } : {picking:room.party.picking,votes:[],report:emptyReport(room.createdAt)},
      allowance:room.allowance,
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

  private ttl(room: InternalRoom): number {
    const ttl = ROOM_TTL_MS[room.status][this.roomIsOpen(room.code) ? 'open' : 'empty'];
    return this.isKept(room) ? Math.max(ttl, MEMBER_KEEP_MS) : ttl;
  }

  /** A member's unfinished game waits for its players, unless it runs on a clock and would finish without them. */
  private isKept(room: InternalRoom): boolean {
    return room.status === 'playing' && !!(room.memberKeep || room.tableHasMember) && !ENGINES[room.gameType].getNextDeadline;
  }

  /** Tables this player sits at that are still mid-game, newest first. */
  openTablesOf(userId: string): OpenTable[] {
    return [...this.rooms.values()]
      .filter((r) => r.status === 'playing' && r.seats.some((s) => !s.isBot && s.userId === userId))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 3)
      .map((r) => ({
        code: r.code,
        gameType: r.gameType,
        updatedAt: r.updatedAt,
        others: r.seats.filter((s) => !s.isBot && s.userId !== userId).map((s) => s.nickname),
        ...(this.isKept(r) && { keptUntil: r.updatedAt + MEMBER_KEEP_MS }),
      }));
  }

  /** Drops abandoned rooms and stale bookkeeping. Called every few minutes. */
  sweep(now = Date.now()): void {
    for (const room of [...this.rooms.values()]) {
      if (now - room.updatedAt > this.ttl(room)) this.closeRoom(room.code, '房间太久没有动静，已经解散');
    }
    for (const [id,at] of this.reactionAt) if(now-at>(id.startsWith('hurry:')?24*60*MIN:MIN)) this.reactionAt.delete(id);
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
      const before = room.party.report.players.length;
      room.party.report.players=room.party.report.players.filter(p=>p.id!==userId);
      if (room.activity) delete room.activity[userId];
      if (!seat && !watching && before===room.party.report.players.length) continue;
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
        const old=room.result?.participants.find(p=>p.userId===userId);
        if(old){old.nickname=DELETED_NICKNAME;old.avatarId='a01';}
      }
      this.membership.refresh(room);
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

  private scheduleBotTurnIfNeeded(room: InternalRoom): void {
    this.clearBotTimer(room.code);
    if (this.disposed || room.status !== 'playing' || !room.rawGameState) return;
    const engine = ENGINES[room.gameType];
    if (!engine) return;
    this.scheduleClock(room);

    if (!activeSeats(room).some((s) => s.isBot)) {
      this.scheduleAwayPlay(room, engine);
      return;
    }

    const timer = setTimeout(() => {
      this.botTimers.delete(room.code);
      try {
        const live = this.rooms.get(room.code);
        if (live !== room || room.status !== 'playing' || !room.rawGameState) return;
        // Bots act one at a time. One may have nothing to do until a human answers: try the next.
        for (const seat of activeSeats(room)) {
          if (seat.isBot && this.playFor(room, engine, seat, seat.botLevel ?? 'normal')) return;
        }
        this.scheduleAwayPlay(room, engine);
      } catch (err) {
        this.logError(err, `bot ${room.gameType} ${room.code}`);
      }
    }, botDelayFor(room,this.botDelayMs));

    this.botTimers.set(room.code, timer);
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
    const dueAt = (seat: RoomSeat) => actionDue(room,seat,this.awayMs,this.idleMs);
    const due = Math.min(...activeSeats(room).map(dueAt));
    if (!Number.isFinite(due)) return;

    const wait = Math.max(due - Date.now(), botDelayFor(room,this.botDelayMs));
    const timer = setTimeout(() => {
      this.awayTimers.delete(room.code);
      try {
        if (this.rooms.get(room.code) !== room || room.status !== 'playing' || !room.rawGameState) return;
        for (const seat of activeSeats(room)) {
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

  private addCheer(room:InternalRoom,id:string){
    if(!room.seats.some(s=>s.userId===id)) return;
    const p=room.party.report.players.find(row=>row.id===id);
    if(p && room.status==='finished'){
      p.cheers++;
      this.db.parties.save(room.gatheringId,room.party.report);
      this.persistRoom(room);
      this.broadcastRoom(room);
    } else activityFor(room,id).cheers++;
  }

  private executeActionInternal(room: InternalRoom, seatIndex: number, action: unknown, manual=false): void {
    const engine = this.getEngine(room.gameType);
    const outcome = engine.applyAction(room.rawGameState, seatIndex, action);
    // Prove the new state can be shown before committing to it: a bad one would break the room for everyone.
    for (const viewer of [null, ...room.seats.map((s) => s.seatIndex)]) {
      engine.projectStateForViewer(outcome.state, viewer);
    }
    const finalResult = outcome.finished ? engine.extractMatchResult(outcome.state) : null;
    const acting=room.seats.find(s=>s.seatIndex===seatIndex);
    if(manual && acting && room.actingSince?.[acting.userId]!==undefined){
      const a=activityFor(room,acting.userId);
      a.seconds+=Math.min(300,thinkingMs(room,acting,Date.now())/1000);
      a.actions++;
    }
    room.rawGameState = outcome.state;
    room.updatedAt = Date.now();
    room.lastActionAt = room.updatedAt;
    if (!finalResult) advanceClocks(room,room.updatedAt,seatIndex);
    else delete room.actingSince;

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
        settleParty(room,id=>this.db.getUser(id));
        this.db.saveMatchResult(room.code, result, treatUserId, {id:room.gatheringId,report:room.party.report});
        this.membership.refresh(room);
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
    if (seat) {
      this.markDisconnected(seat);
      if(room.status==='waiting' && !seat.isHost) seat.ready=false;
    }
    clearVotes(room);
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
      const firstHuman = room.seats.find((s) => !s.isBot && s.connected) ?? room.seats.find((s) => !s.isBot);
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
          // Make room by dropping the oldest one nobody has open: lobbies, then games in progress, then kept games.
          const worth = (r: InternalRoom) => Number(r.status === 'playing') + Number(this.isKept(r));
          const stale = hosting
            .filter((r) => !this.roomIsOpen(r.code))
            .sort((a, b) => worth(a) - worth(b) || a.updatedAt - b.updatedAt)[0];
          if (!stale) throw new Error(`最多同时开 ${MAX_HOSTED_ROOMS} 个房间，先离开一个再开`);
          this.closeRoom(stale.code, '房主开了新房间，这个房间已经解散');
        }
        if (this.rooms.size >= MAX_ROOMS) throw new Error('现在房间太多了，过一会儿再开吧');
        if (!this.limits.roomUser.hit(user.id) || !this.limits.roomIp.hit(socket.data.ip)) {
          throw new Error('开房太频繁了，过几分钟再试');
        }
        const code = this.generateRoomCode();
        const now = Date.now();
        const picking=payload.gathering===true;
        const room: InternalRoom = {
          gatheringId:crypto.randomUUID(),
          party:{picking,votes:[],report:emptyReport(now),practice:!picking&&payload.practice===true},
          code,
          gameType: payload.gameType,
          visibility: payload.visibility === 'public' ? 'public' : 'private',
          status: 'waiting',
          maxSeats: picking?PARTY_CAPACITY:defaultSeats(payload.gameType),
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

        this.membership.refresh(room);
        if(room.party.practice){
          if(!gameAllowsBots(room.gameType)) throw new Error('这款游戏需要真人好友');
          // Include the hidden roles and simultaneous planning; computers hold the secret roles, never the learner.
          const target = room.gameType === 'skylift' ? 4
            : ['beacon', 'undertow', 'express'].includes(room.gameType) ? 3
            : Math.max(2, seatLimits(room.gameType).min);
          while(room.seats.length<target) addComputer(room,engine.supportsBotLevels?'easy':'normal');
          room.rawGameState=dealForLearner(engine,room.seats,room.config,room.seats.find((s)=>!s.isBot)!.seatIndex);
          room.status='playing';
          room.startedAt=room.lastActionAt=now;
          advanceClocks(room,now);
        }
        this.rooms.set(code, room);
        this.persistRoom(room);
        if(room.party.practice) this.scheduleBotTurnIfNeeded(room);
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
        this.membership.refresh(room);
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
      if (room.status === 'waiting' && room.seats.length < room.maxSeats && !room.paused?.includes(user.id)) {
        room.spectators=room.spectators.filter(s=>s.userId!==user.id);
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
        this.membership.refresh(room);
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
      room.paused=room.paused?.filter(uid=>uid!==user.id);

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
      this.membership.refresh(room);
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
      if (!room || room.status !== 'waiting' || room.party.picking) {
        cb({ ok: false, error: '仅在等待阶段可修改房规' });
        return;
      }
      const seat = room.seats.find((s) => s.userId === user.id);
      if (!seat?.isHost) {
        cb({ ok: false, error: '只有房主可以修改房规' });
        return;
      }
      const engine = this.getEngine(room.gameType);
      const normalized=engine.normalizeConfig(payload.config);
      if(JSON.stringify(normalized)!==JSON.stringify(room.config)){
        for(const s of room.seats) if(!s.isBot&&!s.isHost)s.ready=false;
      }
      room.config = normalized;
      room.updatedAt = Date.now();
      this.persistRoom(room);
      this.broadcastRoom(room);
      cb({ ok: true });
    });

    on('room:add_bot', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'waiting' || room.party.picking) {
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
      if (level === 'hard' && !this.membership.hardAvailable(room)) {
        cb({ ok: false, error: '桌上任一好友激活会员即可添加高手电脑', code: 'MEMBER_REQUIRED' });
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
      addComputer(room,level);
      room.updatedAt = Date.now();
      this.persistRoom(room);
      this.broadcastRoom(room);
      cb({ ok: true });
    });

    on('room:set_seats', (payload, cb) => {
      const room = this.rooms.get(normalizeRoomCode(payload.code));
      if (!room || room.status !== 'waiting' || room.party.picking) {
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
      if (!room || room.status !== 'waiting' || room.party.picking) {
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
      if (payload.level === 'hard' && !this.membership.hardAvailable(room)) {
        cb({ ok: false, error: '桌上任一好友激活会员即可添加高手电脑', code: 'MEMBER_REQUIRED' });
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
      if(this.disabledGames.has(room.gameType)){cb({ok:false,error:'这款游戏已暂停开放，请换一款'});return;}
      this.membership.refresh(room);
      const block=startBlock(room);
      if(block){ cb({ok:false,error:block});return; }
      const engine = this.getEngine(room.gameType);
      const initialState = engine.createInitialState(room.seats, room.config);
      if(room.seats.filter(s=>!s.isBot).length>=2 && !room.tableHasMember){
        const pass=this.membership.tablePass(room,true);
        if(pass && pass.limit>0 && !pass.remaining && !pass.covered){
          this.broadcastRoom(room);
          cb({ok:false,error:'本桌免费额度已用完，任一位桌友激活会员即可继续。单人陪练不限次数。',code:'QUOTA_EXCEEDED'});
          return;
        }
      }
      room.party.votes=[];
      room.rawGameState = initialState;
      room.status = 'playing';
      room.result = null;
      room.freeTomatoBy = [];
      room.startedAt = Date.now();
      room.updatedAt = Date.now();
      room.lastActionAt = room.updatedAt;
      advanceClocks(room,room.updatedAt);
      this.membership.refresh(room);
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
      if(!seat.connected || !socket.rooms.has(room.code)){cb({ok:false,error:'请先回到本桌'});return;}
      this.clearBotTimer(room.code);
      readyForAnother(room,true);
      room.updatedAt = Date.now();
      this.membership.refresh(room);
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
        this.executeActionInternal(room, seat.seatIndex, action, true);
        cb({ ok: true });
      } catch (err) {
        cb({ ok: false, error: err instanceof Error ? err.message : '操作失败' });
      }
    });

    on('room:party',(payload,cb)=>{
      const code=normalizeRoomCode(payload.code);
      const room=this.rooms.get(code);
      if(!room || !socket.rooms.has(code)){cb({ok:false,error:'请先进入房间'});return;}
      const a=payload.action;
      if(!a || !isPlainPayload(a)){cb({ok:false,error:'无效操作'});return;}
      const now=Date.now();
      try{
        if(a.type==='react'){
          const reaction=reactionFor(room,user,a,now);
          const key='hurry:'+code+':'+reaction.to;
          const since=room.actingSince?.[reaction.to??'']??room.lastActionAt??now;
          if(a.kind==='hurry' && (this.reactionAt.get(key)??-1)>=since){
            cb({ok:false,error:'这一步已经提醒过了，给桌友一点时间吧'});return;
          }
          if(now-(this.reactionAt.get(user.id)??0)<1000){
            cb({ok:false,error:'让大家歇一秒再互动吧'});return;
          }
          this.reactionAt.set(user.id,now);
          if(a.kind==='hurry') this.reactionAt.set(key,now);
          this.addCheer(room,user.id);
          this.io.to(code).emit('room:reaction',reaction);
        } else {
          if(a.type==='rules')this.membership.refresh(room);
          changeParty(room,user,a,this.disabledGames);
          room.updatedAt=now;
          if(a.type!=='vote') this.membership.refresh(room);
          this.persistRoom(room);
          this.broadcastRoom(room);
        }
        cb({ok:true});
      }catch(err){cb({ok:false,error:err instanceof Error?err.message:'聚会操作失败'});}
    });

    on('room:emote', (payload, cb) => {
      const code = normalizeRoomCode(payload.code);
      const room = this.rooms.get(code);
      if (!room) {
        cb({ ok: false, error: '房间不存在' });
        return;
      }
      if(!socket.rooms.has(code)){cb({ok:false,error:'请先进入房间'});return;}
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
      this.addCheer(room,user.id);
      const voice = user.voicePack;
      if (voice) broadcast.voice = voice;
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
      if(item==='tomato') room.party.report.tomatoes++;
      this.addCheer(room,user.id);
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
