import { testSocketTransport } from './test/socketTransport.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import { afterEach, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import {
  GAME_CATALOG, STORY_ENGINES, gameSupportsBotLevels, arknovaEngine, avalonEngine, citadelsEngine, codenamesEngine, duelEngine, fengshengEngine, foundryEngine, driftEngine, gomokuEngine, xiangqiEngine, holdemEngine, dengyanEngine, drawEngine, doudizhuEngine, guandanEngine, gemsEngine, greedEngine, isleEngine,
  lastcardEngine, luckyboxEngine, ludoEngine, monopolyEngine, mosaicEngine, railwayEngine, sixthEngine, talismanEngine, valleyEngine,
  type GameEngine, type RoomSeat, type RoomState,
} from '@partygame/shared';
import { runAdmin } from './admin.js';
import { AppDatabase, DELETED_NICKNAME } from './db/database.js';
import { createApp, type CreateAppOptions } from './index.js';
import { RateLimiter } from './lib/rateLimit.js';
import { ACTION_SCHEMAS, parseAction } from './lib/actionSchemas.js';
import { cleanNickname, cleanUsername, isPlainPayload } from './lib/validate.js';

type App = Awaited<ReturnType<typeof createApp>>;
type Ack<T = any> = { ok: boolean; data?: T; error?: string; code?: string };

const ENGINES: Record<string, GameEngine<any, any, any, any>> = {
  ...STORY_ENGINES,
  arknova: arknovaEngine, avalon: avalonEngine, citadels: citadelsEngine, codenames: codenamesEngine, duel: duelEngine,
  drift: driftEngine, fengsheng: fengshengEngine, foundry: foundryEngine, gems: gemsEngine, greed: greedEngine, isle: isleEngine, lastcard: lastcardEngine,
  luckybox: luckyboxEngine, ludo: ludoEngine, monopoly: monopolyEngine, mosaic: mosaicEngine, railway: railwayEngine, sixth: sixthEngine,
  talisman: talismanEngine, valley: valleyEngine, gomoku: gomokuEngine, xiangqi: xiangqiEngine, holdem: holdemEngine, dengyan: dengyanEngine,
  draw: drawEngine,
  doudizhu: doudizhuEngine,
  guandan: guandanEngine,
};

const cleanups: Array<() => unknown> = [];
afterEach(async () => {
  for (const fn of cleanups.splice(0).reverse()) await fn();
});

async function start(options: CreateAppOptions = {}) {
  const app: App = await createApp({ dbPath: ':memory:', botDelayMs: 10, limitScale: 1000, ...options });
  const { baseUrl, agent } = await testSocketTransport(app.fastify);
  cleanups.push(() => app.fastify.close());
  if (agent) cleanups.push(() => agent.destroy());
  const api = async (url: string, body?: unknown, token?: string, headers: Record<string, string> = {}, method = 'POST') => {
    const res = await app.fastify.inject({
      url, method: body === undefined ? 'GET' : (method as 'POST'),
      headers: { ...headers, ...(token && { authorization: `Bearer ${token}` }) },
      ...(body !== undefined && { payload: body as object }),
    });
    return { status: res.statusCode, body: res.json() as any, headers: res.headers };
  };
  const guest = async () => (await api('/api/auth/guest', {})).body as { token: string; user: { id: string; nickname: string } };
  const connect = async (token: string): Promise<Socket> => {
    const s = ioClient(baseUrl, { transportOptions: { websocket: { agent } }, auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true });
    cleanups.push(() => s.close());
    await new Promise<void>((ok, no) => { s.once('connect', ok); s.once('connect_error', no); });
    return s;
  };
  const call = <T = any>(s: Socket, event: string, payload: unknown) =>
    new Promise<Ack<T>>((ok, no) => {
      const t = setTimeout(() => no(new Error(`no answer to ${event}`)), 3000);
      s.emit(event, payload, (a: Ack<T>) => { clearTimeout(t); ok(a); });
    });
  return { app, api, guest, connect, call };
}

const EVENTS = ['room:create', 'room:join', 'room:sync', 'room:leave', 'room:ready', 'room:update_config', 'room:add_bot',
  'room:set_seats', 'room:set_bot_level', 'room:remove_bot', 'room:start', 'room:rematch', 'room:party', 'game:action', 'room:emote',
  'room:treat', 'room:confetti', 'room:prank', 'game:stroke'];

describe('malformed messages', () => {
  it('survives every event with every kind of broken payload, with and without a callback', async () => {
    const { guest, connect, call } = await start();
    const s = await connect((await guest()).token);
    const { data } = await call(s, 'room:create', { gameType: 'ludo' });
    const code = (data!.room as RoomState).code;
    const junk: unknown[] = [null, 0, 'x', true, [], [1], {}, { code: null }, { code: {} }, { code: [code] }, { code, count: 'x' }, { code, config: 5 },
      { code, seatIndex: {} }, { code, level: {} }, { code, emoteId: {} }, { code, action: null }, { code, config: [] }, { gameType: 'toString' }, { gameType: '__proto__' },
      { gameType: {} }, Buffer.from('zz'), { code, action: Buffer.from('zz') }];
    for (const event of EVENTS.filter((e) => e !== 'room:leave')) {
      s.emit(event);
      s.emit(event, 'not a callback', 'x');
      s.emit(event, undefined, {}, 5);
      for (const j of junk) s.emit(event, j);
      for (const j of junk) await call(s, event, j);
    }
    s.emit('room:leave');
    s.emit('room:leave', null);
    s.emit('nonsense', { a: 1 });
    // A fresh user: the one above has used up its tries at guessing room codes
    const other = await connect((await guest()).token);
    expect((await call(other, 'room:sync', { code })).ok).toBe(true);
  });

  it('does not expose internals through prototype names', async () => {
    const { guest, connect, call } = await start();
    const s = await connect((await guest()).token);
    for (const gameType of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      expect((await call(s, 'room:create', { gameType })).error).toBe('该游戏暂未开放，敬请期待');
    }
  });

  it('answers broken HTTP bodies with 4xx', async () => {
    const { app, api } = await start();
    for (const url of ['/api/auth/guest', '/api/auth/register', '/api/auth/login', '/api/account/password', '/api/account/delete']) {
      for (const payload of [[], { username: {}, password: [] }, { username: 1, password: 2 }, { nickname: {}, avatarId: 9 }]) {
        expect((await api(url, payload)).status, url).toBeLessThan(500);
      }
      const bad = await app.fastify.inject({ url, method: 'POST', headers: { 'content-type': 'application/json' }, payload: '{bad' });
      expect(bad.statusCode).toBe(400);
      const big = await app.fastify.inject({ url, method: 'POST', payload: { nickname: 'x'.repeat(20_000) } });
      expect(big.statusCode).toBe(413);
    }
  });

  it('drops connections that send oversized messages, without harming others', async () => {
    const { guest, connect, call } = await start();
    const bad = await connect((await guest()).token);
    const good = await connect((await guest()).token);
    const gone = new Promise((ok) => bad.once('disconnect', ok));
    bad.emit('room:create', { gameType: 'ludo', config: 'x'.repeat(100_000) });
    await gone;
    expect((await call(good, 'room:create', { gameType: 'ludo' })).ok).toBe(true);
  });
});

describe('payload and name rules', () => {
  it('accepts plain game data and rejects the rest', () => {
    expect(isPlainPayload({ type: 'move', ids: [1, 2], target: null, ok: true })).toBe(true);
    for (const bad of [NaN, Infinity, 1.5, 1e12, 'x'.repeat(201), Array(500).fill(0), new Date(), () => 1, 10n, { a: Symbol('x') },
      JSON.parse('{"__proto__":{"x":1}}'), { constructor: 1 }, { a: { b: { c: { d: { e: { f: { g: 1 } } } } } } }]) {
      expect(isPlainPayload(bad), String(typeof bad)).toBe(false);
    }
  });

  it('every action bots play passes the payload check', () => {
    for (const [id, e] of Object.entries(ENGINES)) {
      let state = e.createInitialState(seatsFor(id), e.getDefaultConfig());
      for (let i = 0; i < 400; i++) {
        const next = botStep(e, state);
        if (!next) break;
        expect(isPlainPayload(JSON.parse(JSON.stringify(next.action))), `${id} ${JSON.stringify(next.action)}`).toBe(true);
        for (const legal of e.getLegalActions(state, next.seat).slice(0, 200).concat(next.action)) {
          const wire = JSON.parse(JSON.stringify(legal));
          expect(parseAction(id as any, wire), `${id} ${JSON.stringify(wire)}`).toEqual(wire);
        }
        state = next.state;
      }
      expect(isPlainPayload(e.getDefaultConfig()), id).toBe(true);
    }
  }, 60_000);

  it('cleans nicknames', () => {
    expect(cleanNickname('  小  明 ')).toBe('小 明');
    expect(cleanNickname('a‮b​c\u0000d\n')).toBe('abcd');
    expect(cleanNickname('👨‍👩‍👧一家')).toBe('👨‍👩‍👧一家');
    expect([...cleanNickname('😀'.repeat(30))]).toHaveLength(16);
    expect(cleanNickname('')).toBe('');
    expect(cleanNickname('下把一定赢')).toBe('下把一定赢');
    for (const bad of ['管理员', '官 方 客服', 'ａｄｍｉｎ', 'Admin_1', 'http://x', 'abc.com', '加V聊', 'QQ群', '13800138000', {}, 5]) {
      expect(() => cleanNickname(bad), String(bad)).toThrow();
    }
    expect(() => cleanNickname('大坏蛋', { blocked: ['坏蛋'] })).toThrow();
    expect(() => cleanUsername('Admin')).toThrow();
    expect(cleanUsername(' Alice_1 ')).toBe('alice_1');
  });
});

describe('rate limits', () => {
  it('counts per key and window, and stays bounded', () => {
    const l = new RateLimiter(2, 1000, 3);
    expect([l.hit('a', 0), l.hit('a', 1), l.hit('a', 2), l.hit('a', 1001)]).toEqual([true, true, false, true]);
    for (let i = 0; i < 50; i++) l.hit(`k${i}`, 1500);
    expect(l.size).toBeLessThanOrEqual(3);
  });

  it('limits guests, logins and registrations', async () => {
    const { api } = await start({ limitScale: 1 });
    const guests = [];
    for (let i = 0; i < 40; i++) guests.push((await api('/api/auth/guest', {})).status);
    expect(guests.filter((s) => s === 200)).toHaveLength(30);
    expect(guests.at(-1)).toBe(429);

    await api('/api/auth/register', { username: 'bob', password: 'longenough1' });
    // In parallel, so nothing slips through while hashes are being computed
    const tries = await Promise.all(Array.from({ length: 20 }, () => api('/api/auth/login', { username: 'bob', password: 'wrong-guess' })));
    expect(tries.filter((t) => t.status === 401)).toHaveLength(8);
    expect(tries.filter((t) => t.status === 429)).toHaveLength(12);
    const regs = [];
    for (let i = 0; i < 12; i++) regs.push((await api('/api/auth/register', { username: `user_${i}`, password: 'longenough1' })).status);
    expect(regs.filter((s) => s === 429).length).toBeGreaterThan(0);
  });

  it('a stranger guessing passwords does not lock the owner out', async () => {
    const { api } = await start({ limitScale: 1, trustProxy: 1 });
    await api('/api/auth/register', { username: 'bob', password: 'longenough1' }, undefined, { 'x-forwarded-for': '1.1.1.1' });
    for (let i = 0; i < 15; i++) await api('/api/auth/login', { username: 'bob', password: 'nope-nope' }, undefined, { 'x-forwarded-for': '6.6.6.6' });
    const mine = await api('/api/auth/login', { username: 'bob', password: 'longenough1' }, undefined, { 'x-forwarded-for': '1.1.1.1' });
    expect(mine.status).toBe(200);
  });

  it('cannot be dodged by forging X-Forwarded-For', async () => {
    for (const trustProxy of [0, 1]) {
      const { api } = await start({ limitScale: 1, trustProxy });
      const statuses = [];
      for (let i = 0; i < 35; i++) {
        // With one proxy, the proxy appends the real address after whatever the client claimed.
        const header = trustProxy ? `10.0.0.${i}, 7.7.7.7` : `10.0.0.${i}`;
        statuses.push((await api('/api/auth/guest', {}, undefined, { 'x-forwarded-for': header })).status);
      }
      expect(statuses.at(-1), `trustProxy ${trustProxy}`).toBe(429);
    }
  });

  it('limits rooms per host, and replaces abandoned ones', async () => {
    const { app, guest, connect, call } = await start({ limitScale: 1 });
    const s = await connect((await guest()).token);
    for (let i = 0; i < 8; i++) expect((await call(s, 'room:create', { gameType: 'ludo' })).ok).toBe(true);
    expect(app.roomManager.roomCount).toBeLessThanOrEqual(4);
    const rest = [];
    for (let i = 0; i < 20; i++) rest.push((await call(s, 'room:create', { gameType: 'ludo' })).ok);
    expect(rest.filter(Boolean).length).toBe(12);
  });

  it('limits events per connection', async () => {
    const { guest, connect, call } = await start({ limitScale: 1 });
    const s = await connect((await guest()).token);
    const acks = await Promise.all(Array.from({ length: 260 }, () => call(s, 'room:emote', { code: 'AAAAAA', emoteId: 'x' })));
    expect(acks.filter((a) => a.error?.includes('太快')).length).toBeGreaterThanOrEqual(60);
  });

  it('limits connections per user', async () => {
    const { guest, connect } = await start();
    const g = await guest();
    for (let i = 0; i < 8; i++) await connect(g.token);
    await expect(connect(g.token)).rejects.toThrow('TOO_MANY');
  });
});

describe('invites', () => {
  it('keeps strangers out, lets invited people in, and counts uses exactly', async () => {
    const { app, api, connect } = await start({ inviteRequired: true });
    expect((await api('/api/config')).body).toEqual({
      inviteRequired: true,
      disabledGames: [],
      freeDailyFriendMatches: 5,
      hardBotMembersOnly: true,
    });
    expect((await api('/api/auth/guest', {})).body.code).toBe('INVITE_REQUIRED');
    expect((await api('/api/auth/register', { username: 'bob', password: 'longenough1' })).status).toBe(403);
    expect((await api('/api/rooms/AAAAAA')).status).toBe(401);
    const { code } = app.db.createInvite(2, 30);
    for (const bad of ['AAAAAAAA', { a: 1 }, 5, ['x'], `${code}'--`.replace(code, 'ZZZZZZZZ')]) {
      expect((await api('/api/auth/guest', { invite: bad })).status).toBe(403);
    }
    const results = await Promise.all(Array.from({ length: 6 }, () => api('/api/auth/guest', { invite: code.toLowerCase() })));
    expect(results.filter((r) => r.status === 200)).toHaveLength(2);
    expect(app.db.listInvites()[0].used).toBe(2);

    const { token } = results.find((r) => r.status === 200)!.body;
    await connect(token);
    // Binding an account needs no second code; logging in elsewhere needs none either
    expect((await api('/api/auth/register', { username: 'bob', password: 'longenough1' }, token)).status).toBe(200);
    expect((await api('/api/auth/login', { username: 'bob', password: 'longenough1' })).status).toBe(200);
  });

  it('refuses expired and revoked codes, and a failed registration does not spend one', async () => {
    const { app, api } = await start({ inviteRequired: true });
    const expired = app.db.createInvite(5, -1).code;
    const revoked = app.db.createInvite(5, 30).code;
    app.db.revokeInvite(revoked);
    expect((await api('/api/auth/guest', { invite: expired })).status).toBe(403);
    expect((await api('/api/auth/guest', { invite: revoked })).status).toBe(403);
    const good = app.db.createInvite(5, null).code;
    expect((await api('/api/auth/register', { username: 'bob', password: 'short', invite: good })).status).toBe(400);
    expect((await api('/api/auth/guest', { invite: good, nickname: '管理员' })).status).toBe(400);
    expect(app.db.listInvites().find((i) => i.code === good)!.used).toBe(0);
    expect((await api('/api/auth/register', { username: 'bob', password: 'longenough1', invite: good })).status).toBe(200);
    expect(app.db.listInvites().find((i) => i.code === good)!.used).toBe(1);
  });

  it('slows down code guessing', async () => {
    const { app, api } = await start({ inviteRequired: true, limitScale: 1 });
    const { code } = app.db.createInvite(5, 30);
    for (let i = 0; i < 10; i++) await api('/api/auth/guest', { invite: `AAAAAAA${i}` });
    expect((await api('/api/auth/guest', { invite: code })).status).toBe(429);
  });
});

describe('accounts', () => {
  it('changing the password signs out other devices at once', async () => {
    const { api, connect, call } = await start();
    const a = (await api('/api/auth/register', { username: 'bob', password: 'longenough1' })).body;
    const b = (await api('/api/auth/login', { username: 'BOB', password: 'longenough1' })).body;
    const other = await connect(b.token);
    const gone = new Promise((ok) => other.once('disconnect', ok));
    expect((await api('/api/account/password', { oldPassword: 'x', newPassword: 'another-one' }, a.token)).status).toBe(400);
    expect((await api('/api/account/password', { oldPassword: 'longenough1', newPassword: 'short' }, a.token)).status).toBe(400);
    expect((await api('/api/account/password', { oldPassword: 'longenough1', newPassword: 'another-one' }, a.token)).status).toBe(200);
    await gone;
    expect((await api('/api/auth/me', undefined, b.token)).status).toBe(401);
    expect((await api('/api/auth/me', undefined, a.token)).status).toBe(200);
    const mine = await connect(a.token);
    expect((await call(mine, 'room:create', { gameType: 'ludo' })).ok).toBe(true);
    expect((await api('/api/auth/login', { username: 'bob', password: 'longenough1' })).status).toBe(401);
  });

  it('a session revoked from outside (admin tool) stops working on open connections', async () => {
    const { app, api, connect, call } = await start();
    const a = (await api('/api/auth/register', { username: 'bob', password: 'longenough1' })).body;
    const s = await connect(a.token);
    await runAdmin(['user', 'reset-password', 'bob'], app.db, () => {});
    expect((await call(s, 'room:create', { gameType: 'ludo' })).ok).toBe(false);
  });

  it('logout ends the session on the server', async () => {
    const { api, guest } = await start();
    const g = await guest();
    expect((await api('/api/auth/logout', {}, g.token)).status).toBe(200);
    expect((await api('/api/auth/me', undefined, g.token)).status).toBe(401);
  });

  it('deletes an account, keeps its name out of other histories and live games', async () => {
    const { app, api, guest, connect, call } = await start();
    const a = (await api('/api/auth/register', { username: 'bob', password: 'longenough1', nickname: '鲍勃' })).body;
    const g = await guest();
    const sa = await connect(a.token);
    const sg = await connect(g.token);
    const { data } = await call(sa, 'room:create', { gameType: 'ludo' });
    const code = data.room.code;
    await call(sg, 'room:join', { code });
    await call(sg, 'room:ready', { code, ready: true });
    expect((await call(sa, 'room:start', { code })).ok).toBe(true);
    app.db.saveMatchResult('OLD111', {
      gameType: 'ludo', winnerSeatIndex: 0, durationSec: 5, finishedAt: Date.now(),
      participants: [a.user, g.user].map((u: any, i: number) => ({ seatIndex: i, userId: u.id, nickname: u.nickname, avatarId: 'a01', isBot: false, rank: i + 1, score: 0, stats: {} })),
    });
    expect((await api('/api/account/delete', { password: 'wrong' }, a.token)).status).toBe(400);
    expect((await api('/api/account/delete', { password: 'longenough1' }, a.token)).status).toBe(200);
    expect((await api('/api/auth/me', undefined, a.token)).status).toBe(401);
    expect((await api('/api/auth/login', { username: 'bob', password: 'longenough1' })).status).toBe(401);
    expect(app.db.getUserStats(g.user.id).recentMatches[0].opponents[0].nickname).toBe(DELETED_NICKNAME);
    expect(JSON.stringify(app.roomManager.getRoomSummary(code, g.user.id)!.seats)).not.toContain('鲍勃');
    expect(JSON.stringify(app.roomManager.getRoomSummary(code, g.user.id)!.game)).not.toContain('鲍勃');
    // The name is free again, and the deleted owner's data is not inherited
    const again = (await api('/api/auth/register', { username: 'bob', password: 'longenough2' })).body;
    expect(app.db.getUserStats(again.user.id).totalMatches).toBe(0);
  });

  it('throwing: bought in the shop, thrown again and again, one free tomato per match', async () => {
    const { app, api, guest, connect, call } = await start();
    const a = await guest();
    const b = await guest();
    const sa = await connect(a.token);
    const sb = await connect(b.token);
    const { data } = await call(sa, 'room:create', { gameType: 'gomoku' });
    const code = data.room.code as string;
    await call(sb, 'room:join', { code });
    await call(sb, 'room:ready', { code, ready: true });

    // The shop spends coins for a pack.
    expect((await api('/api/shop/buy', { itemId: 'tomato' })).status).toBe(401);
    const bought = await api('/api/shop/buy', { itemId: 'tomato' }, a.token);
    expect(bought.status).toBe(200);
    expect(bought.body.user.items.tomato).toBe(10);
    expect(bought.body.user.coins).toBe(70);
    expect((await api('/api/shop/buy', { itemId: 'gold-bar' }, a.token)).status).toBe(400);

    expect((await call(sa, 'room:prank', { code, item: 'tomato', target: 1 })).ok).toBe(false);
    expect((await call(sa, 'room:start', { code })).ok).toBe(true);

    const seen: any[] = [];
    sb.on('room:prank', (p) => seen.push(p));
    expect((await call(sa, 'room:prank', { code, item: 'tomato', target: 0 })).error).toContain('不能扔自己');
    for (let k = 0; k < 3; k++) {
      expect((await call(sa, 'room:prank', { code, item: 'tomato', target: 1 })).ok).toBe(true);
      await delay(380);
    }
    expect(app.db.getUser(a.user.id)!.items!.tomato).toBe(7);
    // Too fast in a row is turned away, without using one.
    expect((await call(sa, 'room:prank', { code, item: 'tomato', target: 1 })).ok).toBe(true);
    expect((await call(sa, 'room:prank', { code, item: 'tomato', target: 1 })).error).toContain('太快');
    expect(app.db.getUser(a.user.id)!.items!.tomato).toBe(6);

    // The free tomato needs nothing in hand, once a match.
    expect((await call(sb, 'room:prank', { code, item: 'tomato', target: 0, free: true })).ok).toBe(true);
    await delay(380);
    expect((await call(sb, 'room:prank', { code, item: 'tomato', target: 0, free: true })).error).toContain('免费番茄');
    expect(app.roomManager.getRoomSummary(code, b.user.id)!.freeTomatoBy).toEqual([b.user.id]);
    // Nothing in hand, nothing to throw; the pennant waits for the end.
    expect((await call(sb, 'room:prank', { code, item: 'egg', target: 0 })).error).toContain('用完了');
    expect((await call(sb, 'room:prank', { code, item: 'pennant', target: 0, line: 'check' })).ok).toBe(false);

    await delay(30);
    expect(seen.filter((p) => p.item === 'tomato' && p.fromSeat === 0 && p.toSeat === 1)).toHaveLength(4);
    expect(seen.find((p) => p.free)).toMatchObject({ fromSeat: 1, toSeat: 0 });
  });

  it('two people racing for a username: exactly one gets it', async () => {
    const { api } = await start();
    const r = await Promise.all([1, 2, 3].map(() => api('/api/auth/register', { username: 'same', password: 'longenough1' })));
    expect(r.map((x) => x.status).sort()).toEqual([200, 400, 400]);
  });

  it('purges expired sessions and unreachable guests only', async () => {
    const { app, guest } = await start();
    await guest();
    const day = 86_400_000;
    expect(app.db.purgeExpired(Date.now() + day)).toEqual({ sessions: 0, guests: 0 });
    expect(app.db.purgeExpired(Date.now() + 61 * day)).toEqual({ sessions: 1, guests: 1 });
  });
});

describe('rooms', () => {
  it('sweeps abandoned rooms, keeps live ones and tells viewers', async () => {
    const { app, guest, connect, call } = await start();
    const a = await connect((await guest()).token);
    const b = await connect((await guest()).token);
    const left = (await call(a, 'room:create', { gameType: 'ludo' })).data.room.code;
    const open = (await call(b, 'room:create', { gameType: 'ludo' })).data.room.code;
    a.close();
    await delay(50);
    app.roomManager.sweep(Date.now() + 29 * 60_000);
    expect(app.roomManager.roomCount).toBe(2);
    app.roomManager.sweep(Date.now() + 31 * 60_000);
    expect(app.roomManager.getRoomSummary(left, null)).toBeNull();
    expect(app.roomManager.getRoomSummary(open, null)).not.toBeNull();
    const closed = new Promise<{ code: string }>((ok) => b.once('room:closed', ok));
    app.roomManager.sweep(Date.now() + 13 * 60 * 60_000);
    expect((await closed).code).toBe(open);
    expect(app.roomManager.roomCount).toBe(0);
    expect(app.db.loadActiveRoomSnapshots()).toHaveLength(0);
  });

  it("keeps a member's unfinished table for 7 days and lists it for its players", async () => {
    const { app, api, guest, connect, call } = await start();
    const hour = 3_600_000;
    const tables = [];
    for (const member of [true, false]) {
      const g = await guest();
      if (member) app.db.redeemCode(g.user.id, app.db.createRedeemCode(30, 1).code);
      const s = await connect(g.token);
      const code = (await call(s, 'room:create', { gameType: 'gomoku' })).data.room.code;
      expect((await call(s, 'room:add_bot', { code })).ok).toBe(true);
      expect((await call(s, 'room:start', { code })).ok).toBe(true);
      s.close();
      tables.push({ code, token: g.token, id: g.user.id });
    }
    await delay(50);
    const [kept, plain] = tables;
    const listed = (await api('/api/rooms/mine', undefined, kept.token)).body.tables;
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ code: kept.code, gameType: 'gomoku', others: [] });
    expect(listed[0].keptUntil).toBeGreaterThan(Date.now() + 6 * 24 * hour);
    app.roomManager.sweep(Date.now() + 13 * hour);
    expect(app.roomManager.getRoomSummary(plain.code, null)).toBeNull();
    expect(app.roomManager.getRoomSummary(kept.code, null)).not.toBeNull();
    app.roomManager.sweep(Date.now() + 7 * 24 * hour + hour);
    expect(app.roomManager.getRoomSummary(kept.code, null)).toBeNull();
  });

  it('keeps the table after the membership ends, through a visit and a restart', async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pg-')), 't.db');
    const first = await start({ dbPath: file });
    const g = await first.guest();
    first.app.db.redeemCode(g.user.id, first.app.db.createRedeemCode(30, 1).code);
    const s = await first.connect(g.token);
    const code = (await first.call(s, 'room:create', { gameType: 'gomoku' })).data.room.code;
    await first.call(s, 'room:add_bot', { code });
    expect((await first.call(s, 'room:start', { code })).ok).toBe(true);
    const sql = new DatabaseSync(file);
    sql.prepare('UPDATE users SET supporter_until = ? WHERE id = ?').run(Date.now() - 1000, g.user.id);
    sql.close();
    expect((await first.call(s, 'room:leave', { code })).ok).toBe(true);
    expect(first.app.roomManager.getRoomSummary(code, null)?.tableHasMember).toBe(false);
    first.app.roomManager.sweep(Date.now() + 48 * 3_600_000);
    expect(first.app.roomManager.getRoomSummary(code, null)).not.toBeNull();
    s.close();
    await first.app.fastify.close();
    const second = await start({ dbPath: file });
    second.app.roomManager.sweep(Date.now() + 48 * 3_600_000);
    expect(second.app.roomManager.openTablesOf(g.user.id)[0]).toMatchObject({ code, keptUntil: expect.any(Number) });
  });

  it('gives up a kept game last when a host opens too many tables', async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pg-')), 't.db');
    const { app, guest, connect, call } = await start({ dbPath: file });
    const g = await guest();
    app.db.redeemCode(g.user.id, app.db.createRedeemCode(30, 1).code);
    const s = await connect(g.token);
    const play = async () => {
      const code = (await call(s, 'room:create', { gameType: 'gomoku' })).data.room.code as string;
      await call(s, 'room:add_bot', { code });
      expect((await call(s, 'room:start', { code })).ok).toBe(true);
      return code;
    };
    const kept = await play();
    const sql = new DatabaseSync(file);
    sql.prepare('UPDATE users SET supporter_until = ? WHERE id = ?').run(Date.now() - 1000, g.user.id);
    sql.close();
    // Three newer games without a member fill the host's four tables; the next one must not cost the kept game.
    const plain = [await play(), await play(), await play()];
    await play();
    expect(app.roomManager.getRoomSummary(kept, null)).not.toBeNull();
    expect(app.roomManager.getRoomSummary(plain[0], null)).toBeNull();
  });

  it('does not promise to keep a game that runs on its own clock', async () => {
    const { app, guest, connect, call } = await start();
    const people = [await guest(), await guest(), await guest()];
    app.db.redeemCode(people[0].user.id, app.db.createRedeemCode(30, 1).code);
    const socks = [];
    for (const p of people) socks.push(await connect(p.token));
    const code = (await call(socks[0], 'room:create', { gameType: 'draw' })).data.room.code;
    for (const s of socks.slice(1)) {
      await call(s, 'room:join', { code });
      await call(s, 'room:ready', { code, ready: true });
    }
    expect((await call(socks[0], 'room:start', { code })).ok).toBe(true);
    const [table] = app.roomManager.openTablesOf(people[0].user.id);
    expect(table.code).toBe(code);
    expect(table.keptUntil).toBeUndefined();
  });

  it('shuts down promptly with players connected, and games continue after the restart', async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pg-')), 't.db');
    const first = await start({ dbPath: file });
    const g = await first.guest();
    const s = await first.connect(g.token);
    const code = (await first.call(s, 'room:create', { gameType: 'gems' })).data.room.code;
    await first.call(s, 'room:add_bot', { code });
    await first.call(s, 'room:start', { code });
    const began = Date.now();
    await first.app.fastify.close();
    expect(Date.now() - began).toBeLessThan(1500);
    const second = await start({ dbPath: file });
    const again = await second.connect(g.token);
    const ack = await second.call(again, 'room:join', { code });
    expect([ack.data.role, ack.data.room.status]).toEqual(['player', 'playing']);
  });

  it('a corrupt snapshot is dropped instead of crashing every start', async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pg-')), 't.db');
    const db = new AppDatabase(file);
    for (const gameType of Object.keys(ENGINES)) {
      db.saveRoomSnapshot(`BAD${gameType.slice(0, 3)}`.toUpperCase().padEnd(6, 'X') + gameType, gameType as any, 'playing', {
        code: gameType, gameType, status: 'playing', seats: [{ seatIndex: 0, userId: 'x', isBot: true }], rawGameState: { players: 5 },
      });
    }
    db.close();
    const { app, guest, connect, call } = await start({ dbPath: file });
    await delay(100);
    const s = await connect((await guest()).token);
    expect((await call(s, 'room:create', { gameType: 'ludo' })).ok).toBe(true);
    expect(app.roomManager.roomCount).toBeLessThan(Object.keys(ENGINES).length);
  });

  // 你画我猜 has no bots at all: its clock moves the game on for someone who is away (see draw.test.ts).
  for (const gameType of Object.keys(ENGINES).filter((g) => g !== 'draw')) {
    it(`${gameType}: a bot stands in for someone who lost the connection, and gives the seat back`, async () => {
      const { app, guest, connect, call } = await start({ awayMs: 30, idleMs: 0 });
      const g1 = await guest();
      const g2 = await guest();
      const s1 = await connect(g1.token);
      let s2 = await connect(g2.token);
      const { data } = await call(s1, 'room:create', { gameType });
      const code = data.room.code;
      await call(s2, 'room:join', { code });
      await call(s2, 'room:ready', { code, ready: true });
      const min = Math.max(2, GAME_CATALOG.find((g) => g.id === gameType)!.minPlayers);
      for (let i = 2; i < min; i++) await call(s1, 'room:add_bot', { code });
      expect((await call(s1, 'room:start', { code })).ok).toBe(true);
      const summary = () => app.roomManager.getRoomSummary(code, g1.user.id)!;
      const raw = () => (app.roomManager as any).rooms.get(code).rawGameState;
      const engine = ENGINES[gameType];
      s2.close();
      // Seat 0 keeps playing over its socket; seat 1 is gone, so only the stand-in can move it.
      const until = Date.now() + 15_000;
      while (summary().status === 'playing' && !summary().seats[1].autoPlay && Date.now() < until) {
        const turn = engine.getActiveSeats ? null : engine.getCurrentTurnSeat(raw());
        const active: number[] = engine.getActiveSeats ? engine.getActiveSeats(raw()) : turn === null ? [] : [turn];
        const action = active.includes(0) ? engine.chooseBotAction(raw(), 0, undefined, 'easy') : null;
        if (action) await call(s1, 'game:action', { code, action });
        else await delay(5);
      }
      expect(summary().status === 'finished' || summary().seats[1].autoPlay).toBe(true);
      if (summary().status === 'playing') {
        s2 = await connect(g2.token);
        expect((await call(s2, 'room:join', { code })).ok).toBe(true);
        const seat = summary().seats[1];
        expect([seat.connected, seat.autoPlay, seat.disconnectedAt]).toEqual([true, undefined, undefined]);
      }
    }, 20_000);
  }

  it('a bot that picks an illegal move, or crashes, does not freeze the table', async () => {
    const { app, guest, connect, call } = await start();
    const g = await guest();
    const s = await connect(g.token);
    const code = (await call(s, 'room:create', { gameType: 'gems' })).data.room.code;
    await call(s, 'room:add_bot', { code });
    const original = gemsEngine.chooseBotAction;
    cleanups.push(() => { gemsEngine.chooseBotAction = original; });
    for (const broken of [() => ({ type: 'build', cardId: 'nope' }), () => { throw new Error('boom'); }]) {
      gemsEngine.chooseBotAction = broken as any;
      await call(s, 'room:start', { code });
      const game = () => app.roomManager.getRoomSummary(code, g.user.id)!.game as any;
      for (let i = 0; i < 6; i++) {
        await expect.poll(() => gemsEngine.getCurrentTurnSeat(game()), { timeout: 3000 }).toBe(0);
        const legal = gemsEngine.getLegalActions(game(), 0);
        expect((await call(s, 'game:action', { code, action: legal[0] })).ok).toBe(true);
      }
    }
  });

  it('plays one step for someone who is connected but does nothing, and says so', async () => {
    const { guest, connect, call } = await start({ awayMs: 60_000, idleMs: 60 });
    const s1 = await connect((await guest()).token);
    const s2 = await connect((await guest()).token);
    const code = (await call(s1, 'room:create', { gameType: 'gems' })).data.room.code;
    await call(s2, 'room:join', { code });
    await call(s2, 'room:ready', { code, ready: true });
    const notice = new Promise<{ text: string }>((ok) => s2.once('room:notice', ok));
    await call(s1, 'room:start', { code });
    expect((await notice).text).toContain('很久没操作');
  });

  it('a solo game simply waits; nobody plays for the only human', async () => {
    const { app, guest, connect, call } = await start({ awayMs: 10, idleMs: 10 });
    const g = await guest();
    const s = await connect(g.token);
    const code = (await call(s, 'room:create', { gameType: 'gems' })).data.room.code;
    await call(s, 'room:add_bot', { code });
    await call(s, 'room:start', { code });
    s.close();
    await delay(300);
    const before = JSON.stringify(app.roomManager.getRoomSummary(code, g.user.id)!.game);
    await delay(300);
    expect(JSON.stringify(app.roomManager.getRoomSummary(code, g.user.id)!.game)).toBe(before);
    expect(app.roomManager.getRoomSummary(code, g.user.id)!.seats[0].autoPlay).toBeUndefined();
  });

  it('switching to another room marks the old seat as away', async () => {
    const { app, guest, connect, call } = await start();
    const g = await guest();
    const s = await connect(g.token);
    const first = (await call(s, 'room:create', { gameType: 'ludo' })).data.room.code;
    await call(s, 'room:create', { gameType: 'gems' });
    expect(app.roomManager.getRoomSummary(first, g.user.id)!.seats[0].connected).toBe(false);
  });
});

describe('static files and headers', () => {
  it('caches hashed files forever, art for a week, the page never; missing assets are 404', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-'));
    fs.mkdirSync(path.join(dir, 'assets/x'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), '<p>page</p>');
    fs.writeFileSync(path.join(dir, 'assets/index-AbC_1-x9.js'), '1');
    fs.writeFileSync(path.join(dir, 'assets/x/cover.jpg'), '1');
    const { app } = await start({ staticDir: dir });
    const get = (url: string) => app.fastify.inject({ url });
    expect((await get('/assets/index-AbC_1-x9.js')).headers['cache-control']).toContain('immutable');
    expect((await get('/assets/x/cover.jpg')).headers['cache-control']).toContain('max-age=604800');
    for (const url of ['/', '/room/ABCDEF']) {
      const page = await get(url);
      expect([page.statusCode, page.headers['cache-control'], page.body]).toEqual([200, 'no-cache', '<p>page</p>']);
      expect(page.headers['content-security-policy']).toContain("default-src 'self'");
      expect(page.headers['x-frame-options']).toBe('DENY');
    }
    expect((await get('/assets/gone-12345678.js')).statusCode).toBe(404);
    expect((await get('/api/nope')).statusCode).toBe(404);
    for (const url of ['/../package.json', '/..%2f..%2fpackage.json', '/assets/..%2f..%2f..%2fetc/passwd']) {
      expect((await get(url)).body).not.toContain('root:');
      expect((await get(url)).body).not.toContain('"name"');
    }
    const cross = await app.fastify.inject({ url: '/api/health', headers: { origin: 'https://evil.example' } });
    expect(cross.headers['access-control-allow-origin']).toBeUndefined();
    expect((await get('/api/config')).headers['cache-control']).toBe('no-store');
  });
});

describe('admin tool', () => {
  it('creates, lists and revokes invites, resets passwords, deletes users and backs up', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-'));
    const db = new AppDatabase(path.join(dir, 'live.db'));
    cleanups.push(() => db.close());
    const out: string[] = [];
    const run = async (...args: string[]) => { out.length = 0; return runAdmin(args, db, (l) => out.push(l)); };
    expect(await run('invite', 'create', '--uses', '3', '--days', '0', '--note', '同学')).toBe(0);
    const code = /邀请码 (\w{8})/.exec(out.join('\n'))![1];
    await run('invite', 'list');
    expect(out.join()).toContain(`${code}  可用  0/3  不过期  同学`);
    expect(await run('invite', 'revoke', code.toLowerCase())).toBe(0);
    expect(db.inviteUsable(code)).toBe(false);
    await expect(run('invite', 'create', '--uses', '0')).rejects.toThrow();
    const { token } = await db.registerUser({ username: 'bob', password: 'longenough1' });
    expect(await run('user', 'reset-password', 'bob')).toBe(0);
    const pw = /新密码：(\S+)/.exec(out.join('\n'))![1];
    expect(db.getUserByToken(token)).toBeNull();
    expect((await db.loginUser('bob', pw)).user.username).toBe('bob');
    for (let i = 0; i < 4; i++) { await run('backup', path.join(dir, 'b'), '--keep', '2'); await delay(5); }
    const files = fs.readdirSync(path.join(dir, 'b'));
    expect(files).toHaveLength(2);
    const copy = new AppDatabase(path.join(dir, 'b', files[0]));
    expect(copy.findByUsername('bob')).not.toBeNull();
    copy.close();
    expect(await run('user', 'delete', 'bob')).toBe(1);
    expect(db.findByUsername('bob')).not.toBeNull();
    expect(await run('user', 'delete', 'bob', '--yes')).toBe(0);
    expect(db.findByUsername('bob')).toBeNull();
    expect(await run('nope')).toBe(1);
  });

  it('creates, lists and revokes supporter redeem codes via CLI', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-'));
    const db = new AppDatabase(path.join(dir, 'live.db'));
    cleanups.push(() => db.close());
    const out: string[] = [];
    const run = async (...args: string[]) => { out.length = 0; return runAdmin(args, db, (l) => out.push(l)); };
    expect(await run('redeem', 'create', '--days', '30', '--uses', '2', '--note', '月卡')).toBe(0);
    const code = /兑换码 (\w{10})/.exec(out.join('\n'))![1];
    await run('redeem', 'list');
    expect(out.join()).toContain(`${code}  可用  0/2  30天  月卡`);
    const u = db.createGuest('tester');
    const upgraded = db.redeemCode(u.user.id, code.toLowerCase());
    expect(upgraded.supporterUntil).toBeGreaterThan(Date.now());
    expect(() => db.redeemCode(u.user.id, code)).toThrow();
    expect(await run('redeem', 'revoke', code)).toBe(0);
    const u2 = db.createGuest('tester2');
    expect(() => db.redeemCode(u2.user.id, code)).toThrow();
  });
});

describe('disabledGames & supporter perks', () => {
  it('exposes disabledGames in /api/config and blocks room:create for disabled games', async () => {
    const { api, guest, connect, call } = await start({ disabledGames: ['arknova'] });
    const cfg = await api('/api/config');
    expect(cfg.status).toBe(200);
    expect(cfg.body.disabledGames).toEqual(['arknova']);

    const g = await guest();
    const s = await connect(g.token);
    const blocked = await call(s, 'room:create', { gameType: 'arknova' });
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain('维护');

    const allowed = await call(s, 'room:create', { gameType: 'ludo' });
    expect(allowed.ok).toBe(true);
  });

  it('gates non-classic tabletop themes behind redeem codes and rate-limits bad guesses', async () => {
    const { app, api, guest } = await start({ limitScale: 1 });
    const g = await guest();

    const denied = await api('/api/profile', { tableTheme: 'forest' }, g.token, {}, 'PATCH');
    expect(denied.status).toBe(400);
    expect(denied.body.error).toContain('会员');

    const row = app.db.createRedeemCode(0, 1, '永久赞助');
    const okRedeem = await api('/api/account/redeem', { code: row.code }, g.token);
    expect(okRedeem.status).toBe(200);
    expect(okRedeem.body.user.supporterUntil).toBe(-1);

    const switched = await api('/api/profile', { tableTheme: 'forest' }, g.token, {}, 'PATCH');
    expect(switched.status).toBe(200);
    expect(switched.body.user.tableTheme).toBe('forest');

    const me = await api('/api/auth/me', undefined, g.token);
    expect(me.status).toBe(200);
    expect(me.body.user.tableTheme).toBe('forest');

    // Second use on max_uses=1 must fail cleanly
    const g2 = await guest();
    const usedUp = await api('/api/account/redeem', { code: row.code }, g2.token);
    expect(usedUp.status).toBe(400);

    // Trigger rate limit on repeated bad guesses
    for (let i = 0; i < 10; i++) {
      await api('/api/account/redeem', { code: `BADCODE00${i}` }, g2.token);
    }
    const throttled = await api('/api/account/redeem', { code: 'BADCODE999' }, g2.token);
    expect(throttled.status).toBe(429);
  });
});

describe('Plan A membership gates, quota & theme share', () => {
  it('gates hard bots behind membership and unlocks them after redeem', async () => {
    const { app, api, guest, connect, call } = await start();
    const g = await guest();
    const s = await connect(g.token);
    const { code } = (await call(s, 'room:create', { gameType: 'gems' })).data.room;

    // Easy and normal bots stay free; hard bot returns MEMBER_REQUIRED
    expect((await call(s, 'room:add_bot', { code, level: 'easy' })).ok).toBe(true);
    expect((await call(s, 'room:add_bot', { code, level: 'normal' })).ok).toBe(true);
    const addHardDenied = await call(s, 'room:add_bot', { code, level: 'hard' });
    expect(addHardDenied.ok).toBe(false);
    expect(addHardDenied.code).toBe('MEMBER_REQUIRED');

    const setHardDenied = await call(s, 'room:set_bot_level', { code, seatIndex: 1, level: 'hard' });
    expect(setHardDenied.ok).toBe(false);
    expect(setHardDenied.code).toBe('MEMBER_REQUIRED');

    const redeemRow = app.db.createRedeemCode(30, 1, '月卡');
    expect((await api('/api/account/redeem', { code: redeemRow.code }, g.token)).status).toBe(200);
    expect((await call(s, 'room:set_bot_level', { code, seatIndex: 1, level: 'hard' })).ok).toBe(true);
    expect(app.roomManager.getRoomSummary(code, g.user.id)!.seats[1].botLevel).toBe('hard');
  });

  it('allows unlimited solo+AI starts, caps non-member multi-human starts at 2/day, and unblocks when any seated friend activates membership', async () => {
    const { app, api, guest, connect, call } = await start({freeDailyFriendMatches:2});
    const host = await guest();
    const friend = await guest();
    const sHost = await connect(host.token);
    const sFriend = await connect(friend.token);

    // 1) Solo + AI (only 1 human seat) never consumes daily friend quota across 3 matches
    for (let i = 0; i < 3; i++) {
      const { code } = (await call(sHost, 'room:create', { gameType: 'ludo' })).data.room;
      expect((await call(sHost, 'room:add_bot', { code })).ok).toBe(true);
      expect((await call(sHost, 'room:start', { code })).ok).toBe(true);
    }
    expect((await api('/api/auth/me', undefined, host.token)).body.quota).toEqual({ used: 0, limit: 2 });

    // 2) Multi-human starts consume up to 2/day; 3rd fails with QUOTA_EXCEEDED
    for (let i = 1; i <= 2; i++) {
      const { code } = (await call(sHost, 'room:create', { gameType: 'ludo' })).data.room;
      expect((await call(sFriend, 'room:join', { code })).ok).toBe(true);
      expect((await call(sFriend, 'room:ready', { code, ready: true })).ok).toBe(true);
      expect((await call(sHost, 'room:start', { code })).ok).toBe(true);
      expect((await api('/api/auth/me', undefined, host.token)).body.quota).toEqual({ used: i, limit: 2 });
    }

    const thirdCode = (await call(sHost, 'room:create', { gameType: 'ludo' })).data.room.code;
    expect((await call(sFriend, 'room:join', { code: thirdCode })).ok).toBe(true);
    expect((await call(sFriend, 'room:ready', { code: thirdCode, ready: true })).ok).toBe(true);
    const blocked = await call(sHost, 'room:start', { code: thirdCode });
    expect(blocked.ok).toBe(false);
    expect(blocked.code).toBe('QUOTA_EXCEEDED');
    expect(app.roomManager.getRoomSummary(thirdCode, host.user.id)!.status).toBe('waiting');

    // 3) Host pays / Friend pays: friend activates membership -> tableHasMember updates and 3rd match starts
    const tableStateUpdate = new Promise<any>((resolve) =>
      sHost.once('room:state', (r: any) => {
        if (r.code === thirdCode && r.tableHasMember) resolve(r);
      }),
    );
    const redeemRow = app.db.createRedeemCode(30, 1, '好友激活');
    const redeemed = await api('/api/account/redeem', { code: redeemRow.code }, friend.token);
    expect(redeemed.status).toBe(200);
    expect((await tableStateUpdate).tableHasMember).toBe(true);

    expect((await call(sHost, 'room:start', { code: thirdCode })).ok).toBe(true);
  });

  it('shares member host theme with the whole table and resets/downgrades when host hands off to non-member', async () => {
    const { app, api, guest, connect, call } = await start();
    const host = await guest();
    const peer = await guest();

    const row = app.db.createRedeemCode(30, 1, '房主月卡');
    expect((await api('/api/account/redeem', { code: row.code }, host.token)).status).toBe(200);
    expect((await api('/api/profile', { tableTheme: 'forest' }, host.token, {}, 'PATCH')).status).toBe(200);

    const sHost = await connect(host.token);
    const sPeer = await connect(peer.token);

    const created = (await call(sHost, 'room:create', { gameType: 'gems' })).data.room;
    expect(created.tableTheme).toBe('forest');
    expect(created.hostIsMember).toBe(true);

    expect((await call(sHost, 'room:add_bot', { code: created.code, level: 'hard' })).ok).toBe(true);
    const peerJoined = (await call(sPeer, 'room:join', { code: created.code })).data.room;
    expect(peerJoined.tableTheme).toBe('forest');
    expect(peerJoined.hostIsMember).toBe(true);

    // Host switches theme mid-lobby -> peer immediately receives walnut
    const themeUpdated = new Promise<any>((resolve) =>
      sPeer.once('room:state', (r: any) => {
        if (r.code === created.code && r.tableTheme === 'walnut') resolve(r);
      }),
    );
    expect((await api('/api/profile', { tableTheme: 'walnut' }, host.token, {}, 'PATCH')).status).toBe(200);
    expect((await themeUpdated).tableTheme).toBe('walnut');

    // Member host leaves waiting room -> non-member peer becomes host -> theme resets & hard bot downgrades
    const handedOff = new Promise<any>((resolve) =>
      sPeer.once('room:state', (r: any) => {
        if (r.code === created.code && !r.hostIsMember) resolve(r);
      }),
    );
    expect((await call(sHost, 'room:leave', { code: created.code })).ok).toBe(true);
    const afterLeave = await handedOff;
    expect(afterLeave.tableTheme).toBe('classic');
    expect(afterLeave.tableHasMember).toBe(false);
    expect(afterLeave.seats.find((x: any) => x.isBot).botLevel).toBe('normal');
  });
});

function seatsFor(id: string): RoomSeat[] {
  const g = GAME_CATALOG.find((x) => x.id === id)!;
  const n = Math.min(g.maxPlayers, Math.max(g.minPlayers, 3));
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i, userId: `u${i}`, nickname: `n${i}`, avatarId: 'a01', isBot: true, isHost: i === 0, ready: true, connected: true, botLevel: 'easy' as const,
  }));
}

function botStep(e: GameEngine<any, any, any, any>, state: unknown) {
  const turn = e.getActiveSeats ? null : e.getCurrentTurnSeat(state);
  for (const seat of e.getActiveSeats ? e.getActiveSeats(state) : turn === null ? [] : [turn]) {
    const action = e.chooseBotAction(state, seat, undefined, 'easy');
    if (!action) continue;
    const out = e.applyAction(state, seat, action);
    return out.finished ? null : { action, state: out.state, seat };
  }
  return null;
}

describe('engines against hostile actions', () => {
  it('every playable game has an action schema', () => {
    expect(Object.keys(ACTION_SCHEMAS).sort()).toEqual(Object.keys(ENGINES).sort());
  });

  it('refuses the cheats found in review', () => {
    const cheats: Array<[string, unknown]> = [
      ['valley', { type: 'landmark', id: 'constructor' }], ['valley', { type: 'roll', dice: 1_000_000 }], ['valley', { type: 'buy', kind: 'toString' }],
      ['gems', { type: 'discard', color: 'nothing' }], ['gems', { type: 'reserveDeck', tier: '1' }],
      ['arknova', { type: 'play_action', action: 'build', xTokens: 'x' }], ['arknova', { type: 'play_action', action: 'build', xTokens: -1 }],
      ['arknova', { type: 'build_place', kind: 'enclosure', size: 2, cells: ['0,0|0,1'] }], ['arknova', { type: 'choose_upgrade', action: 'anything' }],
      ['arknova', { type: 'assoc_project', projectId: '101', position: 1, leftTokenIndex: 'length', source: 'board' }],
      ['avalon', { type: 'propose', team: [true, 3] }], ['avalon', { type: 'propose', team: [1, 1] }], ['avalon', { type: 'vote', approve: 'x' }], ['avalon', { type: 'quest', success: 2 }],
      ['isle', { type: 'offer', give: { wood: -5, brick: 0, cotton: 0, wheat: 0, ore: 0 }, get: { wood: 1, brick: 0, cotton: 0, wheat: 0, ore: 0 } }],
      ['isle', { type: 'offer', give: { wood: 1 }, get: {} }], ['fengsheng', { type: 'send', cardId: 3, target: -3 }],
      ['luckybox', { type: 'bonus', pending: 'length', box: 0, cell: 0 }], ['ludo', { type: 'move', pieceId: '0' }], ['ludo', { type: 'hasOwnProperty' }], ['ludo', null],
      ['greed', { type: 'decide', go: 'yes' }],
      ['codenames', { type: 'clue', word: '', count: 2 }], ['codenames', { type: 'clue', word: '海洋', count: 99 }], ['codenames', { type: 'guess', index: 25 }],
      ['monopoly', { type: 'build', tile: 100 }], ['monopoly', { type: 'offer_trade', toSeat: 1, giveCash: -100, wantCash: 0, giveTiles: [], wantTiles: [] }],
      ['mosaic', { type: 'pick', source: 'center', color: 'gold', targetRow: 0 }], ['mosaic', { type: 'pick', source: 9, color: 'cobalt', targetRow: 5 }],
      ['duel', { type: 'build', slot: 99 }], ['duel', { type: 'draft_wonder', wonderId: '' }], ['duel', { type: 'choose_starter', seat: 2 }],
      ['foundry', { type: 'build', cardIndices: [0], cityId: 'birmingham', slotIdx: 9, industry: 'coal' }], ['foundry', { type: 'scout', cardIndices: [0, 0, 1] }], ['foundry', { type: 'bonus_develop', industry: 'oil' }],
      ['drift', { type: 'grab', target: -1 }], ['drift', { type: 'grab', target: 1, want: 'gold' }], ['drift', { type: 'resolve', give: [0, 1, 2] }], ['drift', { type: 'skill', which: 'all' }],
      ['gomoku', { type: 'place', idx: 225 }], ['gomoku', { type: 'place', idx: -1 }], ['gomoku', { type: 'respond', accept: 'yes' }], ['gomoku', { type: 'request', kind: 'win' }],
      ['xiangqi', { type: 'move', from: 0, to: 90 }], ['xiangqi', { type: 'move', from: '0', to: 9 }], ['xiangqi', { type: 'respond', accept: 1 }],
      ['holdem', { type: 'raise', to: 0 }], ['holdem', { type: 'raise', to: 200_001 }], ['holdem', { type: 'raise', to: 50.5 }], ['holdem', { type: 'raise', to: '100' }],
      ['dengyan', { type: 'play', cards: [0, 0] }], ['dengyan', { type: 'play', cards: [54] }], ['dengyan', { type: 'play', cards: [-1] }], ['dengyan', { type: 'play', cards: [0], rank: 99 }],
      ['draw', { type: 'tick' }], ['draw', { type: 'tick', away: [] }], ['draw', { type: 'choose', index: 3 }], ['draw', { type: 'choose', index: '0' }],
      ['draw', { type: 'guess', text: '' }], ['draw', { type: 'guess', text: '   ' }], ['draw', { type: 'guess', text: 5 }], ['draw', { type: 'guess', text: 'x'.repeat(61) }],
    ];
    for (const [game, action] of cheats) expect(parseAction(game as any, action), JSON.stringify(action)).toBeNull();
    expect(parseAction('ludo', { type: 'roll', extra: 1, value: 6 })).toEqual({ type: 'roll' });
  });

  it('accepts map-relative Monopoly tile IDs and bounded integer bids on the wire', () => {
    for (const tile of [0, 28, 39, 99]) {
      expect(parseAction('monopoly', { type: 'mortgage', tile })).toEqual({ type: 'mortgage', tile });
    }
    for (const amount of [9, 10.5, 1_000_001]) expect(parseAction('monopoly', { type: 'bid', amount })).toBeNull();
    expect(parseAction('monopoly', { type: 'bid', amount: 110 })).toEqual({ type: 'bid', amount: 110 });
    expect(parseAction('monopoly', { type: 'pass_bid' })).toEqual({ type: 'pass_bid' });
  });

  it('the catalog flag for bot levels matches the engines', () => {
    for (const [id, e] of Object.entries(ENGINES)) expect(gameSupportsBotLevels(id as any), id).toBe(Boolean(e.supportsBotLevels));
  });

  it('normalizeConfig turns any junk into a config a game can start with', () => {
    const junk: unknown[] = [null, 5, 'x', [], { a: 1 }, { roles: 'x' }, { targetScore: -1 }, { targetScore: 999999 }, { maxRounds: 0 }, { map: '__proto__' }];
    for (const [id, e] of Object.entries(ENGINES)) {
      const keys = Object.keys(e.getDefaultConfig() ?? {});
      const all = [...junk, ...keys.flatMap((k) => [null, -1, 0, 999999, 'x', [], {}, [null], ['x'], true].map((v) => ({ [k]: v })))];
      for (const raw of all) {
        const state = e.createInitialState(seatsFor(id), e.normalizeConfig(raw));
        e.projectStateForViewer(state, 0);
        expect(botStep(e, state), `${id} ${JSON.stringify(raw)}`).not.toBeUndefined();
      }
    }
  }, 60_000);

  for (const [id, e] of Object.entries(ENGINES)) {
    it(`${id}: mutated actions are refused or leave a game that can go on`, () => {
      let seed = 7;
      const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
      const VALUES = [-1, 0, 1, 2, 99, 1000, -1000, null, '', 'x', 'constructor', true, false, [], {}, [0, 0, 0], [-1], ['x'], { x: 1 }, { gold: -5 }, [[0]]];
      const mutate = (v: any, depth = 0): any => {
        if (depth > 0 && rnd() < 0.35) return VALUES[Math.floor(rnd() * VALUES.length)];
        if (Array.isArray(v)) return rnd() < 0.3 ? [...v, ...v] : v.map((x) => mutate(x, depth + 1));
        if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'type' ? x : mutate(x, depth + 1)]));
        return rnd() < 0.5 && typeof v === 'number' ? -v : v;
      };
      let state: unknown = e.createInitialState(seatsFor(id), e.getDefaultConfig(), rnd);
      const problems = new Set<string>();
      const n = seatsFor(id).length;
      const until = Date.now() + 6000;
      let accepted = 0;
      for (let i = 0; i < 350 && Date.now() < until; i++) {
        const step = botStep(e, state);
        if (!step) break;
        for (let k = 0; k < 6; k++) {
          const action = parseAction(id as any, mutate(step.action));
          if (!action) continue;
          const before = JSON.stringify(state);
          let out: { state: unknown; finished: boolean } | null = null;
          try {
            out = e.applyAction(state, k % 2 ? step.seat : Math.floor(rnd() * n), action, rnd);
          } catch {
            out = null;
          }
          if (JSON.stringify(state) !== before) { problems.add(`changed its input: ${JSON.stringify(action)}`); state = JSON.parse(before); }
          if (!out) continue;
          accepted += 1;
          const json = JSON.stringify(out.state);
          if (/:null/.test(json) && /NaN/.test(String(json))) problems.add('NaN');
          try {
            for (let s = 0; s < n; s++) e.projectStateForViewer(out.state, s);
            if (out.finished) e.extractMatchResult(out.state);
            else {
              const b = botStep(e, out.state);
              if (b && !hasOnlyFinite(b.state)) problems.add(`non-finite number after ${JSON.stringify(action)}`);
            }
            if (!hasOnlyFinite(out.state)) problems.add(`non-finite number: ${JSON.stringify(action)}`);
          } catch (err) {
            problems.add(`${JSON.stringify(action)} (from ${JSON.stringify(step.action)}) -> ${(err as Error).message}`);
          }
        }
        state = step.state;
      }
      expect([...problems].slice(0, 8), `${id}: ${accepted} accepted`).toEqual([]);
    }, 30_000);
  }
});

function hasOnlyFinite(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(hasOnlyFinite);
  if (v && typeof v === 'object') return Object.values(v).every(hasOnlyFinite);
  return true;
}
