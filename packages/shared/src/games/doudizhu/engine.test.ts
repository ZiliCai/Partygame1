import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import { ddzBeats, ddzCombos, ddzFindPlays, ddzPick } from './combos.js';
import { doudizhuEngine } from './engine.js';
import { applyDdzAction } from './rules.js';
import type { DdzState } from './types.js';

/** Card id for an order (0 = 3 … 12 = 2) in a suit (0..3); 52 / 53 are the jokers. */
const c = (order: number, suit = 0) => suit * 13 + order;
const kinds = (cards: number[]) => ddzCombos(cards).map((x) => x.kind);

function seats(n = 3, bots = true): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i,
    userId: `u${i}`,
    nickname: `玩家${i}`,
    avatarId: 'a01',
    isBot: bots,
    isHost: i === 0,
    ready: true,
    connected: true,
  }));
}

function seeded(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

describe('斗地主 hand types', () => {
  it('reads every basic shape', () => {
    expect(kinds([c(0)])).toEqual(['single']);
    expect(kinds([c(5), c(5, 1)])).toEqual(['pair']);
    expect(kinds([52, 53])).toEqual(['rocket']);
    expect(kinds([52, 52 - 1])).toEqual([]);
    expect(kinds([c(4), c(4, 1), c(4, 2)])).toEqual(['triple']);
    expect(kinds([c(4), c(4, 1), c(4, 2), c(9)])).toEqual(['triple1']);
    expect(kinds([c(4), c(4, 1), c(4, 2), c(9), c(9, 1)])).toEqual(['triple2']);
    expect(kinds([c(4), c(4, 1), c(4, 2), c(4, 3)])).toEqual(['bomb']);
    expect(kinds([c(0), c(1), c(2), c(3), c(4)])).toEqual(['straight']);
    expect(kinds([c(7), c(8), c(9), c(10), c(11)])).toEqual(['straight']);
    // 2 can't be in a straight.
    expect(kinds([c(8), c(9), c(10), c(11), c(12)])).toEqual([]);
    expect(kinds([c(0), c(0, 1), c(1), c(1, 1), c(2), c(2, 1)])).toEqual(['pairs']);
    expect(kinds([c(0), c(0, 1), c(1), c(1, 1)])).toEqual([]);
    expect(kinds([c(3), c(3, 1), c(3, 2), c(4), c(4, 1), c(4, 2)])).toEqual(['plane']);
    expect(kinds([c(3), c(3, 1), c(3, 2), c(4), c(4, 1), c(4, 2), c(0), c(9)])).toEqual(['plane1']);
    expect(kinds([c(3), c(3, 1), c(3, 2), c(4), c(4, 1), c(4, 2), c(0), c(0, 1), c(9), c(9, 1)])).toEqual(['plane2']);
    expect(kinds([c(6), c(6, 1), c(6, 2), c(6, 3), c(0), c(1)])).toEqual(['four2']);
    expect(kinds([c(6), c(6, 1), c(6, 2), c(6, 3), c(0), c(0, 1), c(1), c(1, 1)])).toEqual(['four22']);
    expect(kinds([c(0), c(1)])).toEqual([]);
  });

  it('compares plays', () => {
    const p = (cards: number[]) => ddzPick(cards, null)!;
    expect(ddzBeats(p([c(5)]), p([c(4)]))).toBe(true);
    expect(ddzBeats(p([c(4)]), p([c(5)]))).toBe(false);
    expect(ddzBeats(p([53]), p([52]))).toBe(true);
    // Different lengths don't compare.
    expect(ddzBeats(p([c(1), c(2), c(3), c(4), c(5), c(6)]), p([c(0), c(1), c(2), c(3), c(4)]))).toBe(false);
    const bomb = p([c(0), c(0, 1), c(0, 2), c(0, 3)]);
    expect(ddzBeats(bomb, p([c(12), c(12, 1)]))).toBe(true);
    expect(ddzBeats(p([52, 53]), bomb)).toBe(true);
    expect(ddzBeats(bomb, p([52, 53]))).toBe(false);
    // A plane with wings is answered by the same shape only.
    const plane = p([c(3), c(3, 1), c(3, 2), c(4), c(4, 1), c(4, 2), c(0), c(9)]);
    expect(ddzPick([c(5), c(5, 1), c(5, 2), c(6), c(6, 1), c(6, 2), c(1), c(2)], plane)?.kind).toBe('plane1');
  });

  it('finds answers in a hand', () => {
    const hand = [c(0), c(2), c(2, 1), c(5), c(5, 1), c(5, 2), c(9), c(10), c(11), 52, 53];
    const target = ddzPick([c(4)], null);
    const singles = ddzFindPlays(hand, target).filter((x) => x.combo.kind === 'single').map((x) => x.combo.rank);
    expect(singles).toEqual([5, 9, 10, 11, 13, 14]);
    expect(ddzFindPlays(hand, target).some((x) => x.combo.kind === 'rocket')).toBe(true);
  });
});

describe('斗地主 table', () => {
  it('calls, grabs, and the caller has the last word', () => {
    let s = doudizhuEngine.createInitialState(seats(3, false), doudizhuEngine.getDefaultConfig(), seeded(3)) as DdzState;
    const first = s.currentSeat;
    const second = (first + 1) % 3;
    const third = (first + 2) % 3;
    s = applyDdzAction(s, first, { type: 'bid', take: true });
    expect(s.bidding?.stage).toBe('grab');
    s = applyDdzAction(s, second, { type: 'bid', take: true });
    expect(s.multiplier).toBe(2);
    s = applyDdzAction(s, third, { type: 'bid', take: false });
    // Back to the caller, who grabs it back.
    expect(s.currentSeat).toBe(first);
    s = applyDdzAction(s, first, { type: 'bid', take: true });
    expect(s.landlord).toBe(first);
    expect(s.multiplier).toBe(4);
    expect(s.players.find((p) => p.seatIndex === first)!.hand).toHaveLength(20);
    expect(s.phase).toBe('playing');
    expect(() => applyDdzAction(s, first, { type: 'pass' })).toThrow('不能不要');
  });

  it('redeals when nobody calls, and forces a landlord the third time', () => {
    let s = doudizhuEngine.createInitialState(seats(3, false), doudizhuEngine.getDefaultConfig(), seeded(5)) as DdzState;
    for (let round = 0; round < 3; round++) {
      for (let k = 0; k < 3; k++) s = applyDdzAction(s, s.currentSeat, { type: 'bid', take: false }, seeded(round + k));
    }
    expect(s.phase).toBe('playing');
    expect(s.landlord).not.toBeNull();
  });

  it('hides other hands and the bottom while calling', () => {
    const s = doudizhuEngine.createInitialState(seats(3, false), doudizhuEngine.getDefaultConfig(), seeded(9));
    const v = doudizhuEngine.projectStateForViewer(s, 0);
    expect(v.myHand).toHaveLength(17);
    expect(v.bottom).toEqual([]);
    expect(JSON.stringify(v.players)).not.toContain('"hand"');
  });

  it('bots finish whole matches with scores that add up to zero', () => {
    for (const level of ['easy', 'normal', 'hard'] as const) {
      for (let g = 0; g < 6; g++) {
        const rng = seeded(100 + g);
        let s = doudizhuEngine.createInitialState(seats(), { totalRounds: 3, maxMultiplier: 32 }, rng) as DdzState;
        let steps = 0;
        while (s.phase !== 'finished' && steps++ < 4000) {
          const seat = doudizhuEngine.getActiveSeats!(s)[0];
          const action = doudizhuEngine.chooseBotAction(s, seat, rng, level);
          expect(action).not.toBeNull();
          const round = s.roundNumber;
          s = doudizhuEngine.applyAction(s, seat, action!, rng).state as DdzState;
          // The table holds every card played this hand, and is cleared for the next.
          const played = s.players.reduce((a, p) => a + p.cardsPlayed, 0);
          if (s.roundNumber !== round) expect(s.discards).toEqual([]);
          if (action!.type === 'play') expect(s.discards.at(-1)).toMatchObject({ seatIndex: seat, seq: s.lastPlay!.seq });
          expect(s.discards.flatMap((d) => d.cards).length).toBeLessThanOrEqual(played);
          expect(new Set(s.discards.flatMap((d) => d.cards)).size).toBe(s.discards.flatMap((d) => d.cards).length);
          for (const p of s.players) for (const d of s.discards) expect(d.cards.some((x) => p.hand.includes(x))).toBe(false);
        }
        expect(s.phase).toBe('finished');
        expect(s.roundNumber).toBe(3);
        expect(s.players.reduce((a, p) => a + p.totalScore, 0)).toBe(0);
        const result = doudizhuEngine.extractMatchResult(s);
        expect(result.participants).toHaveLength(3);
      }
    }
  });
});
