import { describe, it, expect } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { SIX_CARDS, sixPenalty, sixSum } from './data.js';
import { applySixth, createSixth, projectSixth, sixActiveSeats, sixTargetRow, sixthEngine } from './engine.js';
import type { SixState } from './types.js';

function seats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, seatIndex) => ({
    seatIndex,
    userId: String(seatIndex),
    nickname: '测试' + seatIndex,
    avatarId: 'a01',
    isBot: true,
    isHost: seatIndex === 0,
    ready: true,
    connected: true,
  }));
}
function random(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function play(n: number, seed: number, levels: BotLevel[]) {
  const rng = random(seed);
  let s = createSixth(seats(n), rng);
  let steps = 0;
  while (s.phase !== 'finished') {
    const seat = sixActiveSeats(s)[0];
    const action = sixthEngine.chooseBotAction(s, seat, rng, levels[seat % levels.length]);
    expect(action).not.toBeNull();
    const before = s;
    s = applySixth(s, seat, action!, rng);
    if (s.last && s.last !== before.last) {
      // Every card that entered the table this turn is accounted for.
      const t = s.last;
      expect(t.steps.map((x) => x.card)).toEqual([...t.plays.map((x) => x.card)].sort((a, b) => a - b));
      const inBefore = t.before.flat().length + t.plays.length;
      const taken = t.steps.reduce((k, x) => k + x.took.length, 0);
      expect(t.after.flat().length).toBe(inBefore - taken);
      for (const r of t.after) expect(r.length).toBeLessThanOrEqual(5);
    }
    if (++steps > 20000) throw new Error('stuck');
  }
  return s;
}

describe('谁是牛头王', () => {
  it('card penalties add up to 171', () => {
    const all = Array.from({ length: SIX_CARDS }, (_, i) => i + 1);
    expect(sixSum(all)).toBe(171);
    expect([sixPenalty(55), sixPenalty(11), sixPenalty(10), sixPenalty(5), sixPenalty(7)]).toEqual([7, 5, 3, 2, 1]);
  });

  it('deals 10 cards each and 4 row starters, no duplicates', () => {
    const s = createSixth(seats(10), random(1));
    const all = [...s.rows.flat(), ...s.players.flatMap((p) => p.hand)];
    expect(all.length).toBe(104);
    expect(new Set(all).size).toBe(104);
    expect(() => createSixth(seats(11), random(1))).toThrow();
  });

  it('a card joins the row with the highest smaller end', () => {
    expect(sixTargetRow([[10], [20], [30], [5]], 25)).toBe(1);
    expect(sixTargetRow([[10], [20], [30], [5]], 3)).toBe(-1);
    expect(sixTargetRow([[10], [20], [30], [5]], 99)).toBe(2);
  });

  function fixed(rows: number[][], hands: number[][]): SixState {
    const s = createSixth(seats(hands.length), random(2));
    s.rows = rows;
    s.players.forEach((p, i) => (p.hand = hands[i]));
    s.seen = rows.flat();
    return s;
  }

  it('the sixth card collects the five before it', () => {
    let s = fixed([[1, 2, 3, 4, 10], [50], [60], [70]], [[11, 90], [80, 91]]);
    s = applySixth(s, 0, { type: 'play', card: 11 });
    expect(s.players[0].hand).toEqual([11, 90]); // hidden until everyone chose
    s = applySixth(s, 1, { type: 'play', card: 80 });
    expect(s.rows[0]).toEqual([11]);
    expect(s.players[0].score).toBe(1 + 1 + 1 + 1 + 3);
    expect(s.rows[3]).toEqual([70, 80]);
    expect(s.last!.steps[0]).toMatchObject({ seat: 0, card: 11, row: 0, reason: 'sixth' });
    expect(s.events).toEqual([
      { kind: 'take', round: 1, turn: 1, seat: 0, card: 11, row: 0, took: [1, 2, 3, 4, 10], reason: 'sixth', gained: 7 },
    ]);
  });

  it('a card lower than every row waits for its owner to pick a row, then the rest resolve', () => {
    let s = fixed([[20, 55], [30], [40, 41], [50]], [[3, 90], [35, 91], [42, 92]]);
    s = applySixth(s, 1, { type: 'play', card: 35 });
    s = applySixth(s, 2, { type: 'play', card: 42 });
    s = applySixth(s, 0, { type: 'play', card: 3 });
    expect(s.phase).toBe('pick');
    expect(sixActiveSeats(s)).toEqual([0]);
    expect(s.queue.map((q) => q.card)).toEqual([3, 35, 42]);
    expect(() => applySixth(s, 1, { type: 'row', row: 0 })).toThrow();
    s = applySixth(s, 0, { type: 'row', row: 0 });
    expect(s.players[0].score).toBe(3 + 7);
    expect(s.rows).toEqual([[3], [30, 35], [40, 41, 42], [50]]);
    expect(s.phase).toBe('select');
    expect(s.turn).toBe(2);
  });

  it('a player may change a hidden choice until the last card is down', () => {
    let s = fixed([[20], [30], [40], [50]], [[21, 22], [31, 32]]);
    s = applySixth(s, 0, { type: 'play', card: 21 });
    s = applySixth(s, 0, { type: 'play', card: 22 });
    expect(sixActiveSeats(s)).toEqual([1]);
    s = applySixth(s, 1, { type: 'play', card: 31 });
    expect(s.rows[0]).toEqual([20, 22]);
  });

  it('others never see your hand or your hidden choice', () => {
    let s = createSixth(seats(3), random(3));
    s = applySixth(s, 0, { type: 'play', card: s.players[0].hand[0] });
    const v = projectSixth(s, 1);
    expect(v.hand).toEqual(s.players[1].hand);
    expect(v.chosen).toBeNull();
    expect(v.players[0]).not.toHaveProperty('hand');
    expect(v.players[0]).not.toHaveProperty('chosen');
    expect(v.players[0].ready).toBe(true);
    expect(JSON.stringify(projectSixth(s, null))).not.toContain('"hand":[');
  });

  it('bot games finish for every table size and penalties are conserved each round', () => {
    for (let n = 2; n <= 10; n++) {
      const s = play(n, 100 + n, ['hard', 'normal', 'easy']);
      expect(s.players.some((p) => p.score >= 66)).toBe(true);
      for (const p of s.players) expect(p.history.reduce((a, b) => a + b, 0)).toBe(p.score);
      const ev = s.events!;
      expect(ev.length).toBeLessThanOrEqual(24);
      expect(ev[ev.length - 1]).toMatchObject({ kind: 'round', round: s.round });
      for (const e of ev) if (e.kind === 'take') expect(e.gained).toBe(sixSum(e.took));
      const best = Math.min(...s.players.map((p) => p.score));
      expect(s.winners.length).toBeGreaterThan(0);
      for (const w of s.winners) expect(s.players.find((p) => p.seatIndex === w)!.score).toBe(best);
      const r = sixthEngine.extractMatchResult(s);
      expect(r.participants[0].score).toBe(best);
      expect(r.participants[0].rank).toBe(1);
    }
  }, 120_000);

  it('harder bots collect fewer penalty points', () => {
    const avg: Record<BotLevel, number[]> = { easy: [], normal: [], hard: [] };
    for (let g = 0; g < 24; g++) {
      const levels: BotLevel[] = (['easy', 'normal', 'hard', 'normal', 'hard', 'easy'] as BotLevel[]).slice(g % 3, (g % 3) + 4);
      const s = play(4, 900 + g, levels);
      s.players.forEach((p) => avg[levels[p.seatIndex]].push(p.score / s.round));
    }
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(avg.hard)).toBeLessThan(mean(avg.normal));
    expect(mean(avg.normal)).toBeLessThan(mean(avg.easy));
  }, 120_000);
});
