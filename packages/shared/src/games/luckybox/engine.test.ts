import { afterEach, describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { LB_BOX_CARDS, LB_LINES, LB_NUMBER_CARDS, lbCard, lbDistance } from './data.js';
import { createLbState, lbApply, lbLegalActions, lbMoonPoints, lbScore, luckyboxEngine, projectLb } from './engine.js';
import type { LbPlayer, LbState } from './types.js';

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const seats = (n: number, bots = true): RoomSeat[] =>
  Array.from({ length: n }, (_, i) => ({
    seatIndex: i,
    userId: `u${i}`,
    nickname: `P${i}`,
    avatarId: 'a01',
    isBot: bots,
    isHost: i === 0,
    ready: true,
    connected: true,
  }));

/** Plays a whole game with bots (all seats), returning the final state. */
function playOut(n: number, seed: number, levels: BotLevel[] = ['normal']): LbState {
  const rng = seeded(seed);
  let s = createLbState(seats(n), {}, rng);
  for (let step = 0; step < 5000 && s.phase !== 'finished'; step += 1) {
    const active = luckyboxEngine.getActiveSeats!(s);
    expect(active.length).toBeGreaterThan(0);
    const seat = active[Math.floor(rng() * active.length)];
    const a = luckyboxEngine.chooseBotAction(s, seat, rng, levels[seat % levels.length]);
    expect(a).not.toBeNull();
    s = lbApply(s, seat, a!, rng);
  }
  expect(s.phase).toBe('finished');
  return s;
}

const ORIGINAL_CARD0 = LB_BOX_CARDS[0];
afterEach(() => {
  (LB_BOX_CARDS as unknown as unknown[])[0] = ORIGINAL_CARD0;
});

/** Start a 2-player game and give the player a hand-made box, ready to mark `n`. */
function fixture(n: number, grid: number[], lines = lbCard(0).lines): { s: LbState; p: LbPlayer } {
  const s = createLbState(seats(2, false), {}, seeded(1));
  (LB_BOX_CARDS as unknown as Array<{ grid: number[]; lines: unknown }>)[0] = { id: 0, grid, lines } as never;
  for (const p of s.players) {
    p.boxes = [{ cardId: 0, marks: Array(9).fill(false), claimed: Array(6).fill(false), doneRound: null }];
    p.offer = [];
    p.status = 'mark';
  }
  s.phase = 'play';
  s.revealed = [n];
  s.numberDeck = [9, 9, 9, 9, 9, 9, 9, 9];
  return { s, p: s.players[0] };
}

describe('超级幸运盒子 · 卡牌', () => {
  it('has 60 box cards with 9 squares and 6 line bonuses', () => {
    expect(LB_BOX_CARDS).toHaveLength(60);
    for (const c of LB_BOX_CARDS) {
      expect(c.grid).toHaveLength(9);
      expect(c.grid.every(n => Number.isInteger(n) && n >= 1 && n <= 9)).toBe(true);
      expect(new Set(c.grid).size).toBeGreaterThanOrEqual(8);
      expect(c.lines).toHaveLength(6);
      expect(c.lines.filter((b) => b.kind === 'star').length).toBeLessThanOrEqual(2);
    }
    const perms = LB_BOX_CARDS.filter((c) => new Set(c.grid).size === 9).length;
    expect(perms).toBe(45);
  });

  it('wraps 9 and 1 for lightning', () => {
    expect(lbDistance(9, 1)).toBe(1);
    expect(lbDistance(1, 8)).toBe(2);
    expect(lbDistance(5, 6)).toBe(1);
    expect(lbDistance(2, 9)).toBe(2);
  });
});

describe('超级幸运盒子 · 流程', () => {
  it('drafts 3 of 5, then reveals the first number', () => {
    let s = createLbState(seats(3, false), {}, seeded(7));
    expect(s.players.every((p) => p.offer.length === 5 && p.keep === 3)).toBe(true);
    for (const p of s.players) s = lbApply(s, p.seatIndex, { type: 'draft', keep: p.offer.slice(0, 3) });
    expect(s.phase).toBe('play');
    expect(s.revealed).toHaveLength(1);
    expect(s.players.every((p) => p.boxes.length === 3)).toBe(true);
  });

  it('rejects a bad draft', () => {
    const s = createLbState(seats(2, false), {}, seeded(7));
    expect(() => lbApply(s, 0, { type: 'draft', keep: [s.players[0].offer[0]] })).toThrow();
    expect(() => lbApply(s, 0, { type: 'draft', keep: [999, 998, 997] })).toThrow();
  });

  it('must cross a matching square; may skip only when none matches', () => {
    const grid = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const { s } = fixture(5, grid);
    expect(lbLegalActions(s, 0).some((a) => a.type === 'skip')).toBe(false);
    expect(() => lbApply(s, 0, { type: 'skip' })).toThrow();
    // 4 costs 1 bolt, 1 costs 4 (5→1 is distance 4).
    const after = lbApply(s, 0, { type: 'mark', box: 0, cell: 0 });
    expect(after.players[0].bolts).toBe(0);
  });

  it('pays bolts with wrap-around', () => {
    const { s } = fixture(9, [1, 2, 3, 4, 5, 6, 7, 8, 8], Array(6).fill({ kind: 'moon' }) as never);
    s.players[0].boxes[0].marks = [false, true, true, true, true, true, true, true, true];
    const after = lbApply(s, 0, { type: 'mark', box: 0, cell: 0 });
    expect(after.players[0].bolts).toBe(3);
  });

  it('can decline an unaffordable adjustment and can spend only bolts held before the main mark', () => {
    const { s, p } = fixture(9, [2, 3, 4, 5, 6, 7, 8, 1, 1], Array(6).fill({ kind: 'bolt', n: 2 }));
    p.boxes[0].marks = [false, true, true, false, false, false, false, false, false];
    p.bolts = 1;
    expect(() => lbApply(s, 0, { type: 'mark', box: 0, cell: 0 })).toThrow();
    expect(lbApply(s, 0, { type: 'skip' }).players[0].bolts).toBe(1);
    p.bolts = 2;
    const next = lbApply(s, 0, { type: 'mark', box: 0, cell: 0 });
    expect(next.players[0].stats.boltsUsed).toBe(2);
    expect(next.players[0].bolts).toBe(2);
    expect(next.players[1].bolts).toBe(4);
    expect(() => lbApply(next, 0, { type: 'mark', box: 0, cell: 3 })).toThrow();
  });

  it('chains a number bonus and grants star / bolt / moon', () => {
    const grid = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const lines = [
      { kind: 'num', n: 4 },
      { kind: 'star' },
      { kind: 'moon' },
      { kind: 'bolt', n: 2 },
      { kind: 'wild' },
      { kind: 'moon' },
    ] as never;
    const { s } = fixture(3, grid, lines);
    s.players[0].boxes[0].marks = [true, true, false, false, true, true, false, false, false];
    // Crossing 3 completes row 0 → number 4 (only one target, auto-placed) → completes column 0? no (7 open).
    // 4 then completes row 1 → star.
    const after = lbApply(s, 0, { type: 'mark', box: 0, cell: 2 });
    const p = after.players[0];
    expect(p.boxes[0].marks.slice(0, 6).every(Boolean)).toBe(true);
    expect(p.stars[0]).toBe(1);
    expect(p.status).toBe('done');
  });

  it('lets either of two simultaneous bonuses go first, including on the triggering box', () => {
    const { s, p } = fixture(5, [1, 2, 3, 4, 5, 6, 7, 8, 9], [
      { kind: 'moon' }, { kind: 'wild' }, { kind: 'star' },
      { kind: 'moon' }, { kind: 'num', n: 1 }, { kind: 'bolt', n: 2 },
    ]);
    p.boxes[0].marks = [false, true, false, true, false, true, false, true, false];
    const both = lbApply(s, 0, { type: 'mark', box: 0, cell: 4 });
    expect(both.players[0].pending).toEqual([{ kind: 'wild' }, { kind: 'num', n: 1 }]);
    // The wild can take the only 1, causing the number bonus to expire.
    const wildFirst = lbApply(both, 0, { type: 'bonus', pending: 0, box: 0, cell: 0 });
    expect(wildFirst.players[0].status).toBe('done');
    const numberFirst = lbApply(both, 0, { type: 'bonus', pending: 1, box: 0, cell: 0 });
    expect(numberFirst.players[0].pending).toEqual([{ kind: 'wild' }]);
    expect(() => lbApply(both, 0, { type: 'bonus', pending: 1, box: 0, cell: 2 })).toThrow();
    const chained = lbApply(numberFirst, 0, { type: 'bonus', pending: 0, box: 0, cell: 2 });
    expect(chained.players[0].moons).toBe(1);
    expect(chained.players[0].lastMarks).toEqual([[0, 4], [0, 0], [0, 2]]);
  });

  it('caps even simultaneous stars at three while claiming both lines', () => {
    const { s, p } = fixture(5, [1, 2, 3, 4, 5, 6, 7, 8, 9], Array(6).fill({ kind: 'star' }));
    p.stars[0] = 2;
    p.boxes[0].marks = [false, true, false, true, false, true, false, true, false];
    const next = lbApply(s, 0, { type: 'mark', box: 0, cell: 4 });
    expect(next.players[0].stars).toEqual([3, 0, 0, 0]);
    expect(next.players[0].boxes[0].claimed).toEqual([false, true, false, false, true, false]);
    expect(lbScore(next, next.players[0]).stars).toBe(9);
    expect(next.logs.at(-1)?.text.match(/星星/g)).toHaveLength(1);
  });

  it('caps stars in a restored room on projection and on the next action', () => {
    const { s, p } = fixture(1, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    s.round = 2;
    p.stars = [5, 4, 0, 0];
    expect(projectLb(s, 0).players[0].stars).toEqual([3, 3, 0, 0]);
    const next = lbApply(s, 0, { type: 'mark', box: 0, cell: 0 });
    expect(next.players[0].stars).toEqual([3, 3, 0, 0]);
    expect(lbScore(next, next.players[0]).stars).toBe(18);
    expect(p.stars).toEqual([5, 4, 0, 0]);
  });

  it.each([[1, 15], [2, 12], [3, 10], [4, 8]])('scores and removes full boxes in round %i', (round, points) => {
    const { s, p } = fixture(9, [1, 2, 3, 4, 5, 6, 7, 8, 9], Array(6).fill({ kind: 'moon' }));
    p.boxes[0].marks = [true, true, true, true, true, true, true, true, false];
    s.round = round;
    s.numberDeck = [];
    s.revealed = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    let next = lbApply(s, 0, { type: 'mark', box: 0, cell: 8 });
    expect(lbScore(next, next.players[0]).boxes).toBe(points);
    next = lbApply(next, 1, { type: 'mark', box: 0, cell: 8 });
    expect(next.players[0].boxPoints[round - 1]).toBe(points);
    expect(lbScore(next, next.players[0]).boxes).toBe(points);
    expect(next.players[0].boxes).toHaveLength(0);
    expect(next.players[1].boxes[0].marks[8]).toBe(true);
    if (round === 4) {
      expect(next.phase).toBe('finished');
      expect(next.players[0].offer).toEqual([]);
    } else {
      expect(next.phase).toBe('draft');
      expect(next.players[0].offer).toHaveLength(3);
      expect(next.players[0].keep).toBe(1);
    }
  });

  it('moon majority: +6 / −6, ties take the full amount, no penalty at 2 players', () => {
    const mk = (m: number[]) => ({ players: m.map((moons) => ({ moons })) }) as never;
    expect(lbMoonPoints(mk([3, 1, 1]), { moons: 3 })).toBe(6);
    expect(lbMoonPoints(mk([3, 1, 1]), { moons: 1 })).toBe(-6);
    expect(lbMoonPoints(mk([3, 3, 0]), { moons: 3 })).toBe(6);
    expect(lbMoonPoints(mk([2, 0]), { moons: 0 })).toBe(0);
    expect(lbMoonPoints(mk([2, 0]), { moons: 2 })).toBe(6);
    expect(lbMoonPoints(mk([0, 0]), { moons: 0 })).toBe(6);
    expect(lbMoonPoints(mk([2, 2, 2]), { moons: 2 })).toBe(0);
    expect(Array.from({ length: 8 }, (_, moons) => lbMoonPoints(mk([moons]), { moons })))
      .toEqual([-6, -2, 0, 1, 3, 6, 10, 10]);
  });

  it('rounds leftover crosses down once over all incomplete boxes', () => {
    const { s, p } = fixture(1, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    p.boxes[0].marks[0] = true;
    p.boxes.push({ ...p.boxes[0], marks: [true, true, true, false, false, false, false, false, false] });
    expect(lbScore(s, p).leftover).toBe(2);
    p.boxes[1].marks[3] = true;
    expect(lbScore(s, p).leftover).toBe(2);
  });

  it('ranks equal scores by moons and preserves joint ranks below first place', () => {
    const s = createLbState(seats(5), {}, seeded(12));
    s.phase = 'play';
    s.round = 4;
    s.revealed = Array(9).fill(1);
    for (const [i, p] of s.players.entries()) {
      p.moons = [2, 3, 3, 1, 1][i];
      p.boxPoints[0] = [30, 24, 24, 30, 30][i];
      p.status = 'done';
      p.offer = [];
    }
    s.players[0].status = 'mark';
    const end = lbApply(s, 0, { type: 'skip' });
    expect(end.winnerSeatIndices).toEqual([1, 2]);
    expect(luckyboxEngine.extractMatchResult(end).participants.map(p => [p.seatIndex, p.score, p.rank]))
      .toEqual([[1, 30, 1], [2, 30, 1], [0, 30, 3], [3, 24, 4], [4, 24, 4]]);
  });

  it('shuffles the discard mid-deal at 12 seats and conserves every physical card', () => {
    const rng = seeded(72);
    let s = createLbState(seats(12), {}, rng);
    expect(s.boxSets).toBe(2);
    expect(s.boxDeckCount).toBe(60);
    const oneToNine = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    expect(LB_NUMBER_CARDS).toEqual([...oneToNine, ...oneToNine]);
    let refills = 0;
    const rounds: number[] = [];
    while (s.phase !== 'finished') {
      const i = luckyboxEngine.getActiveSeats!(s)[0];
      const a = luckyboxEngine.chooseBotAction(s, i, rng, 'easy')!;
      const next = lbApply(s, i, a, rng);
      if (s.phase === 'draft' && next.phase === 'play') {
        rounds.push(next.round);
        const numbers = [...next.revealed, ...next.numberDeck];
        expect(numbers).toHaveLength(9);
        for (const n of numbers) expect(numbers.filter(v => v === n).length).toBeLessThanOrEqual(2);
      }
      if (s.phase === 'play' && next.phase === 'draft') {
        const recycled = new Set([...s.boxDiscard, ...s.players.flatMap(p => p.boxes.map(b => b.cardId))]);
        const offers = next.players.flatMap(p => p.offer);
        expect(offers).toHaveLength(36);
        if (s.boxDeck.length < 36) {
          refills++;
          expect(offers.slice(0, s.boxDeck.length)).toEqual(s.boxDeck);
          expect(offers.slice(s.boxDeck.length).every(id => recycled.has(id))).toBe(true);
        }
        const cards = [...offers, ...next.boxDeck, ...next.boxDiscard, ...next.players.flatMap(p => p.boxes.map(b => b.cardId))];
        expect(cards.sort((a, b) => a - b)).toEqual(Array.from({ length: 120 }, (_, id) => id));
      }
      s = next;
    }
    expect(rounds).toEqual([1, 2, 3, 4]);
    expect(refills).toBeGreaterThan(0);
  });

  it('projects only the viewer’s offer during both drafts and hides live decks from all seats and spectators', () => {
    const rng = seeded(3);
    let s = createLbState(seats(3).map(p => ({ ...p, seatIndex: p.seatIndex * 2 + 1 })), {}, rng);
    const check = () => {
      for (const seat of [null, 1, 3, 5]) {
        const v = projectLb(s, seat);
        expect([v.numberDeck, v.boxDeck, v.boxDiscard]).toEqual([[], [], []]);
        expect(v.numberDeckCount).toBe(s.numberDeck.length);
        for (const [i, p] of s.players.entries()) {
          expect(v.players[i].offer).toEqual(p.seatIndex === seat ? p.offer : p.offer.map(() => -1));
        }
      }
    };
    check();
    while (s.round === 1) {
      const seat = luckyboxEngine.getActiveSeats!(s)[0];
      const a = luckyboxEngine.chooseBotAction(s, seat, rng, 'easy')!;
      s = lbApply(s, seat, a, rng);
      if (s.boxDiscard.length && (s.phase === 'draft' || s.revealed.length === 1)) check();
    }
    check();
  });

  it('chooses identical actions when only hidden identities or deck order change', () => {
    const rng = seeded(10);
    let s = createLbState(seats(3), {}, rng);
    for (let step = 0; step < 4; step++) {
      const i = luckyboxEngine.getActiveSeats!(s)[0];
      const other = structuredClone(s);
      other.numberDeck.reverse();
      other.boxDeck.reverse();
      other.boxDiscard.reverse();
      for (const p of other.players) {
        if (p.seatIndex !== i && p.offer.length) {
          [p.offer[0], other.boxDeck[0]] = [other.boxDeck[0], p.offer[0]];
        }
      }
      expect(projectLb(other, i)).toEqual(projectLb(s, i));
      for (const level of ['easy', 'normal', 'hard'] as const) {
        expect(luckyboxEngine.chooseBotAction(other, i, seeded(1), level))
          .toEqual(luckyboxEngine.chooseBotAction(s, i, seeded(1), level));
      }
      s = lbApply(s, i, luckyboxEngine.chooseBotAction(s, i, rng, 'normal')!, rng);
    }
  });
});

describe('超级幸运盒子 · 自对弈', () => {
  it('finishes games at every player count', () => {
    for (const n of [1, 2, 3, 4, 6, 7, 9, 12]) {
      const s = playOut(n, 100 + n, ['easy', 'normal', 'hard']);
      expect(s.players.every((p) => p.final !== null)).toBe(true);
      expect(s.winnerSeatIndices.length).toBeGreaterThan(0);
      expect(s.boxSets).toBe(n > 6 ? 2 : 1);
      const r = luckyboxEngine.extractMatchResult(s);
      expect(r.participants).toHaveLength(n);
    }
  });

  it('keeps every line bonus claimed at most once and full boxes scored once', () => {
    for (let k = 0; k < 20; k += 1) {
      const s = playOut(4, 500 + k, ['hard']);
      for (const p of s.players) {
        expect(p.stats.filled * 8).toBeLessThanOrEqual(p.final!.boxes);
        for (const b of p.boxes) expect(b.claimed.filter(Boolean).length).toBeLessThanOrEqual(LB_LINES.length);
      }
    }
  });
});
