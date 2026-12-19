import { STORY_IDS, STORY_LIBRARY, type StoryView } from '@partygame/shared';
import { Agent } from 'node:http';
import { testSocketTransport } from './test/socketTransport.js';
import { setTimeout as delay } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import { chooseFoundryBotAction, duelBot, findLegalPlays, getHoldemActionBounds, type DengyanView, type DuelView, type FoundryView, type HoldemView, mosaicBot, type MosaicView, monoBot, monoGetMap, type MonoView, cnBot, type CnView, greedBot, type GreedView, citBot, type CitView, type ArkView, avBot, type AvView, lcBot, type LcView, isleBot, type IsleView, railBot, type RailwayView, sixBot, type SixView, fengshengEngine, type FsState, luckyboxEngine, type LbState, gemsEngine, talismanEngine, valleyEngine, type TalismanState, type ValleyState, type BotLevel, type ClientToServerEvents, type GemsState, type RoomState, type ServerToClientEvents } from '@partygame/shared';
import { createApp } from './index.js';
import { RoomManager } from './rooms/roomManager.js';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

function emitAsync<T>(
  fn: (cb: (ack: { ok: boolean; data?: T; error?: string }) => void) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    fn((ack) => {
      if (ack.ok) resolve(ack.data as T);
      else reject(new Error(ack.error ?? 'error'));
    });
  });
}

describe('Server API & Socket.IO room lifecycle', () => {
  let appCtx: Awaited<ReturnType<typeof createApp>>;
  let baseUrl = 'http://localhost';
  let agent: Agent | undefined;

  async function connect(token: string): Promise<ClientSocket> {
    const socket: ClientSocket = ioClient(baseUrl, {
      auth: { token }, transports: ['websocket'], transportOptions: { websocket: { agent } },
    });
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    return socket;
  }

  const guest = async () => (await appCtx.fastify.inject({ url: '/api/auth/guest', method: 'POST' }))
    .json<{ token: string; user: { id: string } }>();

  beforeAll(async () => {
    // Engine-roundtrip tests focus on AI gameplay; membership gates are verified with prod defaults in hardening.test.ts.
    appCtx = await createApp({ dbPath: ':memory:', botDelayMs: 10, limitScale: 1000, hardBotMembersOnly: false });
    ({ baseUrl, agent } = await testSocketTransport(appCtx.fastify));
  });

  afterAll(async () => {
    agent?.destroy();
    await appCtx.fastify.close();
  });

  it('creates guest, upgrades to registered account preserving userId, updates profile, and checks stats', async () => {
    const guestRes = await appCtx.fastify.inject({
      url: '/api/auth/guest',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      payload: { nickname: '测试游客', avatarId: 'panda' },
    });
    expect(guestRes.statusCode).toBe(200);
    const guestData = (await guestRes.json()) as { token: string; user: { id: string; isGuest: boolean } };
    expect(guestData.user.isGuest).toBe(true);

    const upgradeRes = await appCtx.fastify.inject({
      url: '/api/auth/register',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${guestData.token}`,
      },
      payload: { username: 'alice_01', password: 'secret123', nickname: '阿丽丝' },
    });
    expect(upgradeRes.statusCode).toBe(200);
    const upgradeData = (await upgradeRes.json()) as {
      token: string;
      user: { id: string; isGuest: boolean; username: string; nickname: string };
    };
    expect(upgradeData.user.id).toBe(guestData.user.id);
    expect(upgradeData.user.isGuest).toBe(false);
    expect(upgradeData.user.username).toBe('alice_01');
    expect(upgradeData.user.nickname).toBe('阿丽丝');

    const patchRes = await appCtx.fastify.inject({
      url: '/api/profile',
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${upgradeData.token}`,
      },
      payload: { nickname: '飞行王', avatarId: 'fox' },
    });
    expect(patchRes.statusCode).toBe(200);

    const statsRes = await appCtx.fastify.inject({
      url: '/api/profile/stats',
      headers: { Authorization: `Bearer ${upgradeData.token}` },
    });
    expect(statsRes.statusCode).toBe(200);
    const statsJson = (await statsRes.json()) as { stats: { totalMatches: number } };
    expect(statsJson.stats.totalMatches).toBe(0);
  });

  it('supports room creation, bot addition, game play, reconnect, and spectator join', async () => {
    const g1 = await guest();
    const g2 = await guest();

    const s1 = await connect(g1.token);

    const created = await emitAsync<{ room: RoomState }>((cb) =>
      s1.emit('room:create', { gameType: 'ludo' }, cb),
    );
    const code = created.room.code;
    expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);

    await emitAsync((cb) => s1.emit('room:add_bot', { code }, cb));
    await expect(emitAsync((cb) => s1.emit('room:set_bot_level', { code, seatIndex: 1, level: 'hard' }, cb)))
      .rejects.toThrow('该游戏不支持调整人机水平');
    await emitAsync((cb) => s1.emit('room:start', { code }, cb));

    // Spectator joins active match
    const s2 = await connect(g2.token);
    // Codes are case-insensitive and tolerate separators people add when sharing
    const typed = `${code.slice(0, 3).toLowerCase()}-${code.slice(3).toLowerCase()}`;
    const specJoin = await emitAsync<{ room: RoomState; role: string }>((cb) =>
      s2.emit('room:join', { code: typed }, cb),
    );
    expect(specJoin.role).toBe('spectator');
    expect(specJoin.room.status).toBe('playing');

    // Player rolls dice
    await emitAsync((cb) => s1.emit('game:action', { code, action: { type: 'roll' } }, cb));

    // Player disconnects & reconnects with new socket
    s1.disconnect();
    const s1Reconnected = await connect(g1.token);
    const rejoin = await emitAsync<{ room: RoomState; role: string }>((cb) =>
      s1Reconnected.emit('room:join', { code }, cb),
    );
    expect(rejoin.role).toBe('player');

    s1Reconnected.disconnect();
    s2.disconnect();
  });

  it('validates host edits, broadcasts and persists bot levels, and keeps them for the rematch', async () => {
    const owner = await guest();
    const friend = await guest();
    const host = await connect(owner.token);
    const peer = await connect(friend.token);
    const decisions = vi.spyOn(gemsEngine, 'chooseBotAction');
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) => host.emit('room:create', { gameType: 'gems' }, cb));
      const { code } = created.room;
      await emitAsync((cb) => peer.emit('room:join', { code }, cb));
      const add = (level?: BotLevel) => emitAsync((cb) => host.emit('room:add_bot', { code, level }, cb));
      const set = (socket: ClientSocket, seatIndex: number, level: BotLevel) =>
        emitAsync((cb) => socket.emit('room:set_bot_level', { code, seatIndex, level }, cb));
      const summary = () => appCtx.roomManager.getRoomSummary(code, owner.user.id)!;
      const levels = (room: RoomState) => room.seats.filter((s) => s.isBot).map((s) => s.botLevel);
      await expect(add('expert' as BotLevel)).rejects.toThrow('人机水平无效');
      await expect(add(null as unknown as BotLevel)).rejects.toThrow('人机水平无效');
      await add('hard');
      await add();
      expect(levels(summary())).toEqual(['hard', 'normal']);
      await expect(set(host, 2, 'expert' as BotLevel)).rejects.toThrow('人机水平无效');
      await expect(set(peer, 2, 'easy')).rejects.toThrow('只有房主');
      await expect(set(host, 1, 'easy')).rejects.toThrow('未找到该人机座位');

      const broadcast = new Promise<RoomState>((resolve) => peer.once('room:state', resolve));
      await set(host, 3, 'easy');
      expect(levels(await broadcast)).toEqual(['hard', 'easy']);
      const stored = appCtx.db.loadActiveRoomSnapshots().find((r) => r.code === code)!.snapshot as RoomState;
      expect(levels(stored)).toEqual(['hard', 'easy']);

      // Reload a waiting snapshot written before bot levels existed on every seat.
      delete stored.seats[3].botLevel;
      appCtx.db.saveRoomSnapshot(code, 'gems', 'waiting', stored);
      const restored = new RoomManager(appCtx.db, appCtx.io, undefined, { hardBotMembersOnly: false });
      expect(levels(restored.getRoomSummary(code, null)!)).toEqual(['hard', 'normal']);
      restored.dispose();

      await emitAsync((cb) => peer.emit('room:ready', { code, ready: true }, cb));
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      await expect(set(host, 2, 'easy')).rejects.toThrow('仅在等待阶段');
      // Play both human seats through the socket. The room timer drives both bot seats.
      const deadline = Date.now() + 8000;
      let room = summary();
      while (room.status === 'playing' && Date.now() < deadline) {
        const state = room.game as GemsState;
        const seat = gemsEngine.getCurrentTurnSeat(state)!;
        if (seat < 2) {
          const view = appCtx.roomManager.getRoomSummary(code, seat === 0 ? owner.user.id : friend.user.id)!;
          const action = gemsEngine.chooseBotAction(view.game as GemsState, seat);
          await emitAsync((cb) => (seat === 0 ? host : peer).emit('game:action', { code, action }, cb));
        } else {
          await delay(5);
        }
        room = summary();
      }
      expect(room.status).toBe('finished');
      const usedLevels = (index: number) => new Set(decisions.mock.calls
        .filter(([, seat]) => seat === index).map(([, , , level]) => level));
      expect(usedLevels(2)).toEqual(new Set(['hard']));
      expect(usedLevels(3)).toEqual(new Set(['easy']));
      await emitAsync((cb) => host.emit('room:rematch', { code }, cb));
      expect(levels(summary())).toEqual(['hard', 'easy']);
    } finally {
      decisions.mockRestore();
      host.disconnect();
      peer.disconnect();
    }
  }, 10_000);

  it('plays a 骰子街 room with bots of every level to settlement', async () => {
    const owner = await guest();
    const host = await connect(owner.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) => host.emit('room:create', { gameType: 'valley' }, cb));
      const { code } = created.room;
      expect(created.room.config).toEqual({ variant: 'standard' });
      for (const level of ['easy', 'normal', 'hard'] as BotLevel[]) {
        await emitAsync((cb) => host.emit('room:add_bot', { code, level }, cb));
      }
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      const summary = () => appCtx.roomManager.getRoomSummary(code, owner.user.id)!;
      const deadline = Date.now() + 20000;
      let room = summary();
      while (room.status === 'playing' && Date.now() < deadline) {
        const state = room.game as ValleyState;
        if (valleyEngine.getCurrentTurnSeat(state) === 0) {
          const action = valleyEngine.chooseBotAction(state, 0);
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
        } else {
          await delay(5);
        }
        room = summary();
      }
      expect(room.status).toBe('finished');
      // The winner finished all four landmarks.
      expect(room.result?.participants).toHaveLength(4);
      expect(room.result?.participants[0].stats.landmarks).toBe(4);
    } finally {
      host.disconnect();
    }
  }, 25_000);

  it('plays a 出包魔法师 room with bots of every level, never showing you your own talismans', async () => {
    const owner = await guest();
    const host = await connect(owner.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) => host.emit('room:create', { gameType: 'talisman' }, cb));
      const { code } = created.room;
      expect(created.room.config).toEqual({ helper: true });
      for (const level of ['easy', 'normal', 'hard'] as BotLevel[]) {
        await emitAsync((cb) => host.emit('room:add_bot', { code, level }, cb));
      }
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      const summary = () => appCtx.roomManager.getRoomSummary(code, owner.user.id)!;
      const deadline = Date.now() + 20000;
      let room = summary();
      while (room.status === 'playing' && Date.now() < deadline) {
        const state = room.game as TalismanState;
        // The view sent to seat 0 never contains seat 0's unseen talismans, the pile or the set-aside four.
        expect(state.deck).toEqual([]);
        expect(state.secret).toEqual([]);
        expect(state.players[0].rack.every((r) => !r || r.known || r.spell === 0)).toBe(true);
        if (talismanEngine.getCurrentTurnSeat(state) === 0) {
          const action = talismanEngine.chooseBotAction(state, 0);
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
        } else {
          await delay(5);
        }
        room = summary();
      }
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(4);
      expect(room.result?.participants[0].stats.score).toBeGreaterThanOrEqual(8);
    } finally {
      host.disconnect();
    }
  }, 25_000);

  it('plays a 风声 room with 6 seats, hiding hands and identities', async () => {
    const owner = await guest();
    const host = await connect(owner.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) => host.emit('room:create', { gameType: 'fengsheng' }, cb));
      const { code } = created.room;
      expect(created.room.maxSeats).toBe(4);
      for (const level of ['easy', 'normal', 'hard', 'normal', 'hard'] as BotLevel[]) {
        await emitAsync((cb) => host.emit('room:add_bot', { code, level }, cb));
      }
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      const summary = () => appCtx.roomManager.getRoomSummary(code, owner.user.id)!;
      const deadline = Date.now() + 25000;
      let room = summary();
      while (room.status === 'playing' && Date.now() < deadline) {
        const state = room.game as FsState;
        expect(state.deck).toEqual([]);
        for (const p of state.players.slice(1)) {
          expect(p.hand).toEqual([]);
          if (p.alive) expect(p.faction).toBeNull();
        }
        if (fengshengEngine.getCurrentTurnSeat(state) === 0) {
          const action = fengshengEngine.chooseBotAction(state, 0);
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
        } else {
          await delay(5);
        }
        room = summary();
      }
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(6);
    } finally {
      host.disconnect();
    }
  }, 30_000);

  it('plays a 超级幸运盒子 room where everyone acts at once', async () => {
    const owner = await guest();
    const host = await connect(owner.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) => host.emit('room:create', { gameType: 'luckybox' }, cb));
      const { code } = created.room;
      expect(created.room.maxSeats).toBe(4);
      await emitAsync((cb) => host.emit('room:set_seats', { code, count: 13 }, cb)).then(
        () => expect.unreachable(),
        (e: Error) => expect(e.message).toBe('最多 12 个座位'),
      );
      await emitAsync((cb) => host.emit('room:set_seats', { code, count: 6 }, cb));
      expect(appCtx.roomManager.getRoomSummary(code, owner.user.id)!.maxSeats).toBe(6);
      await emitAsync((cb) => host.emit('room:set_seats', { code, count: 3 }, cb));
      for (const level of ['easy', 'normal', 'hard'] as BotLevel[]) {
        await emitAsync((cb) => host.emit('room:add_bot', { code, level }, cb));
      }
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      const summary = () => appCtx.roomManager.getRoomSummary(code, owner.user.id)!;
      const deadline = Date.now() + 25000;
      let room = summary();
      while (room.status === 'playing' && Date.now() < deadline) {
        const state = room.game as LbState;
        expect(state.numberDeck).toEqual([]);
        for (const p of state.players.slice(1)) expect(p.offer.every((id) => id === -1)).toBe(true);
        if (luckyboxEngine.getActiveSeats!(state).includes(0)) {
          const action = luckyboxEngine.chooseBotAction(state, 0);
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
        } else {
          await delay(5);
        }
        room = summary();
      }
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(4);
    } finally {
      host.disconnect();
    }
  }, 30_000);

  it.each(STORY_IDS)('plays %s through a reconnect, private choices, spectator and settlement', async (gameType) => {
    const owner = await guest(), observer = await guest();
    let host = await connect(owner.token);
    const audience = await connect(observer.token);
    try {
      const { room: created } = await emitAsync<{room: RoomState}>((cb) => host.emit('room:create', { gameType }, cb));
      const { code } = created;
      const size = Math.min(4, STORY_LIBRARY[gameType].listing.maxPlayers);
      const sync = async (s: ClientSocket) => (await emitAsync<{room: RoomState}>((cb) =>
        s.emit('room:sync', { code }, cb))).room as RoomState<StoryView>;
      await emitAsync((cb) => host.emit('room:update_config', { code, config: { mode: 'challenge' } }, cb));
      for (let i = 1; i < size; i++) await emitAsync((cb) => host.emit('room:add_bot', { code, level: i === 2 ? 'hard' : 'normal' }, cb));
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      const watched = await emitAsync<{ room: RoomState; role: string }>((cb) => audience.emit('room:join', { code }, cb));
      expect(watched.role).toBe('spectator');
      const initial = (await sync(host)).game!;
      expect(initial.challenge).toBe(true);
      expect(initial.me).toBe(0);
      host.disconnect();
      host = await connect(owner.token);
      await emitAsync((cb) => host.emit('room:join', { code }, cb));
      let room = await sync(host);
      let moved = 0;
      for (let spin = 0; room.status === 'playing' && spin < 600; spin++) {
        const v = room.game!;
        expect(v.me).toBe(0);
        if (v.choices.length) {
          const observerView = (await sync(audience)).game!;
          expect(observerView).toMatchObject({ id: gameType, me: null, choices: [], picked: null });
          expect(observerView).not.toHaveProperty('answers');
          expect(observerView).not.toHaveProperty('data');
          const action = { type: 'decide', step: v.step, key: v.choices[0].key };
          if (!moved) {
            await expect(emitAsync((cb) => audience.emit('game:action', { code, action }, cb))).rejects.toThrow();
            await expect(emitAsync((cb) => host.emit('game:action', { code, action: { ...action, step: 99 } }, cb))).rejects.toThrow();
          }
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
          moved++;
        } else await delay(8);
        room = await sync(host);
      }
      expect(moved).toBeGreaterThan(0);
      expect(room.status).toBe('finished');
      expect(room.game?.ending?.text).toBeTruthy();
      expect(room.result?.participants).toHaveLength(size);
      expect((await sync(audience)).game?.ending).toEqual(room.game?.ending);
      const response = await appCtx.fastify.inject({ url: '/api/profile/stats', headers: { authorization: 'Bearer ' + owner.token } });
      expect(response.json().stats.byGame[gameType].matches).toBe(1);
      await emitAsync((cb) => host.emit('room:rematch', { code }, cb));
      expect((await sync(host)).status).toBe('waiting');
    } finally { host.disconnect(); audience.disconnect(); }
  }, 20_000);

  it('plays 车票之旅 over sockets, with private player and spectator projections through settlement', async () => {
    const owner = await guest(), observer = await guest();
    const host = await connect(owner.token), spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>(cb => host.emit('room:create', { gameType: 'railway' }, cb));
      const { code } = created.room;
      await emitAsync(cb => host.emit('room:add_bot', { code, level:'hard' }, cb));
      await emitAsync(cb => host.emit('room:start', { code }, cb));
      const joined = await emitAsync<{ room:RoomState; role:string }>(cb => spectator.emit('room:join', { code }, cb));
      expect(joined.role).toBe('spectator');
      const sync = async (socket:ClientSocket) => (await emitAsync<{ room:RoomState }>(cb =>
        socket.emit('room:sync', { code }, cb))).room as RoomState<RailwayView>;
      let room = await sync(host);
      expect(room.game!.offer).toHaveLength(3);
      let testedOffer = false;
      while (room.status === 'playing') {
        const view = room.game!;
        expect(view.viewer).toBe(0);
        expect(view.hand).not.toBeNull();
        expect(view.players[1]).not.toHaveProperty('tickets');
        expect(view.players.every(p => !('hand' in p) && !('offer' in p))).toBe(true);
        expect(view.players[1].handCount).toBeGreaterThanOrEqual(0);
        for (const key of ['deck','discard','ticketDeck']) expect(view).not.toHaveProperty(key);
        if (view.active === 0) {
          let action = railBot(view,'hard');
          if (!testedOffer && view.phase === 'turn') action = { type:'tickets' };
          if (view.phase === 'choose') {
            expect(view.offer).toHaveLength(3);
            testedOffer = true;
          }
          const other = (await sync(spectator)).game!;
          expect(other.viewer).toBeNull();
          expect(other.hand).toBeNull();
          expect(other.offer).toEqual([]);
          expect(other.players.every(p => !('tickets' in p))).toBe(true);
          expect(other).not.toHaveProperty('ticketDeck');
          await emitAsync(cb => host.emit('game:action', { code, action }, cb));
        } else {
          expect(view.offer).toEqual([]);
          await delay(10);
        }
        room = await sync(host);
      }
      expect(testedOffer).toBe(true);
      expect(room.result?.participants).toHaveLength(2);
      expect(room.game!.endReason).toBe('trains');
      const final = (await sync(spectator)).game!;
      expect(final.players.every(p => p.tickets?.length === p.ticketCount)).toBe(true);
      expect(final.hand).toBeNull();
    } finally {
      host.disconnect(); spectator.disconnect();
    }
  }, 25_000);

  it('plays 谁是牛头王 over sockets with simultaneous hidden choices', async () => {
    const owner = await guest(), observer = await guest();
    const host = await connect(owner.token), spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>(cb => host.emit('room:create', { gameType: 'sixth' }, cb));
      const { code } = created.room;
      await emitAsync(cb => host.emit('room:add_bot', { code, level:'easy' }, cb));
      await emitAsync(cb => host.emit('room:add_bot', { code, level:'hard' }, cb));
      await emitAsync(cb => host.emit('room:start', { code }, cb));
      await emitAsync(cb => spectator.emit('room:join', { code }, cb));
      const sync = async (socket:ClientSocket) => (await emitAsync<{ room:RoomState }>(cb =>
        socket.emit('room:sync', { code }, cb))).room as RoomState<SixView>;
      let room = await sync(host);
      let plays = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect(view.viewer).toBe(0);
        expect(view.players.every(p => !('hand' in p) && !('chosen' in p))).toBe(true);
        const other = (await sync(spectator)).game!;
        expect(other.hand).toBeNull();
        expect(other.chosen).toBeNull();
        const mine = (view.phase === 'select' && view.chosen === null) || (view.phase === 'pick' && view.pickSeat === 0);
        if (mine) {
          await emitAsync(cb => host.emit('game:action', { code, action: sixBot(view, 'normal') }, cb));
          plays++;
        } else await delay(5);
        room = await sync(host);
      }
      expect(plays).toBeGreaterThanOrEqual(10);
      expect(room.result?.participants).toHaveLength(3);
      const final = room.game!;
      expect(final.phase).toBe('finished');
      expect(Math.max(...final.players.map(p => p.score))).toBeGreaterThanOrEqual(66);
      expect(room.result!.participants[0].score).toBe(Math.min(...final.players.map(p => p.score)));
    } finally {
      host.disconnect(); spectator.disconnect();
    }
  }, 30_000);

  it('plays a whole UNO game with two bots, keeping hands and draws private', async () => {
    const owner = await guest(), observer = await guest();
    const host = await connect(owner.token), spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>(cb => host.emit('room:create', { gameType: 'lastcard' }, cb));
      const { code } = created.room;
      await emitAsync(cb => host.emit('room:add_bot', { code, level:'easy' }, cb));
      await emitAsync(cb => host.emit('room:add_bot', { code, level:'hard' }, cb));
      await emitAsync(cb => host.emit('room:start', { code }, cb));
      await emitAsync(cb => spectator.emit('room:join', { code }, cb));
      const sync = async (socket:ClientSocket) => (await emitAsync<{ room:RoomState }>(cb =>
        socket.emit('room:sync', { code }, cb))).room as RoomState<LcView>;
      let room = await sync(host);
      let acts = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect(view.viewer).toBe(0);
        expect('deck' in view).toBe(false);
        expect(view.players.every(p => p.hand === null)).toBe(true);
        expect(view.events.every(e => e.kind !== 'draw' || e.seat === 0 || e.cards === undefined)).toBe(true);
        const other = (await sync(spectator)).game!;
        if (other.phase !== 'finished') {
          expect(other.hand).toBeNull();
          expect(other.events.every(e => e.kind !== 'draw' || e.cards === undefined)).toBe(true);
        }
        const action = lcBot(view, 'normal', Math.random);
        if (action) {
          await emitAsync(cb => host.emit('game:action', { code, action }, cb));
          acts++;
        } else await delay(3);
        room = await sync(host);
      }
      expect(acts).toBeGreaterThanOrEqual(3);
      expect(room.result?.participants).toHaveLength(3);
      const final = room.game!;
      expect(final.phase).toBe('finished');
      expect(final.players.find(p => p.seatIndex === final.winner)!.handCount).toBe(0);
      expect(room.result!.participants[0].seatIndex).toBe(final.winner);
    } finally {
      host.disconnect(); spectator.disconnect();
    }
  }, 30_000);

  it('plays a whole 卡坦岛 game with two bots, keeping hands and cards private', async () => {
    const owner = await guest(), observer = await guest();
    const host = await connect(owner.token), spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>(cb => host.emit('room:create', { gameType: 'isle' }, cb));
      const { code } = created.room;
      await emitAsync(cb => host.emit('room:add_bot', { code, level:'normal' }, cb));
      await emitAsync(cb => host.emit('room:add_bot', { code, level:'hard' }, cb));
      await emitAsync(cb => host.emit('room:start', { code }, cb));
      await emitAsync(cb => spectator.emit('room:join', { code }, cb));
      const sync = async (socket:ClientSocket) => (await emitAsync<{ room:RoomState }>(cb =>
        socket.emit('room:sync', { code }, cb))).room as RoomState<IsleView>;
      let room = await sync(host);
      let acts = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect(view.viewer).toBe(0);
        expect(view.players.every(p => !('hand' in p) && !('dev' in p))).toBe(true);
        expect('devDeck' in view).toBe(false);
        const other = (await sync(spectator)).game!;
        expect(other.hand).toBeNull();
        expect(other.dev).toBeNull();
        expect(other.events.every(e => e.kind !== 'steal' || e.res === null)).toBe(true);
        const action = isleBot(view, 'normal', Math.random);
        if (action) {
          try {
            await emitAsync(cb => host.emit('game:action', { code, action }, cb));
            acts++;
          } catch {
            // a bot moved first; look again
          }
        } else await delay(3);
        room = await sync(host);
      }
      expect(acts).toBeGreaterThanOrEqual(10);
      expect(room.result?.participants).toHaveLength(3);
      const final = room.game!;
      expect(final.phase).toBe('finished');
      expect(final.players.find(p => p.seatIndex === final.winner)!.finalPoints).toBeGreaterThanOrEqual(10);
    } finally {
      host.disconnect(); spectator.disconnect();
    }
  }, 90_000);

  it('plays a whole 阿瓦隆 game with bots and lady of the lake, keeping identities & votes secret', async () => {
    const owner = await guest(), observer = await guest();
    const host = await connect(owner.token), spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>(cb =>
        host.emit('room:create', { gameType: 'avalon', config: { preset: 'standard', ladyOfLake: true } }, cb),
      );
      const { code } = created.room;
      // Default seats for Avalon is 5; add 4 bots across all 3 levels (and test adding a 6th seat)
      await emitAsync(cb => host.emit('room:add_bot', { code, level: 'easy' }, cb));
      await emitAsync(cb => host.emit('room:add_bot', { code, level: 'normal' }, cb));
      await emitAsync(cb => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync(cb => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync(cb => host.emit('room:add_bot', { code, level: 'normal' }, cb));
      await emitAsync(cb => host.emit('room:start', { code }, cb));
      const joined = await emitAsync<{ room: RoomState; role: string }>(cb => spectator.emit('room:join', { code }, cb));
      expect(joined.role).toBe('spectator');

      const sync = async (socket: ClientSocket) =>
        (await emitAsync<{ room: RoomState }>(cb => socket.emit('room:sync', { code }, cb))).room as RoomState<AvView>;

      let room = await sync(host);
      let acts = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect(view.viewer).toBe(0);
        expect(view.myVision).not.toBeNull();
        expect(view.players.every(p => p.role === null && p.faction === null)).toBe(true);
        expect('votes' in view).toBe(false);
        expect('questPlays' in view).toBe(false);

        const other = (await sync(spectator)).game!;
        expect(other.viewer).toBeNull();
        expect(other.myVision).toBeNull();
        expect(other.myVote).toBeNull();
        expect(other.myQuest).toBeNull();
        // Bots may finish the game between the two syncs; identities are public from then on.
        if (other.phase !== 'finished') {
          expect(other.players.every(p => p.role === null && p.faction === null)).toBe(true);
          expect(other.ladyChecks.every(c => c.faction === null)).toBe(true);
        }

        const action = avBot(view, 'hard', Math.random);
        if (action) {
          try {
            await emitAsync(cb => host.emit('game:action', { code, action }, cb));
            acts += 1;
          } catch {
            // state moved while acting; sync again
          }
        } else {
          await delay(5);
        }
        room = await sync(host);
      }

      expect(acts).toBeGreaterThanOrEqual(3);
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(6);
      const finalSpec = (await sync(spectator)).game!;
      expect(finalSpec.phase).toBe('finished');
      expect(finalSpec.winner === 'good' || finalSpec.winner === 'evil').toBe(true);
      // All identities are revealed after game end
      expect(finalSpec.players.every(p => p.role !== null && p.faction !== null)).toBe(true);
    } finally {
      host.disconnect(); spectator.disconnect();
    }
  }, 45_000);

  it('plays a whole 富饶之城 game with 3 bots through settlement, keeping hands & draft secret', async () => {
    const owner = await guest(), observer = await guest();
    const host = await connect(owner.token), spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>(cb =>
        host.emit('room:create', { gameType: 'citadels', config: { targetDistricts: 7 } }, cb),
      );
      const { code } = created.room;
      await emitAsync(cb => host.emit('room:add_bot', { code, level: 'easy' }, cb));
      await emitAsync(cb => host.emit('room:add_bot', { code, level: 'normal' }, cb));
      await emitAsync(cb => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync(cb => host.emit('room:start', { code }, cb));
      const joined = await emitAsync<{ room: RoomState; role: string }>(cb => spectator.emit('room:join', { code }, cb));
      expect(joined.role).toBe('spectator');

      const sync = async (socket: ClientSocket) =>
        (await emitAsync<{ room: RoomState }>(cb => socket.emit('room:sync', { code }, cb))).room as RoomState<CitView>;

      let room = await sync(host);
      let acts = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect(view.viewer).toBe(0);
        expect(view.myHand).not.toBeNull();
        expect('deck' in view).toBe(false);
        expect(view.players.every(p => !('hand' in p) && !('characters' in p))).toBe(true);

        const other = (await sync(spectator)).game!;
        expect(other.viewer).toBeNull();
        expect(other.myHand).toBeNull();
        expect(other.myCharacters).toBeNull();
        if (other.draft) expect(other.draft.myPool).toBeNull();
        if (other.turn) expect(other.turn.drawOffer).toBeNull();

        const action = citBot(view, 'hard', Math.random);
        if (action) {
          try {
            await emitAsync(cb => host.emit('game:action', { code, action }, cb));
            acts += 1;
          } catch {
            // state moved while acting
          }
        } else {
          await delay(5);
        }
        room = await sync(host);
      }

      expect(acts).toBeGreaterThanOrEqual(8);
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(4);
      expect(room.game!.scores).toHaveLength(4);
    } finally {
      host.disconnect(); spectator.disconnect();
    }
  }, 60_000);

  it('runs Ark Nova room creation, opening draft, hidden-info masking, and turn round-trip', async () => {
    const gHost = await guest();
    const gSpec = await guest();
    const host = await connect(gHost.token);
    const spectator = await connect(gSpec.token);
    try {
      const { room: created } = await emitAsync<{ room: RoomState }>(cb =>
        host.emit('room:create', { gameType: 'arknova' }, cb),
      );
      const code = created.code;
      await emitAsync(cb => host.emit('room:set_seats', { code, count: 2 }, cb));
      await emitAsync(cb => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync(cb => host.emit('room:start', { code }, cb));

      const joined = await emitAsync<{ room: RoomState; role: 'player' | 'spectator' }>(cb =>
        spectator.emit('room:join', { code }, cb),
      );
      expect(joined.role).toBe('spectator');
      const specView = joined.room.game as ArkView;
      expect(specView.myHand).toEqual([]);
      expect(specView.myFinalCards).toEqual([]);
      expect(specView.players[0].handCount).toBe(8);
      expect(specView.players[1].revealedFinalCards).toBeUndefined();

      const hostSync = async () =>
        (await emitAsync<{ room: RoomState; role: 'player' | 'spectator' }>(cb => host.emit('room:sync', { code }, cb))).room;
      let room = await hostSync();
      const hostGame = () => room.game as ArkView;
      expect(hostGame().phase).toBe('opening_draft');
      expect(hostGame().myHand).toHaveLength(8);
      expect(hostGame().myFinalCards).toHaveLength(2);

      // Submit host's 4 opening cards
      await emitAsync(cb =>
        host.emit('game:action', { code, action: { type: 'keep_opening', cards: hostGame().myHand.slice(0, 4) } }, cb),
      );

      // Wait briefly for bot to finish its simultaneous opening draft if it hasn't yet
      for (let i = 0; i < 40; i++) {
        room = await hostSync();
        if (hostGame().phase === 'playing') break;
        await delay(20);
      }
      expect(hostGame().phase).toBe('playing');
      expect(hostGame().myHand).toHaveLength(4);
      expect(hostGame().currentSeat).toBe(0);

      // Host executes Sponsors -> Break & Take Money (always legal at slot 5)
      await emitAsync(cb =>
        host.emit('game:action', { code, action: { type: 'play_action', action: 'sponsors', xTokens: 0 } }, cb),
      );
      await emitAsync(cb =>
        host.emit('game:action', { code, action: { type: 'sponsors_break' } }, cb),
      );

      room = await hostSync();
      expect(hostGame().players[0].money).toBe(30);
      expect(hostGame().breakPos).toBe(5);
    } finally {
      host.disconnect();
      spectator.disconnect();
    }
  }, 30_000);

  it('plays a whole 印加宝藏 game with bots, keeping deck, choices, and hidden banks private', async () => {
    const owner = await guest();
    const observer = await guest();
    const host = await connect(owner.token);
    const spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) =>
        host.emit('room:create', { gameType: 'greed', config: { rounds: 3, hideBank: true } }, cb),
      );
      const { code } = created.room;
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'easy' }, cb));
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'normal' }, cb));
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      await emitAsync((cb) => spectator.emit('room:join', { code }, cb));

      const sync = async (socket: ClientSocket) =>
        (await emitAsync<{ room: RoomState }>((cb) => socket.emit('room:sync', { code }, cb)))
          .room as RoomState<GreedView>;

      let room = await sync(host);
      let acts = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect(view.viewer).toBe(0);
        expect('deck' in view).toBe(false);
        expect(view.players.every((p) => !('choice' in p))).toBe(true);
        expect(view.players[0].bank).not.toBeNull();
        expect(view.players.slice(1).every((p) => p.bank === null)).toBe(true);

        const specView = (await sync(spectator)).game!;
        if (specView.phase !== 'finished') {
          expect(specView.viewer).toBeNull();
          expect(specView.myChoice).toBeNull();
          expect(specView.players.every((p) => p.bank === null)).toBe(true);
        }

        const action = greedBot(view, 'normal', Math.random);
        if (action) {
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
          acts += 1;
        } else {
          await delay(4);
        }
        room = await sync(host);
      }

      expect(acts).toBeGreaterThanOrEqual(3);
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(4);
      const finalSpec = (await sync(spectator)).game!;
      expect(finalSpec.phase).toBe('finished');
      expect(finalSpec.players.every((p) => p.bank !== null)).toBe(true);
    } finally {
      host.disconnect();
      spectator.disconnect();
    }
  }, 30_000);

  it('plays a whole 行动代号 game with bots, keeping unrevealed key card private from operatives and spectators', async () => {
    const owner = await guest();
    const observer = await guest();
    const host = await connect(owner.token);
    const spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) =>
        host.emit('room:create', { gameType: 'codenames', config: { hostRole: 'operative' } }, cb),
      );
      const { code } = created.room;
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'normal' }, cb));
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      await emitAsync((cb) => spectator.emit('room:join', { code }, cb));

      const sync = async (socket: ClientSocket) =>
        (await emitAsync<{ room: RoomState }>((cb) => socket.emit('room:sync', { code }, cb)))
          .room as RoomState<CnView>;

      let room = await sync(host);
      let acts = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect(view.viewer).toBe(0);
        expect(view.myRole).toBe('operative');
        expect(view.cards.filter((c) => !c.revealed).every((c) => c.role === null)).toBe(true);

        const specView = (await sync(spectator)).game!;
        if (specView.phase !== 'finished') {
          expect(specView.viewer).toBeNull();
          expect(specView.cards.filter((c) => !c.revealed).every((c) => c.role === null)).toBe(true);
        }

        const action = cnBot(view, 'normal', Math.random);
        if (action) {
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
          acts += 1;
        } else {
          await delay(4);
        }
        room = await sync(host);
      }

      expect(acts).toBeGreaterThanOrEqual(1);
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(4);
      const finalSpec = (await sync(spectator)).game!;
      expect(finalSpec.phase).toBe('finished');
      expect(finalSpec.cards.every((c) => c.role !== null)).toBe(true);
      expect(room.result!.participants.filter((p) => p.rank === 1)).toHaveLength(2);
      expect(room.result!.participants.filter((p) => p.rank === 2)).toHaveLength(2);
    } finally {
      host.disconnect();
      spectator.disconnect();
    }
  }, 30_000);

  it('restores an old waiting 大富翁 room with the 28-tile starting configuration', async () => {
    const owner = await guest();
    const host = await connect(owner.token);
    try {
      const { room } = await emitAsync<{ room: RoomState }>(cb => host.emit('room:create', { gameType: 'monopoly' }, cb));
      expect(room.config).toMatchObject({ mapId: 'nanjing', fastRounds: 35 });
      const record = appCtx.db.loadActiveRoomSnapshots().find(r => r.code === room.code)!.snapshot as RoomState;
      record.config = { mode: 'fast30', startingCash: 2000 };
      appCtx.db.saveRoomSnapshot(room.code, 'monopoly', 'waiting', record);
      const restored = new RoomManager(appCtx.db, appCtx.io);
      try {
        expect(restored.getRoomSummary(room.code, owner.user.id)?.config).toMatchObject({
          mapId: 'quick28', fastRounds: 30, freeParkingPot: false, startingCash: 2000,
        });
      } finally {
        restored.dispose();
      }
    } finally {
      host.disconnect();
    }
  });

  it.each(['nanjing', 'classic40', 'quick28'])('plays a whole 大富翁 %s match with bots, keeping card decks hidden', async (mapId) => {
    const owner = await guest();
    const observer = await guest();
    const host = await connect(owner.token);
    const spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) =>
        host.emit('room:create', { gameType: 'monopoly', config: { mapId, mode: 'fast30', startingCash: 1500 } }, cb),
      );
      const { code } = created.room;
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'easy' }, cb));
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      await emitAsync((cb) => spectator.emit('room:join', { code }, cb));

      const sync = async (socket: ClientSocket) =>
        (await emitAsync<{ room: RoomState }>((cb) => socket.emit('room:sync', { code }, cb)))
          .room as RoomState<MonoView>;

      let room = await sync(host);
      expect(room.game?.mapId).toBe(mapId);
      expect(room.game?.tiles).toHaveLength(monoGetMap(mapId).nodes.length);
      const observed = await sync(spectator);
      expect(observed.game?.viewer).toBeNull();
      expect(observed.game).not.toHaveProperty('chanceDeck');
      let acts = 0;
      let routeChoices = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect(view.viewer).toBe(0);
        expect('chanceDeck' in view).toBe(false);
        expect('fateDeck' in view).toBe(false);

        const action = monoBot(view, 'normal', Math.random);
        if (action) {
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
          acts += 1;
          if (action.type === 'choose_route') routeChoices++;
        } else {
          await delay(4);
        }
        room = await sync(host);
      }

      if (mapId === 'nanjing') expect(routeChoices).toBeGreaterThan(0);
      expect(acts).toBeGreaterThanOrEqual(10);
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(3);
    } finally {
      host.disconnect();
      spectator.disconnect();
    }
  }, 30_000);

  it('plays a whole 花砖物语 match with bots, keeping tile bag private from players and spectators', async () => {
    const owner = await guest();
    const observer = await guest();
    const host = await connect(owner.token);
    const spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) =>
        host.emit('room:create', { gameType: 'mosaic', config: { wallPreset: 'classic' } }, cb),
      );
      const { code } = created.room;
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'easy' }, cb));
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      await emitAsync((cb) => spectator.emit('room:join', { code }, cb));

      const sync = async (socket: ClientSocket) =>
        (await emitAsync<{ room: RoomState }>((cb) => socket.emit('room:sync', { code }, cb)))
          .room as RoomState<MosaicView>;

      let room = await sync(host);
      let acts = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect(view.viewer).toBe(0);
        expect('bag' in view).toBe(false);

        const specView = (await sync(spectator)).game!;
        expect('bag' in specView).toBe(false);

        const action = view.currentSeat === 0 ? mosaicBot(view, 'normal', Math.random) : null;
        if (action) {
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
          acts += 1;
        } else {
          await delay(4);
        }
        room = await sync(host);
      }

      expect(acts).toBeGreaterThanOrEqual(8);
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(3);
    } finally {
      host.disconnect();
      spectator.disconnect();
    }
  }, 30_000);

  it('plays a whole 七大奇迹：对决 match with a bot, keeping face-down cards and reserve tokens hidden', async () => {
    const owner = await guest();
    const observer = await guest();
    const host = await connect(owner.token);
    const spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) =>
        host.emit('room:create', { gameType: 'duel', config: { wonderDraft: 'snake' } }, cb),
      );
      const { code } = created.room;
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      await emitAsync((cb) => spectator.emit('room:join', { code }, cb));

      const sync = async (socket: ClientSocket) =>
        (await emitAsync<{ room: RoomState }>((cb) => socket.emit('room:sync', { code }, cb)))
          .room as RoomState<DuelView>;

      let room = await sync(host);
      let acts = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect(view.viewer).toBe(0);
        expect('ageDecks' in view).toBe(false);
        expect('reserveTokens' in view).toBe(false);
        for (const node of view.pyramid) {
          if (!node.faceUp && !node.taken) expect(node.cardId).toBeNull();
        }

        const specView = (await sync(spectator)).game!;
        expect('ageDecks' in specView).toBe(false);
        expect('reserveTokens' in specView).toBe(false);
        for (const node of specView.pyramid) {
          if (!node.faceUp && !node.taken) expect(node.cardId).toBeNull();
        }

        const action = view.currentSeat === 0 ? duelBot(view, 'normal', Math.random) : null;
        if (action) {
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
          acts += 1;
        } else {
          await delay(4);
        }
        room = await sync(host);
      }

      expect(acts).toBeGreaterThanOrEqual(8);
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(2);
    } finally {
      host.disconnect();
      spectator.disconnect();
    }
  }, 30_000);

  it('plays a whole 工业革命：伯明翰 quick match with a bot, keeping drawDeck and opponent hands hidden', async () => {
    const owner = await guest();
    const observer = await guest();
    const host = await connect(owner.token);
    const spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) =>
        host.emit('room:create', { gameType: 'foundry', config: { mode: 'quick' } }, cb),
      );
      const { code } = created.room;
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      await emitAsync((cb) => spectator.emit('room:join', { code }, cb));

      const sync = async (socket: ClientSocket) =>
        (await emitAsync<{ room: RoomState }>((cb) => socket.emit('room:sync', { code }, cb)))
          .room as RoomState<FoundryView>;

      let room = await sync(host);
      let acts = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect('drawDeck' in view).toBe(false);
        expect('hand' in view.players[1]).toBe(false);

        const specView = (await sync(spectator)).game!;
        expect('drawDeck' in specView).toBe(false);
        expect(specView.myHand).toEqual([]);

        if (view.currentSeat === 0) {
          const fakeState = {
            ...view,
            drawDeck: [],
            players: view.players.map((p, idx) => ({
              ...p,
              hand: idx === 0 ? view.myHand : [],
              discards: idx === 0 ? view.myDiscards : [],
            })),
          } as unknown as Parameters<typeof chooseFoundryBotAction>[0];
          const action = chooseFoundryBotAction(fakeState, 0, Math.random, 'normal') ?? { type: 'pass' as const, cardIndex: 0 };
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
          acts += 1;
        } else {
          await delay(5);
        }
        room = await sync(host);
      }

      expect(acts).toBeGreaterThanOrEqual(8);
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(2);
    } finally {
      host.disconnect();
      spectator.disconnect();
    }
  }, 30_000);

  it('plays a whole 德州扑克 match with bots, keeping deck and unrevealed opponent hole cards hidden', async () => {
    const owner = await guest();
    const observer = await guest();
    const host = await connect(owner.token);
    const spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) =>
        host.emit('room:create', { gameType: 'holdem', config: { mode: 'hands', handLimit: 8, startingChips: 500, smallBlind: 10 } }, cb),
      );
      const { code } = created.room;
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'easy' }, cb));
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      await emitAsync((cb) => spectator.emit('room:join', { code }, cb));

      const sync = async (socket: ClientSocket) =>
        (await emitAsync<{ room: RoomState }>((cb) => socket.emit('room:sync', { code }, cb)))
          .room as RoomState<HoldemView>;

      let room = await sync(host);
      let acts = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect('deck' in view).toBe(false);
        for (const p of view.players) {
          if (p.seatIndex !== 0 && !p.revealed) expect(p.hole).toBeNull();
        }
        const specView = (await sync(spectator)).game!;
        expect('deck' in specView).toBe(false);
        for (const p of specView.players) {
          if (!p.revealed) expect(p.hole).toBeNull();
        }

        if (view.phase === 'hand_over' && !view.players[0].eliminated && !view.readyNext.includes(0)) {
          await emitAsync((cb) => host.emit('game:action', { code, action: { type: 'next_hand' } }, cb));
          acts += 1;
        } else if (view.phase === 'playing' && view.currentSeat === 0) {
          const b = getHoldemActionBounds(view, 0);
          const action = b.canCheck ? { type: 'check' } : b.canCall ? { type: 'call' } : { type: 'fold' };
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
          acts += 1;
        } else {
          await delay(5);
        }
        room = await sync(host);
      }

      expect(acts).toBeGreaterThanOrEqual(8);
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(3);
      expect(room.result?.participants.reduce((s, p) => s + p.score, 0)).toBe(1500);
    } finally {
      host.disconnect();
      spectator.disconnect();
    }
  }, 30_000);

  it('plays a whole 干瞪眼 match with bots, keeping drawPile and opponent hands hidden during play', async () => {
    const owner = await guest();
    const observer = await guest();
    const host = await connect(owner.token);
    const spectator = await connect(observer.token);
    try {
      const created = await emitAsync<{ room: RoomState }>((cb) =>
        host.emit('room:create', { gameType: 'dengyan', config: { totalRounds: 3, maxMultiplier: 16 } }, cb),
      );
      const { code } = created.room;
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'hard' }, cb));
      await emitAsync((cb) => host.emit('room:add_bot', { code, level: 'normal' }, cb));
      await emitAsync((cb) => host.emit('room:start', { code }, cb));
      await emitAsync((cb) => spectator.emit('room:join', { code }, cb));

      const sync = async (socket: ClientSocket) =>
        (await emitAsync<{ room: RoomState }>((cb) => socket.emit('room:sync', { code }, cb)))
          .room as RoomState<DengyanView>;

      let room = await sync(host);
      let acts = 0;
      while (room.status === 'playing') {
        const view = room.game!;
        expect('drawPile' in view).toBe(false);
        if (view.phase === 'playing') {
          expect(view.players.every((p) => p.revealedHand === null)).toBe(true);
        }
        const specView = (await sync(spectator)).game!;
        expect('drawPile' in specView).toBe(false);
        expect(specView.myHand).toEqual([]);

        if (view.phase === 'round_over' && !view.readyNext.includes(0)) {
          await emitAsync((cb) => host.emit('game:action', { code, action: { type: 'next_round' } }, cb));
          acts += 1;
        } else if (view.phase === 'playing' && view.currentSeat === 0) {
          const plays = findLegalPlays(view.myHand, view.trick?.combo ?? null);
          const action =
            plays.length > 0
              ? { type: 'play' as const, cards: plays[0].cards, rank: plays[0].combo.rank }
              : { type: 'pass' as const };
          await emitAsync((cb) => host.emit('game:action', { code, action }, cb));
          acts += 1;
        } else {
          await delay(5);
        }
        room = await sync(host);
      }

      expect(acts).toBeGreaterThanOrEqual(4);
      expect(room.status).toBe('finished');
      expect(room.result?.participants).toHaveLength(3);
      expect(room.result?.participants.reduce((s, p) => s + p.score, 0)).toBe(0);
    } finally {
      host.disconnect();
      spectator.disconnect();
    }
  }, 30_000);

  it('slows down users who keep guessing room codes', async () => {
    const g = await guest();
    const s = await connect(g.token);

    const errors: string[] = [];
    for (let i = 0; i < 14; i++) {
      try {
        await emitAsync((cb) => s.emit('room:join', { code: `ZZZZZ${i % 10}` }, cb));
      } catch (err) {
        errors.push((err as Error).message);
      }
    }
    expect(errors[0]).toBe('房间不存在或已解散');
    expect(errors[errors.length - 1]).toBe('尝试次数过多，请稍后再试');

    const res = await appCtx.fastify.inject({
      url: '/api/rooms/ABCDEF',
      headers: { Authorization: `Bearer ${g.token}` },
    });
    expect(res.statusCode).toBe(429);
    s.disconnect();
  });
});
