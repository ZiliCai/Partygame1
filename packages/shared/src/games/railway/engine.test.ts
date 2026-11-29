import { describe, it, expect } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import {
  RAIL_CITIES,
  RAIL_COLORS,
  RAIL_PARALLEL,
  RAIL_POINTS,
  RAIL_ROUTES,
  RAIL_TICKETS,
  type RailRoute,
} from './data.js';
import { applyRailway, createRailway, projectRailway, railwayEngine } from './engine.js';
import { railActions, railLongest, railPayments, RAIL_TURN_LIMIT } from './rules.js';
import type { RailHand, RailwayState } from './types.js';

const empty = (): RailHand => ({
  red: 0,
  blue: 0,
  green: 0,
  yellow: 0,
  purple: 0,
  orange: 0,
  white: 0,
  black: 0,
  loco: 0,
});
function seats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, seatIndex) => ({
    seatIndex,
    userId: String(seatIndex),
    nickname: '测试' + seatIndex,
    avatarId: 'a01',
    isBot: false,
    isHost: seatIndex === 0,
    ready: true,
    connected: true,
  }));
}
function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function start(n = 2) {
  const rng = random(261);
  let s = createRailway(seats(n), rng);
  while (s.phase === 'setup')
    s = applyRailway(s, s.active, { type: 'keep', ids: s.players[s.active].offer.slice(0, 2) }, rng);
  return s;
}
const legal = (s: RailwayState) => railwayEngine.getLegalActions(s, s.active);
function checkCards(s: RailwayState) {
  for (const c of [...RAIL_COLORS, 'loco'] as const) {
    const count = [...s.deck, ...s.market, ...s.discard].filter((card) => card === c).length;
    expect(s.players.reduce((sum, p) => sum + p.hand[c], count)).toBe(c === 'loco' ? 14 : 12);
  }
  const ids = [...s.ticketDeck, ...s.players.flatMap((p) => [...p.offer, ...p.tickets])];
  expect([...ids].sort((a, b) => a - b)).toEqual(RAIL_TICKETS.map((t) => t.id));
}

describe('神州铁路', () => {
  it('connects all stations and prices every distinct ticket by constrained shortest distance', () => {
    expect(RAIL_CITIES).toHaveLength(39);
    expect(new Set(RAIL_TICKETS.map((t) => [t.a, t.b].sort().join('/'))).size).toBe(30);
    const names = RAIL_CITIES.map((c) => c.name);
    const d = names.map((_, i) => names.map((_, j) => (i === j ? 0 : Infinity)));
    for (const r of RAIL_ROUTES) {
      const a = names.indexOf(r.a),
        b = names.indexOf(r.b);
      expect(r.length).toBeGreaterThanOrEqual(1);
      expect(r.length).toBeLessThanOrEqual(6);
      d[a][b] = d[b][a] = r.length;
    }
    for (let k = 0; k < names.length; k++)
      for (let i = 0; i < names.length; i++)
        for (let j = 0; j < names.length; j++) {
          d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]);
        }
    expect(d.flat().every(Number.isFinite)).toBe(true);
    for (const t of RAIL_TICKETS)
      expect(t.points).toBe(Math.max(4, Math.min(22, d[names.indexOf(t.a)][names.indexOf(t.b)])));
    expect(RAIL_TICKETS[0]).toEqual({ id: 0, a: '喀什', b: '沈阳', points: 22 });
    expect(d[names.indexOf('喀什')][names.indexOf('沈阳')]).toBe(22);
    expect(RAIL_POINTS.slice(1)).toEqual([1, 2, 4, 7, 10, 15]);
  });
  it('deals, keeps and returns tickets to the bottom without changing the previous snapshot', () => {
    const s = createRailway(seats(5), random(14)),
      orig = structuredClone(s);
    expect(s.market).toHaveLength(5);
    for (const p of s.players) {
      expect(Object.values(p.hand).reduce((a, b) => a + b, 0)).toBe(4);
      expect(p.offer).toHaveLength(3);
      expect(p.trains).toBe(45);
    }
    const [a, b, c] = s.players[0].offer;
    for (const ids of [[a], [a, a], [a, 999]])
      expect(() => applyRailway(s, 0, { type: 'keep', ids })).toThrow();
    expect(() => applyRailway(s, 1, { type: 'keep', ids: [a, b] })).toThrow();
    const next = applyRailway(s, 0, { type: 'keep', ids: [b, a] });
    expect(next.ticketDeck.at(-1)).toBe(c);
    expect(next.players[0].tickets).toEqual([a, b]);
    expect(s).toEqual(orig);
    checkCards(next);
  });
  it('distinguishes blind and face-up locomotives and locks the second draw', () => {
    const s = start();
    s.market = ['loco', 'red', 'blue', 'green', 'white'];
    s.deck.push('loco');
    const blind = applyRailway(s, 0, { type: 'blind' });
    expect(blind.phase).toBe('second');
    expect(blind.players[0].hand.loco).toBe(s.players[0].hand.loco + 1);
    expect(legal(blind).every((a) => a.type === 'blind' || a.type === 'face')).toBe(true);
    expect(() => applyRailway(blind, 0, { type: 'face', slot: 0 })).toThrow();
    expect(applyRailway(blind, 0, { type: 'face', slot: 1 }).active).toBe(1);
    expect(applyRailway(s, 0, { type: 'face', slot: 0 }).active).toBe(1);
  });
  it('refreshes a three-locomotive display, recycles discards and escapes impossible displays', () => {
    const s = start();
    s.market = ['loco', 'loco', 'white', 'red', 'blue'];
    s.discard = [];
    s.deck = ['purple', 'green', 'green', 'white', 'black', 'loco'];
    const next = applyRailway(s, 0, { type: 'face', slot: 2 }, random(9));
    expect(next.market).toEqual(['black', 'white', 'green', 'green', 'purple']);
    expect(next.discard).toHaveLength(5);
    const recycled = applyRailway(next, 0, { type: 'blind' }, random(1));
    expect(recycled.discard).toHaveLength(0);
    s.market = ['loco', 'loco', 'white'];
    s.deck = ['loco'];
    const stalled = applyRailway(s, 0, { type: 'face', slot: 2 }, () => 0);
    expect(stalled.market).toEqual([]);
    expect(legal(stalled)).toEqual([{ type: 'blind' }]);
    s.market = ['red', 'loco'];
    s.deck = [];
    expect(applyRailway(s, 0, { type: 'face', slot: 0 }).active).toBe(1);
    s.market = [];
    expect(legal(s).some((a) => a.type === 'blind' || a.type === 'face')).toBe(false);
  });
  it('offers exact same-color and wild payments, including purely wild gray routes', () => {
    const gray = RAIL_ROUTES.find((r) => r.color === 'gray' && r.length >= 3)!;
    const hand = { ...empty(), red: gray.length - 1, blue: 1, loco: gray.length };
    const options = railPayments(hand, gray);
    expect(options.some((a) => a.color === 'red' && a.locos === 1)).toBe(true);
    expect(options.filter((a) => a.locos === gray.length)).toHaveLength(1);
    expect(options.some((a) => a.locos === 0)).toBe(false);
    const s = start();
    s.players[0].hand = hand;
    const a = options.find((a) => a.locos === 1)!;
    const next = applyRailway(s, 0, a);
    expect(next.players[0].points).toBe(RAIL_POINTS[gray.length]);
    expect(next.players[0].trains).toBe(45 - gray.length);
    expect(next.players[0].hand.red).toBe(0);
    expect(next.owners[gray.id]).toBe(0);
    s.players[0].trains = gray.length - 1;
    expect(() => applyRailway(s, 0, a)).toThrow();
  });
  it.each([2, 3, 4, 5])('enforces both parallel-track restrictions for %i players', (n) => {
    const s = start(n),
      id = RAIL_PARALLEL.findIndex((x) => x !== undefined);
    s.owners[id] = 0;
    const other = RAIL_PARALLEL[id]!;
    s.players.forEach((p) => {
      p.hand.loco = 8;
    });
    expect(legal(s).some((a) => a.type === 'claim' && a.route === other)).toBe(false);
    s.active = 1;
    expect(legal(s).some((a) => a.type === 'claim' && a.route === other)).toBe(n >= 4);
  });
  it('draws a short ticket pile, requires a selection and hides it from everyone else', () => {
    const s = start();
    s.ticketDeck = s.ticketDeck.slice(0, 2);
    const choosing = applyRailway(s, 0, { type: 'tickets' }),
      ids = choosing.players[0].offer;
    expect(ids).toHaveLength(2);
    expect(projectRailway(choosing, 0).offer).toEqual(ids);
    expect(projectRailway(choosing, 1).offer).toEqual([]);
    expect(() => applyRailway(choosing, 0, { type: 'keep', ids: [] })).toThrow();
    const next = applyRailway(choosing, 0, { type: 'keep', ids });
    expect(legal(next)).not.toContainEqual({ type: 'tickets' });
  });
  it('gives everyone one last complete turn, including the triggering seat', () => {
    let s = start(3);
    const r = RAIL_ROUTES[0];
    s.players[0].trains = r.length + 2;
    s.players[0].hand.loco = r.length;
    s = applyRailway(
      s,
      0,
      railPayments(s.players[0].hand, r).find((a) => a.locos === r.length)!,
    );
    expect(s.remainingTurns).toBe(3);
    for (const seat of [1, 2, 0]) {
      expect(s.active).toBe(seat);
      s = applyRailway(s, seat, { type: 'blind' });
      expect(s.phase).toBe('second');
      s = applyRailway(s, seat, { type: 'blind' });
    }
    expect(s.phase).toBe('finished');
    expect(s.endReason).toBe('trains');
    expect(s.turns).toBe(4);
  });
  it('counts a cycle plus a branch, excluding disconnected edges and repeated tracks', () => {
    const route = (id: number, a: string, b: string, length: number): RailRoute => ({
      id,
      a,
      b,
      length,
      color: 'gray',
    });
    const got = railLongest([
      route(0, 'A', 'B', 3),
      route(1, 'B', 'C', 2),
      route(2, 'C', 'A', 1),
      route(3, 'A', 'D', 5),
      route(4, 'E', 'F', 6),
    ]);
    expect(got.longest).toBe(11);
    expect(new Set(got.path)).toEqual(new Set([0, 1, 2, 3]));
  });
  it('settles tied trails, both signs of ticket points, competition ranks and public tickets', () => {
    let s = start(2);
    const ticket = RAIL_TICKETS.find((t) => t.a === '上海' && t.b === '福州')!;
    const path = RAIL_ROUTES.filter((r) => r.a === '杭州' && (r.b === '上海' || r.b === '福州'));
    path.forEach((r) => {
      s.owners[r.id] = 0;
    });
    const four = RAIL_ROUTES.find((r) => r.length === 4)!;
    s.owners[four.id] = 1;
    s.players[0].tickets = [ticket.id];
    s.players[1].tickets = [ticket.id];
    s.turns = RAIL_TURN_LIMIT - 1;
    s = applyRailway(applyRailway(s, 0, { type: 'blind' }), 0, { type: 'blind' });
    expect(s.endReason).toBe('limit');
    expect(s.players.map((p) => p.final!.bonus)).toEqual([10, 10]);
    expect(s.players.map((p) => p.final!.ticketPoints)).toEqual([ticket.points, -ticket.points]);
    expect(projectRailway(s, null).players.every((p) => p.tickets?.length === 1)).toBe(true);
    const result = () => railwayEngine.extractMatchResult(s).participants.map((p) => p.rank);
    s.players[1].final!.total = s.players[0].final!.total;
    expect(result()).toEqual([1, 2]);
    s.players[1].final!.completed = 1;
    expect(result()).toEqual([1, 1]);
    s.players[1].final!.longest = 5;
    expect(railwayEngine.extractMatchResult(s).winnerSeatIndex).toBe(1);
  });
  it('ends a full round of forced passes', () => {
    let s = start();
    s.deck = [];
    s.discard = [];
    s.market = [];
    s.ticketDeck = [];
    s.players.forEach((p) => (p.hand = empty()));
    for (const seat of [0, 1]) s = applyRailway(s, seat, { type: 'pass' });
    expect(s.endReason).toBe('blocked');
  });
  it('beginners keep the two shortest offers and both levels build towards the shorter ticket first', () => {
    let s = createRailway(seats(2), random(7));
    s.players[0].offer = [1, 23, 24]; // Long-haul, Shanghai–Fuzhou, Hefei–Changsha.
    expect(railwayEngine.chooseBotAction(s, 0, random(9), 'easy')).toEqual({ type: 'keep', ids: [23, 24] });

    s = start();
    s.players[0].tickets = [1, 23];
    s.players[0].hand = { ...empty(), red: 3, white: 6 };
    const link = RAIL_ROUTES.find((r) => r.a === '杭州' && r.b === '福州')!;
    for (const level of ['easy', 'normal'] as const) {
      expect(railwayEngine.chooseBotAction(s, 0, random(4), level)).toEqual({
        type: 'claim', route: link.id, color: 'red', locos: 0,
      });
    }
  });

  it('regular players detour through Nanchang when the direct link to Fuzhou is occupied', () => {
    const s = start();
    s.players[0].tickets = [23];
    s.players[0].hand = { ...empty(), yellow: 4 };
    const link = (a: string, b: string) => RAIL_ROUTES.find((r) => r.a === a && r.b === b)!.id;
    s.owners[link('杭州', '上海')] = 0;
    s.owners[link('杭州', '福州')] = 1;
    expect(railwayEngine.chooseBotAction(s, 0, () => 0.4, 'normal')).toEqual({
      type: 'claim', route: link('南昌', '杭州'), color: 'yellow', locos: 0,
    });
    expect(railwayEngine.chooseBotAction(s, 0, () => 0.4, 'easy')).toEqual({ type: 'blind' });
  });

  it('regular players only take another ticket when there is time to finish it', () => {
    const s = start();
    s.players[0].tickets = [23];
    for (const [a, b] of [['杭州', '上海'], ['杭州', '福州']])
      s.owners[RAIL_ROUTES.find((r) => r.a === a && r.b === b)!.id] = 0;
    expect(railwayEngine.chooseBotAction(s, 0, () => 0, 'normal')).toEqual({ type: 'tickets' });
    s.players[1].trains = 5;
    expect(railwayEngine.chooseBotAction(s, 0, () => 0, 'normal')?.type).not.toBe('tickets');
  });

  it('bots only observe their own projection and conserve all cards through a full match', () => {
    let s = start(4);
    const rng = random(10);
    const altered = structuredClone(s);
    altered.deck.reverse();
    altered.ticketDeck.reverse();
    altered.players[1].hand = { ...empty(), loco: 4 };
    altered.players[1].tickets.reverse();
    for (const level of ['easy', 'normal', 'hard'] as const) {
      expect(railwayEngine.chooseBotAction(s, 0, random(12), level)).toEqual(
        railwayEngine.chooseBotAction(altered, 0, random(12), level),
      );
    }
    while (s.phase !== 'finished') {
      checkCards(s);
      const a = railwayEngine.chooseBotAction(s, s.active, rng, 'hard')!;
      expect(railActions(projectRailway(s, s.active))).toContainEqual(a);
      s = applyRailway(s, s.active, a, rng);
    }
    checkCards(s);
    expect(s.endReason).toBe('trains');
  });
});
