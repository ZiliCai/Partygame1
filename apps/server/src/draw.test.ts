import { setTimeout as delay } from 'node:timers/promises';
import { afterEach, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import type { DrawState, DrawStrokeMsg, DrawView, RoomState } from '@partygame/shared';
import { createApp, type CreateAppOptions } from './index.js';
import { testSocketTransport } from './test/socketTransport.js';

type Ack<T = any> = { ok: boolean; data?: T; error?: string; code?: string };

const cleanups: Array<() => unknown> = [];
afterEach(async () => {
  for (const fn of cleanups.splice(0).reverse()) await fn();
});

async function start(options: CreateAppOptions = {}) {
  const app = await createApp({ dbPath: ':memory:', botDelayMs: 10, limitScale: 1000, freeDailyFriendMatches: 0, ...options });
  const { baseUrl, agent } = await testSocketTransport(app.fastify);
  cleanups.push(() => app.fastify.close());
  if (agent) cleanups.push(() => agent.destroy());
  const guest = async () => {
    const res = await app.fastify.inject({ url: '/api/auth/guest', method: 'POST', payload: {} });
    return res.json() as { token: string; user: { id: string; nickname: string } };
  };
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
  return { app, guest, connect, call };
}

/** Three people at a 你画我猜 table, game started; seat 0 draws first. */
async function table(options: CreateAppOptions = {}) {
  const t = await start(options);
  const people = [await t.guest(), await t.guest(), await t.guest()];
  const sockets = [await t.connect(people[0].token), await t.connect(people[1].token), await t.connect(people[2].token)];
  const created = await t.call<{ room: RoomState }>(sockets[0], 'room:create', { gameType: 'draw', config: { rounds: 1, drawSeconds: 60 } });
  const code = created.data!.room.code;
  expect((await t.call(sockets[0], 'room:add_bot', { code })).ok).toBe(false);
  await t.call(sockets[1], 'room:join', { code });
  await t.call(sockets[1], 'room:ready', { code, ready: true });
  expect((await t.call(sockets[0], 'room:start', { code })).error).toMatch('至少需要 3 位');
  await t.call(sockets[2], 'room:join', { code });
  await t.call(sockets[2], 'room:ready', { code, ready: true });
  expect((await t.call(sockets[0], 'room:start', { code })).ok).toBe(true);
  const room = () => (t.app.roomManager as any).rooms.get(code);
  const raw = () => room().rawGameState as DrawState;
  const view = (i: number) => t.app.roomManager.getRoomSummary(code, people[i].user.id)!.game as DrawView;
  return { ...t, people, sockets, code, room, raw, view };
}

describe('你画我猜 on the server', () => {
  it('does not promise a computer turn later than the round clock allows', async () => {
    const { app, code, people, raw } = await table();
    expect(raw().phase).toBe('choose');
    const clock = app.roomManager.getRoomSummary(code, people[0].user.id)!.turnClock;
    expect(clock).toBeDefined();
    expect(clock!.idleInMs).toBeUndefined();
  });

  it('relays strokes to the others only, and keeps them for anyone who syncs', async () => {
    const { sockets, code, call, raw, view } = await table();
    expect(view(0).choices).toHaveLength(3);
    expect(view(1).choices).toHaveLength(0);
    expect((await call(sockets[1], 'game:action', { code, action: { type: 'choose', index: 0 } })).ok).toBe(false);
    expect((await call(sockets[0], 'game:action', { code, action: { type: 'choose', index: 0 } })).ok).toBe(true);

    const got: Array<DrawStrokeMsg[]> = [[], [], []];
    sockets.forEach((s, i) => s.on('game:stroke', (p: { stroke: DrawStrokeMsg }) => got[i].push(p.stroke)));
    const stroke = { turn: 0, id: 0, from: 0, pts: [100, 100, 200, 150], c: 2, w: 9 };
    expect((await call(sockets[1], 'game:stroke', { code, stroke })).ok).toBe(false);
    expect((await call(sockets[0], 'game:stroke', { code, stroke })).ok).toBe(true);
    expect((await call(sockets[0], 'game:stroke', { code, stroke: { turn: 0, id: 0, from: 2, pts: [300, 300] } })).ok).toBe(true);
    for (const junk of [null, 5, 'x', [], {}, { ...stroke, id: 1, from: 0, pts: Array(130).fill(1) }, { ...stroke, id: 1, pts: [2000, 1] },
      { ...stroke, id: 1, c: -1 }, { ...stroke, id: 1, w: 1.5 }, { ...stroke, id: 1, turn: 3 }, { ...stroke, id: 5 }]) {
      expect((await call(sockets[0], 'game:stroke', { code, stroke: junk })).ok, JSON.stringify(junk)).toBe(false);
    }
    expect((await call(sockets[0], 'game:stroke', { code: 'ZZZZ', stroke })).ok).toBe(false);
    await delay(50);
    expect(got[0]).toEqual([]);
    expect(got[1].map((m) => m.pts)).toEqual([[100, 100, 200, 150], [300, 300]]);
    expect(got[2]).toEqual(got[1]);
    expect(raw().strokes[0].p).toEqual([100, 100, 200, 150, 300, 300]);
    expect(view(2).strokes).toHaveLength(1);
  });

  it('hides the answer and right guesses, cleans the text, refuses spectators', async () => {
    const t = await table({ nicknameBlocklist: ['坏词'] });
    const { sockets, code, call, raw, view } = t;
    await call(sockets[0], 'game:action', { code, action: { type: 'choose', index: 1 } });
    const word = raw().word!.w;
    expect(JSON.stringify(view(1))).not.toContain(word);
    expect((await call(sockets[1], 'game:action', { code, action: { type: 'guess', text: '有个坏词' } })).ok).toBe(false);
    expect((await call(sockets[1], 'game:action', { code, action: { type: 'guess', text: `​${word}` } })).ok).toBe(true);
    expect(view(1).word?.w).toBe(word);
    expect(JSON.stringify(view(2))).not.toContain(word);
    expect(view(2).messages.find((m) => m.kind === 'correct')?.text).toBe('');

    const watcher = await t.connect((await t.guest()).token);
    expect((await call(watcher, 'room:join', { code })).data.role).toBe('spectator');
    expect((await call(watcher, 'game:action', { code, action: { type: 'guess', text: word } })).ok).toBe(false);
    expect((await call(watcher, 'game:stroke', { code, stroke: { turn: 0, id: 0, from: 0, pts: [1, 1], c: 0, w: 4 } })).ok).toBe(false);
    expect((await call(sockets[0], 'game:action', { code, action: { type: 'tick' } })).ok).toBe(false);
  });

  it('the clock ends the drawing, then skips a drawer who is away, and the game finishes', async () => {
    const { app, sockets, code, call, room, raw } = await table();
    await call(sockets[0], 'game:action', { code, action: { type: 'choose', index: 0 } });
    // Fast-forward: the drawing ends 30 ms from now.
    const r = room();
    r.rawGameState = { ...raw(), hintAt: Date.now() + 10, phaseEndsAt: Date.now() + 30 };
    (app.roomManager as any).scheduleBotTurnIfNeeded(r);
    await delay(200);
    expect(raw().phase).toBe('reveal');
    expect(raw().hinted).toBe(true);
    // Seat 1 draws next, but leaves.
    sockets[1].close();
    await delay(50);
    r.rawGameState = { ...raw(), phaseEndsAt: Date.now() + 10 };
    (app.roomManager as any).scheduleBotTurnIfNeeded(r);
    await delay(150);
    expect([raw().phase, raw().drawerSeat]).toEqual(['choose', 1]);
    r.rawGameState = { ...raw(), phaseEndsAt: Date.now() + 10 };
    (app.roomManager as any).scheduleBotTurnIfNeeded(r);
    await delay(150);
    expect([raw().phase, raw().drawerSeat, raw().lastTurn?.skipped]).toEqual(['choose', 2, true]);
    // Seat 2 draws, ends early, and that was the last turn.
    expect((await call(sockets[2], 'game:action', { code, action: { type: 'choose', index: 2 } })).ok).toBe(true);
    expect((await call(sockets[2], 'game:action', { code, action: { type: 'end' } })).ok).toBe(true);
    r.rawGameState = { ...raw(), phaseEndsAt: Date.now() + 10 };
    (app.roomManager as any).scheduleBotTurnIfNeeded(r);
    await delay(150);
    expect(r.status).toBe('finished');
    expect(r.result.participants).toHaveLength(3);
  });
});
