import { afterEach, describe, it, expect } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { createApp, type CreateAppOptions } from './index.js';
import { testSocketTransport } from './test/socketTransport.js';
import { defaultPolicy } from './db/partyStore.js';
import { awardsFor, type GameType, type PartyAction, type RoomState } from '@partygame/shared';
import { RoomManager } from './rooms/roomManager.js';

const cleanups: (() => unknown)[] = [];
afterEach(async () => {
  for (const f of cleanups.splice(0).reverse()) await f();
});
async function setup(opts: CreateAppOptions = {}) {
  const app = await createApp({ dbPath: ':memory:', limitScale: 1000, botDelayMs: 20, ...opts });
  const { baseUrl, agent } = await testSocketTransport(app.fastify);
  cleanups.push(() => app.fastify.close());
  if (agent) cleanups.push(() => agent.destroy());
  const join = async (nickname: string) => {
    const guest = app.db.createGuest(nickname);
    const s: Socket = io(baseUrl, {
      transports: ['websocket'],
      transportOptions: { websocket: { agent } },
      auth: { token: guest.token },
      reconnection: false,
      forceNew: true,
    });
    cleanups.push(() => s.close());
    await new Promise<void>((ok, fail) => {
      s.once('connect', ok);
      s.once('connect_error', fail);
    });
    const send = (evt: string, payload: unknown) => s.timeout(2000).emitWithAck(evt, payload);
    return { ...guest, send, party: (code: string, action: PartyAction) => send('room:party', { code, action }) };
  };
  const room = (code: string, id: string): RoomState => app.roomManager.getRoomSummary(code, id)!;
  return { app, join, room };
}

describe('party night', () => {
  it('keeps the same table and cumulative results through a vote, a rest and a game change', async () => {
    const { join, room, app } = await setup({ disabledGames: ['holdem'] });
    const a = await join('阿青'),
      b = await join('小米'),
      c = await join('阿白');
    const code = (await a.send('room:create', { gameType: 'ludo', gathering: true })).data.room.code;
    const view = () => room(code, a.user.id);
    expect(view().party!.picking).toBe(true);
    expect((await a.send('room:start', { code })).ok).toBe(false);
    expect((await c.party(code, { type: 'vote', game: 'gems' })).ok).toBe(false);
    for (const p of [b, c]) await p.send('room:join', { code });
    expect((await b.party(code, { type: 'switch', game: 'gems' })).ok).toBe(false);
    expect((await a.party(code, { type: 'switch', game: 'holdem' })).ok).toBe(false);
    expect((await a.party(code, { type: 'switch', game: 'gomoku' })).ok).toBe(false);
    await c.party(code, { type: 'rest' });
    await c.send('room:sync', { code });
    expect(view().spectators).toHaveLength(1);
    await b.party(code, { type: 'vote', game: 'gems' });
    await b.party(code, { type: 'vote', game: 'gomoku' });
    expect(view().party!.votes).toEqual([{ userId: b.user.id, game: 'gomoku' }]);
    await a.party(code, { type: 'switch', game: 'gomoku' });
    await b.send('room:ready', { code, ready: true });
    expect((await a.send('room:start', { code })).ok).toBe(true);
    expect((await a.party(code, { type: 'switch', game: 'gems' })).ok).toBe(false);
    expect((await b.party(code, { type: 'react', kind: 'hurry', to: a.user.id })).ok).toBe(false);
    expect((await a.party(code, { type: 'react', kind: 'poke', to: b.user.id })).ok).toBe(true);
    expect((await a.send('room:prank', { code, item: 'tomato', target: 1, free: true })).ok).toBe(true);
    expect((await b.send('game:action', { code, action: { type: 'resign' } })).ok).toBe(true);
    expect(view().party?.report).toMatchObject({ games: 1, tomatoes: 1, counts: { gomoku: 1 } });
    expect(awardsFor(view().party!.report).find((x) => x.title === '气氛担当')?.player.id).toBe(a.user.id);
    expect((await a.party(code, { type: 'pick' })).ok).toBe(true);
    expect((await c.party(code, { type: 'sit' })).ok).toBe(true);
    expect((await a.party(code, { type: 'switch', game: 'gems' })).ok).toBe(true);
    expect(view()).toMatchObject({ code, game: null, result: null, gameType: 'gems', status: 'waiting' });
    expect(view().seats.map((s) => s.ready)).toEqual([true, false, false]);
    expect(view().spectators).toHaveLength(0);
    expect(app.db.getUserStats(b.user.id).companions?.[0]).toMatchObject({ games: 1, nickname: a.user.nickname });
    expect(app.db.getUserStats(b.user.id).companions?.[0].otherWins).toBeUndefined();
    expect(app.db.parties.companions(b.user.id)[0].otherWins).toBe(1);
    expect(app.db.getUserStats(c.user.id).parties).toHaveLength(0);
    const restored = new RoomManager(app.db, app.io);
    expect(restored.getRoomSummary(code, a.user.id)?.party?.report.games).toBe(1);
    restored.dispose();
    app.db.updateProfile(a.user.id, { hideAwards: true });
    expect(awardsFor(app.db.getUserStats(b.user.id).parties![0]).some((x) => x.player.id === a.user.id)).toBe(
      false,
    );
    app.db.deleteUser(a.user.id);
    expect(JSON.stringify(app.db.getUserStats(b.user.id).parties)).not.toContain('阿青');
  });
  it('promotes an online player and drops departed seats after the host leaves the result', async () => {
    const { join, room } = await setup();
    const a = await join('小满'),
      b = await join('春分');
    const code = (await a.send('room:create', { gameType: 'gomoku' })).data.room.code;
    await b.send('room:join', { code });
    await b.send('room:ready', { code, ready: true });
    await a.send('room:start', { code });
    await a.send('game:action', { code, action: { type: 'resign' } });
    await a.send('room:leave', { code });
    expect((await b.send('room:rematch', { code })).ok).toBe(true);
    expect(room(code, b.user.id).seats).toMatchObject([{ seatIndex: 0, isHost: true, connected: true }]);
  });
  it('starts a free teaching match directly and refuses simulated drawing partners', async () => {
    const { join, app } = await setup();
    const a = await join('练习生');
    for (const gameType of ['gems', 'arknova', 'isle']) {
      const { data } = await a.send('room:create', { gameType, practice: true });
      expect(data.room.status).toBe('playing');
      expect(data.room.seats[1].botLevel).toBe('easy');
      expect(data.room.party.practice).toBe(true);
    }
    expect((await a.send('room:create', { gameType: 'draw', practice: true })).ok).toBe(false);
    expect(app.db.getDailyFriendMatchCount(a.user.id)).toBe(0);
  });
  it('streams lifetime totals and keeps a short detail list', async () => {
    const { app } = await setup();
    const u = app.db.createGuest().user;
    for (let i = 0; i < 108; i++)
      app.db.saveMatchResult('XYZABC', {
        gameType: (i < 8 ? 'gomoku' : 'ludo') as GameType,
        winnerSeatIndex: i % 2,
        finishedAt: Date.now() + i,
        durationSec: 1,
        participants: [
          {
            userId: u.id,
            nickname: u.nickname,
            avatarId: u.avatarId,
            isBot: false,
            rank: (i % 2) + 1,
            score: 0,
            seatIndex: 0,
            stats: {},
          },
        ],
      });
    const stats = app.db.getUserStats(u.id);
    expect(stats).toMatchObject({
      totalMatches: 108,
      totalWins: 54,
      winRate: 50,
      byGame: { gomoku: { matches: 8 } },
    });
    expect(stats.recentMatches).toHaveLength(20);
  });
  it('validates trial, exclusive cosmetics, shared bot access, and expiry', async () => {
    const { app, join, room } = await setup();
    const a = await join('三夏'),
      b = await join('夏至');
    const id = b.user.id;
    expect(() => app.db.tryMembership(id)).toThrow();
    expect(() => app.db.updateProfile(id, { frameId: 'moon' })).toThrow();
    expect(() => app.db.setVoicePack(id, 'host')).toThrow();
    expect(() => app.db.buyVoicePack(id, 'host')).toThrow();
    await app.db.registerUser({ username: 'summer', password: 'summer123', upgradeGuestUserId: id });
    expect(app.db.tryMembership(id).trialUsed).toBe(true);
    expect(() => app.db.tryMembership(id)).toThrow();
    app.db.updateProfile(id, { tableTheme: 'ocean', frameId: 'moon', entrance: true });
    expect(app.db.setVoicePack(id, 'host').voicePack).toBe('host');
    const code = (await a.send('room:create', { gameType: 'gems' })).data.room.code;
    await b.send('room:join', { code });
    expect(room(code, id).tableTheme).toBe('ocean');
    expect((await a.send('room:add_bot', { code, level: 'hard' })).ok).toBe(true);
    expect((await b.party(code, { type: 'theme', theme: 'twilight' })).ok).toBe(true);
    expect(room(code, id).tableTheme).toBe('twilight');
    await b.send('room:leave', { code });
    expect(room(code, id).seats[1].botLevel).toBe('normal');
    expect(room(code, id).tableTheme).toBe('classic');
  });
  it('can spend daily windows, weekly gatherings and first-party passes without charging tests', async () => {
    const { app } = await setup();
    const a = app.db.createGuest().user.id,
      b = app.db.createGuest().user.id;
    const now = Date.UTC(2026, 11, 1, 1);
    const meter = app.db.parties;
    const minutes = { ...defaultPolicy, mode: 'minutes' as const };
    expect(meter.allowance(minutes, a, [a, b], 'A', now, true)?.remaining).toBe(45);
    expect(meter.allowance(minutes, b, [b, a], 'B', now + 46 * 60000)?.remaining).toBe(0);
    expect(meter.allowance(minutes, a, [a, b], 'B', now + 86400000)?.remaining).toBe(45);
    const weekly = { ...defaultPolicy, mode: 'weekly' as const, weekly: 1 };
    meter.allowance(weekly, a, [a, b], 'A', now, true);
    expect(meter.allowance(weekly, a, [a, b], 'B', now)?.remaining).toBe(0);
    expect(meter.allowance(weekly, a, [a, b], 'A', now)?.covered).toBe(true);
    const first = { ...defaultPolicy, freeFirstParty: true };
    expect(meter.allowance(first, b, [b], 'A', now, true)?.firstParty).toBe(true);
    expect(meter.allowance(first, b, [b], 'B', now)).toBeUndefined();
  });
  it('checks existing site invites without spending them or granting a guest pass to strangers', async () => {
    const { app, api, join } = await setup({ inviteRequired: true }).then((v) => ({ ...v, api: v.app.fastify }));
    const host = await join('大暑');
    const code = (await host.send('room:create', { gameType: 'ludo' })).data.room.code;
    const invite = app.db.createInvite(1, 1).code;
    const auth = { authorization: 'Bearer ' + host.token };
    expect(
      (await api.inject({ method: 'POST', url: '/api/rooms/invite', headers: auth, payload: { code, invite } }))
        .statusCode,
    ).toBe(200);
    expect(app.db.inviteUsable(invite)).toBe(true);
    expect((await api.inject({ method: 'POST', url: '/api/auth/guest', payload: { invite } })).statusCode).toBe(
      200,
    );
    expect((await api.inject({ method: 'POST', url: '/api/auth/guest', payload: { invite } })).statusCode).toBe(
      403,
    );
  });
});

describe('party preferences, privacy and timing', () => {
  it('shares party rules only with a seated member and scopes reminders to the active player', async () => {
    const { join, room, app } = await setup({ idleMs: 90000 });
    const a = await join('青鸟'),
      b = await join('小鱼');
    const code = (await a.send('room:create', { gameType: 'gomoku' })).data.room.code;
    await b.send('room:join', { code });
    const action = { type: 'rules', rules: { target: 3, remindSeconds: 30 } } as const;
    expect((await a.party(code, action)).ok).toBe(false);
    await app.db.registerUser({ username: 'silverfish', password: 'sample_902', upgradeGuestUserId: b.user.id });
    const res = await app.fastify.inject({
      method: 'POST',
      url: '/api/account/trial',
      headers: { authorization: 'Bearer ' + b.token },
      payload: {},
    });
    expect(res.statusCode).toBe(200);
    expect((await b.party(code, action)).ok).toBe(false);
    expect((await a.party(code, action)).ok).toBe(true);
    expect(
      (await a.send('room:party', { code, action: { type: 'rules', rules: { target: -1, remindSeconds: 1 } } }))
        .ok,
    ).toBe(false);
    await b.send('room:ready', { code, ready: true });
    await a.send('room:update_config', { code, config: { first: 'seat0' } });
    expect(room(code, b.user.id).seats[1].ready).toBe(false);
    await b.send('room:ready', { code, ready: true });
    expect((await a.send('room:start', { code })).ok).toBe(true);
    const me = room(code, a.user.id);
    expect(me.myTurn).toBe(true);
    expect(me.turnClock?.reminderInMs).toBeGreaterThan(0);
    expect(me.turnClock?.idleInMs).toBeLessThanOrEqual(90000);
    expect(room(code, b.user.id).turnClock).toBeUndefined();
    expect((await a.send('game:action', { code, action: { type: 'place', idx: 112 } })).ok).toBe(true);
    expect(room(code, b.user.id).myTurn).toBe(true);
    expect(room(code, a.user.id).turnClock).toBeUndefined();
    await a.send('game:action', { code, action: { type: 'resign' } });
    await a.party(code, { type: 'switch', game: 'gems' });
    expect(room(code, a.user.id).party?.rules).toEqual(action.rules);
    expect(room(code, a.user.id).party?.companions?.[0]?.otherWins).toBe(1);
    await b.party(code, { type: 'rest' });
    expect(room(code, a.user.id).party?.rules).toBeUndefined();
    expect(room(code, a.user.id).party?.companions).toBeUndefined();
    expect(room(code, a.user.id).party?.report.deluxe).toBe(true);
  });
  it('counts a drawn board once but awards neither player a win', async () => {
    const { join, room, app } = await setup();
    const a = await join('月月'),
      b = await join('小风');
    const code = (await a.send('room:create', { gameType: 'gomoku' })).data.room.code;
    await b.send('room:join', { code });
    await a.send('room:update_config', { code, config: { first: 'seat0' } });
    await b.send('room:ready', { code, ready: true });
    await a.send('room:start', { code });
    for (const [i, idx] of [0, 5, 16, 21, 32, 37, 48, 53, 65, 70, 115, 119].entries()) {
      expect((await (i % 2 ? b : a).send('game:action', { code, action: { type: 'place', idx } })).ok).toBe(true);
    }
    expect((await a.send('game:action', { code, action: { type: 'request', kind: 'draw' } })).ok).toBe(true);
    expect((await b.send('game:action', { code, action: { type: 'respond', accept: true } })).ok).toBe(true);
    const r = room(code, a.user.id);
    expect(r.result?.winnerSeatIndex).toBe(-1);
    expect(r.party?.report.players.map((p) => p.wins)).toEqual([0, 0]);
    expect(app.db.parties.companions(a.user.id)[0]).toMatchObject({ games: 1, wins: 0, otherWins: 0 });
    expect(app.db.getUserStats(b.user.id)).toMatchObject({
      totalMatches: 1,
      totalWins: 0,
      byGame: { gomoku: { matches: 1, wins: 0 } },
    });
  });
  it('covers a full weekly gathering across game changes, and charges a new room separately', async () => {
    const { join, room } = await setup({ policy: { mode: 'weekly', weekly: 1 } });
    const a = await join('小海'),
      b = await join('海盐');
    const code = (await a.send('room:create', { gameType: 'gomoku' })).data.room.code;
    await b.send('room:join', { code });
    for (const g of ['gomoku', 'xiangqi']) {
      if (g === 'xiangqi') await a.party(code, { type: 'switch', game: g });
      await b.send('room:ready', { code, ready: true });
      expect((await a.send('room:start', { code })).ok).toBe(true);
      await a.send('game:action', { code, action: { type: 'resign' } });
      expect(room(code, a.user.id).allowance).toMatchObject({ mode: 'weekly', remaining: 0, covered: true });
    }
    const next = (await a.send('room:create', { gameType: 'gomoku' })).data.room.code;
    await b.send('room:join', { code: next });
    await b.send('room:ready', { code: next, ready: true });
    expect((await a.send('room:start', { code: next })).code).toBe('QUOTA_EXCEEDED');
  });
  it('keeps an offline vote for its owner and never exposes it as a live ballot', async () => {
    const { join, room } = await setup();
    const a = await join('山岚'),
      b = await join('星河');
    const code = (await a.send('room:create', { gameType: 'ludo', gathering: true })).data.room.code;
    await b.send('room:join', { code });
    await b.party(code, { type: 'vote', game: 'gems' });
    expect(room(code, a.user.id).party?.votes).toHaveLength(1);
    await b.send('room:create', { gameType: 'gems' });
    expect(room(code, a.user.id).party?.votes).toHaveLength(0);
    await b.send('room:join', { code });
    expect(room(code, b.user.id).party?.votes).toEqual([{ userId: b.user.id, game: 'gems' }]);
    await b.party(code, { type: 'rest' });
    await b.party(code, { type: 'sit' });
    expect(room(code, a.user.id).party?.votes).toHaveLength(0);
  });
});
