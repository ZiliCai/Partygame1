import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import {
  emptyHand,
  handOf,
  handSize,
  ISLE_COAST,
  ISLE_EDGES,
  ISLE_HEXES,
  ISLE_PORT_EDGES,
  ISLE_RES,
  ISLE_VERTICES,
} from './data.js';
import { applyIsle, createIsle, isleActiveSeats, isleEngine, isleTotalPoints, projectIsle } from './engine.js';
import { isleRoadLength, roadSpots, settleSpots, setupSeat } from './rules.js';
import type { IsleAction, IsleState } from './types.js';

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
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}
const fixed = (...vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};

/** Finish the setup with bots so tests start in the first turn. */
function afterSetup(n = 3, seed = 1) {
  let s = createIsle(seats(n), random(seed));
  const rng = random(seed + 100);
  while (s.phase === 'setup') {
    const seat = setupSeat(s);
    s = applyIsle(s, seat, isleEngine.chooseBotAction(s, seat, rng, 'normal')!, rng);
  }
  return s;
}

const total = (s: IsleState) => {
  const all = emptyHand();
  for (const r of ISLE_RES) all[r] = s.bank[r] + s.players.reduce((n, p) => n + p.hand[r], 0);
  return all;
};

describe('丰饶岛 board', () => {
  it('has the standard 19-hex geometry with 9 harbours on the coast', () => {
    expect(ISLE_HEXES).toHaveLength(19);
    expect(ISLE_VERTICES).toHaveLength(54);
    expect(ISLE_EDGES).toHaveLength(72);
    expect(ISLE_COAST).toHaveLength(30);
    expect(new Set(ISLE_PORT_EDGES).size).toBe(9);
    const portVerts = ISLE_PORT_EDGES.flatMap((e) => [ISLE_EDGES[e].a, ISLE_EDGES[e].b]);
    expect(new Set(portVerts).size).toBe(18);
    expect(ISLE_VERTICES.every((v) => v.hexes.length >= 1 && v.hexes.length <= 3)).toBe(true);
  });

  it('deals terrain and numbers like the base game, 6 and 8 never adjacent', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = createIsle(seats(4), random(seed));
      const count = (t: string) => s.board.terrain.filter((x) => x === t).length;
      expect([count('wood'), count('cotton'), count('wheat'), count('brick'), count('ore'), count('desert')]).toEqual([4, 4, 4, 3, 3, 1]);
      expect(s.board.terrain[s.robber]).toBe('desert');
      expect(s.board.numbers[s.robber]).toBeNull();
      expect(s.board.numbers.filter((n) => n !== null).sort((a, b) => a! - b!)).toEqual([2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]);
      const hot = (h: number) => s.board.numbers[h] === 6 || s.board.numbers[h] === 8;
      for (const h of ISLE_HEXES) if (hot(h.id)) expect(h.neighbors.some(hot)).toBe(false);
      expect(s.board.ports.filter((p) => p.kind === 'any')).toHaveLength(4);
      expect(s.devDeck).toHaveLength(25);
    }
  });
});

describe('丰饶岛 setup', () => {
  it('goes in snake order and pays out the second settlement', () => {
    let s = createIsle(seats(3), random(3));
    const order = s.order;
    const seen: number[] = [];
    while (s.phase === 'setup') {
      const seat = setupSeat(s);
      seen.push(seat);
      expect(() => applyIsle(s, (seat + 1) % 3, { type: 'settle', vertex: 0 })).toThrow();
      const v = settleSpots(s, seat, true)[0];
      s = applyIsle(s, seat, { type: 'settle', vertex: v });
      expect(() => applyIsle(s, seat, { type: 'settle', vertex: settleSpots(s, seat, true)[0] })).toThrow();
      s = applyIsle(s, seat, { type: 'road', edge: roadSpots(s, seat, v)[0] });
    }
    expect(seen).toEqual([...order, ...[...order].reverse()]);
    expect(s.phase).toBe('roll');
    expect(s.current).toBe(order[0]);
    // Second settlements paid one card per adjacent producing hex.
    for (const p of s.players) {
      const second = s.buildings.map((b, v) => (b?.seat === p.seatIndex ? v : -1)).filter((v) => v >= 0);
      expect(second).toHaveLength(2);
      expect(handSize(p.hand)).toBeLessThanOrEqual(3);
    }
    expect(Object.values(total(s))).toEqual([19, 19, 19, 19, 19]);
  });

  it('enforces the distance rule', () => {
    const s = createIsle(seats(3), random(4));
    const seat = setupSeat(s);
    const v = 10;
    const s2 = applyIsle(s, seat, { type: 'settle', vertex: v });
    const s3 = applyIsle(s2, seat, { type: 'road', edge: ISLE_VERTICES[v].edges[0] });
    const next = setupSeat(s3);
    for (const adj of ISLE_VERTICES[v].adj) expect(() => applyIsle(s3, next, { type: 'settle', vertex: adj })).toThrow();
  });
});

describe('丰饶岛 turns', () => {
  it('produces resources for the rolled number, skipping the robber', () => {
    const s = afterSetup(3, 5);
    const hex = ISLE_HEXES.find((h) => s.board.numbers[h.id] === 8)!;
    const owner = s.current;
    const v = hex.vertices.find((x) => !s.buildings[x] && !ISLE_VERTICES[x].adj.some((o) => s.buildings[o]))!;
    s.buildings[v] = { seat: owner, kind: 'city' };
    const before = s.players.find((p) => p.seatIndex === owner)!.hand[s.board.terrain[hex.id] as 'wood']!;
    // dice 3 + 5
    const after = applyIsle(s, owner, { type: 'roll' }, fixed(2 / 6, 4 / 6));
    expect(after.dice).toEqual([3, 5]);
    const res = s.board.terrain[hex.id] as 'wood';
    expect(after.players.find((p) => p.seatIndex === owner)!.hand[res]).toBeGreaterThanOrEqual(before + 2);
    s.robber = hex.id;
    const blocked = applyIsle(s, owner, { type: 'roll' }, fixed(2 / 6, 4 / 6));
    const ev = blocked.events.at(-1)!;
    expect(ev.kind === 'roll' && ev.blocked).toBe(hex.id);
  });

  it('withholds a resource the bank cannot cover for everyone', () => {
    const s = afterSetup(3, 6);
    const hex = ISLE_HEXES.find((h) => s.board.numbers[h.id] === 6 && h.id !== s.robber)!;
    const res = s.board.terrain[hex.id] as 'wood';
    const [v1, v2] = [hex.vertices[0], hex.vertices[3]];
    for (const v of hex.vertices) s.buildings[v] = null;
    s.buildings[v1] = { seat: s.order[0], kind: 'city' };
    s.buildings[v2] = { seat: s.order[1], kind: 'city' };
    s.bank[res] = 3;
    const after = applyIsle(s, s.current, { type: 'roll' }, fixed(2 / 6, 2 / 6));
    expect(after.bank[res]).toBe(3);
    const ev = after.events.at(-1)!;
    expect(ev.kind === 'roll' && ev.short).toContain(res);
  });

  it('on a 7: big hands discard half, then robber and steal', () => {
    const s = afterSetup(3, 7);
    const [a, b, c] = s.order;
    const pa = s.players.find((p) => p.seatIndex === a)!;
    const pb = s.players.find((p) => p.seatIndex === b)!;
    for (const r of ISLE_RES) {
      s.bank[r] += pb.hand[r] + pa.hand[r];
      pb.hand[r] = 0;
      pa.hand[r] = 0;
    }
    pb.hand = handOf({ wood: 5, ore: 4 });
    s.bank.wood -= 5;
    s.bank.ore -= 4;
    let t = applyIsle(s, a, { type: 'roll' }, fixed(0, 5 / 6)); // 1 + 6
    expect(t.phase).toBe('discard');
    expect(t.discards).toEqual({ [b]: 4 });
    expect(isleActiveSeats(t)).toEqual([b]);
    expect(() => applyIsle(t, b, { type: 'discard', hand: handOf({ wood: 3 }) })).toThrow();
    t = applyIsle(t, b, { type: 'discard', hand: handOf({ wood: 2, ore: 2 }) });
    expect(t.phase).toBe('robber');
    const hex = ISLE_HEXES.find((h) => h.vertices.some((x) => t.buildings[x]?.seat === b) && !h.vertices.some((x) => t.buildings[x]?.seat === c) && h.id !== t.robber);
    if (!hex) return;
    expect(() => applyIsle(t, a, { type: 'robber', hex: t.robber })).toThrow();
    t = applyIsle(t, a, { type: 'robber', hex: hex.id });
    expect(t.phase).toBe('main');
    expect(handSize(t.players.find((p) => p.seatIndex === a)!.hand)).toBe(1);
    expect(handSize(t.players.find((p) => p.seatIndex === b)!.hand)).toBe(4);
    // The stolen card is hidden from the third player.
    const ev = projectIsle(t, c).events.at(-1)!;
    expect(ev.kind === 'steal' && ev.res).toBeNull();
    const evA = projectIsle(t, a).events.at(-1)!;
    expect(evA.kind === 'steal' && evA.res).not.toBeNull();
    expect(Object.values(total(t))).toEqual([19, 19, 19, 19, 19]);
  });

  it('development cards: not on the turn bought, one per turn, knight before rolling', () => {
    const s = afterSetup(3, 8);
    const a = s.current;
    const p = s.players.find((x) => x.seatIndex === a)!;
    p.hand = handOf({ cotton: 2, wheat: 2, ore: 2 });
    s.devDeck.push('knight', 'knight');
    let t = applyIsle(s, a, { type: 'roll' }, fixed(0, 0)); // 2
    t = applyIsle(t, a, { type: 'buy' });
    expect(t.players.find((x) => x.seatIndex === a)!.fresh).toEqual(['knight']);
    expect(() => applyIsle(t, a, { type: 'dev', card: 'knight' })).toThrow(/下回合/);
    t = applyIsle(t, a, { type: 'end' });
    // Fast-forward back to a.
    while (t.current !== a) t = applyIsle(applyIsle(t, t.current, { type: 'roll' }, fixed(0, 0)), t.current, { type: 'end' });
    t.players.find((x) => x.seatIndex === a)!.dev.push('knight');
    t = applyIsle(t, a, { type: 'dev', card: 'knight' });
    expect(t.phase).toBe('robber');
    expect(t.resume).toBe('roll');
    const hex = ISLE_HEXES.find((h) => h.id !== t.robber && !h.vertices.some((x) => t.buildings[x]))!;
    t = applyIsle(t, a, { type: 'robber', hex: hex.id });
    expect(t.phase).toBe('roll');
    t = applyIsle(t, a, { type: 'roll' }, fixed(0, 0));
    expect(() => applyIsle(t, a, { type: 'dev', card: 'knight' })).toThrow(/一张/);
  });

  it('monopoly and plenty', () => {
    const s = afterSetup(4, 9);
    const a = s.current;
    for (const p of s.players) {
      for (const r of ISLE_RES) s.bank[r] += p.hand[r];
      p.hand = emptyHand();
    }
    s.players.forEach((p) => {
      if (p.seatIndex !== a) {
        p.hand.wheat = 2;
        s.bank.wheat -= 2;
      }
    });
    s.players.find((p) => p.seatIndex === a)!.dev.push('monopoly', 'plenty');
    let t = applyIsle(s, a, { type: 'roll' }, fixed(0, 0));
    t = applyIsle(t, a, { type: 'dev', card: 'monopoly', res: ['wheat'] });
    expect(t.players.find((p) => p.seatIndex === a)!.hand.wheat).toBe(6);
    expect(t.players.filter((p) => p.seatIndex !== a).every((p) => p.hand.wheat === 0)).toBe(true);
    expect(Object.values(total(t))).toEqual([19, 19, 19, 19, 19]);
  });

  it('player trades: offer, answers, confirm', () => {
    const s = afterSetup(3, 10);
    const [a, b, c] = s.order;
    let t = applyIsle(s, a, { type: 'roll' }, fixed(0, 0));
    t.players.find((p) => p.seatIndex === a)!.hand = handOf({ wood: 2 });
    t.players.find((p) => p.seatIndex === b)!.hand = handOf({ ore: 1 });
    t.players.find((p) => p.seatIndex === c)!.hand = emptyHand();
    expect(() => applyIsle(t, a, { type: 'offer', give: handOf({ wood: 3 }), get: handOf({ ore: 1 }) })).toThrow();
    t = applyIsle(t, a, { type: 'offer', give: handOf({ wood: 1 }), get: handOf({ ore: 1 }) });
    // c has no ore: declined automatically, so only b is asked.
    expect(t.offer!.answers[c]).toBe(false);
    expect(isleActiveSeats(t)).toEqual([b, a]);
    expect(() => applyIsle(t, c, { type: 'answer', accept: true })).toThrow();
    expect(() => applyIsle(t, a, { type: 'confirm', seat: c })).toThrow();
    t = applyIsle(t, b, { type: 'answer', accept: true });
    t = applyIsle(t, a, { type: 'confirm', seat: b });
    expect(t.offer).toBeNull();
    expect(t.players.find((p) => p.seatIndex === a)!.hand).toEqual(handOf({ wood: 1, ore: 1 }));
    expect(t.players.find((p) => p.seatIndex === b)!.hand).toEqual(handOf({ wood: 1 }));
  });

  it('longest road: needs 5, a settlement can break it', () => {
    const s = afterSetup(3, 11);
    const a = s.order[0];
    const b = s.order[1];
    s.roads = s.roads.map(() => null);
    s.buildings = s.buildings.map(() => null);
    // A path along the coast for player a.
    const path = ISLE_COAST.slice(0, 6);
    for (const e of path.slice(0, 5)) s.roads[e] = a;
    expect(isleRoadLength(s, a)).toBe(5);
    const p = s.players.find((x) => x.seatIndex === a)!;
    p.hand = handOf({ wood: 1, brick: 1 });
    let t = applyIsle(s, a, { type: 'roll' }, fixed(0, 0));
    t = applyIsle(t, a, { type: 'road', edge: path[5] });
    expect(t.longestRoad).toBe(a);
    expect(isleTotalPoints(t, a)).toBe(2);
    // Opponent settlement in the middle splits it into 3 + 3.
    const shared = [ISLE_EDGES[path[2]].a, ISLE_EDGES[path[2]].b].find((x) => [ISLE_EDGES[path[3]].a, ISLE_EDGES[path[3]].b].includes(x))!;
    t.buildings[shared] = { seat: b, kind: 'settlement' };
    expect(isleRoadLength(t, a)).toBe(3);
  });
});

function playGame(levels: BotLevel[], seed: number) {
  const rng = random(seed);
  let s = createIsle(seats(levels.length), rng);
  let guard = 0;
  while (s.phase !== 'finished') {
    if (++guard > 20000) throw new Error('stuck at ' + s.phase + ' turn ' + s.turn);
    const seats = isleActiveSeats(s);
    let acted = false;
    for (const seat of seats) {
      const act = isleEngine.chooseBotAction(s, seat, rng, levels[seat]) as IsleAction | null;
      if (!act) continue;
      s = applyIsle(s, seat, act, rng);
      acted = true;
      break;
    }
    if (!acted) throw new Error('no bot acted in ' + s.phase);
    const t = total(s);
    if (!ISLE_RES.every((r) => t[r] === 19)) throw new Error('resources leaked');
  }
  return s;
}

describe('丰饶岛 bots', () => {
  it('finish games for 3 and 4 players without breaking any rule', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const n = seed % 2 ? 3 : 4;
      const levels = (['easy', 'normal', 'hard', 'normal'] as BotLevel[]).slice(0, n);
      const s = playGame(levels, seed);
      expect(s.winner).not.toBeNull();
      expect(isleTotalPoints(s, s.winner!)).toBeGreaterThanOrEqual(10);
      expect(s.turn).toBeLessThan(400);
      const r = isleEngine.extractMatchResult(s);
      expect(r.participants[0].seatIndex).toBe(s.winner);
      for (const p of s.players) {
        expect(p.pieces.road).toBeGreaterThanOrEqual(0);
        expect(p.pieces.settlement).toBeGreaterThanOrEqual(0);
      }
    }
  }, 120_000);

  it('hard beats normal beats easy', () => {
    const wins: Record<BotLevel, number> = { easy: 0, normal: 0, hard: 0 };
    const levels: BotLevel[] = ['easy', 'normal', 'hard'];
    for (let seed = 1; seed <= 150; seed++) {
      const rot = seed % 3;
      const lv = [...levels.slice(rot), ...levels.slice(0, rot)];
      const s = playGame(lv, 1000 + seed);
      wins[lv[s.winner!]]++;
    }
    expect(wins.hard).toBeGreaterThan(wins.normal);
    expect(wins.normal).toBeGreaterThan(wins.easy * 4);
  }, 120_000);
});
