import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import { gdBeats, gdCombos, gdFindPlays, gdPick } from './combos.js';
import { guandanEngine } from './engine.js';
import { applyGdAction, startGdHand } from './rules.js';
import type { GdState } from './types.js';

/** Card id: order (0 = 3 … 11 = A, 12 = 2) in suit (0 ♠ 1 ♥ 2 ♣ 3 ♦), deck 0 or 1. */
const c = (order: number, suit = 0, deck = 0) => deck * 54 + suit * 13 + order;
const SJ = 52;
const BJ = 53;
/** Level index 0 = '2': the level card is order 12, the wilds are ♥2 (ids 25 and 79). */
const L2 = 0;
const W1 = c(12, 1, 0);
const W2 = c(12, 1, 1);
const kinds = (cards: number[], level = L2) => gdCombos(cards, level).map((x) => x.kind).sort();

function seats(bots = true): RoomSeat[] {
  return Array.from({ length: 4 }, (_, i) => ({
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

describe('掼蛋 hand types', () => {
  it('reads shapes, with and without the wild', () => {
    expect(kinds([c(3)])).toEqual(['single']);
    expect(kinds([c(3), c(3, 2)])).toEqual(['pair']);
    expect(kinds([c(3), W1])).toEqual(['pair']);
    expect(kinds([SJ, SJ + 54])).toEqual(['pair']);
    expect(kinds([SJ, BJ])).toEqual([]);
    expect(kinds([c(5), c(5, 1), c(5, 2), c(9), c(9, 3)])).toEqual(['fullhouse']);
    // The wild can make either the threes: two readings, and the bigger one is used.
    expect(gdCombos([c(5), c(5, 1), W1, c(9), c(9, 3)], L2).map((x) => x.rank).sort()).toEqual([10, 6]);
    expect(gdPick([c(5), c(5, 1), W1, c(9), c(9, 3)], null, L2)!.rank).toBe(10);
    expect(kinds([c(0), c(1), c(2), c(3), c(4, 1)])).toEqual(['straight']);
    // A low and A high.
    expect(kinds([c(11), c(12, 2), c(0), c(1), c(2)])).toEqual(['straight']);
    expect(kinds([c(7), c(8), c(9), c(10), c(11, 2)])).toEqual(['straight']);
    // Same suit: a straight flush (a bomb) as well.
    expect(kinds([c(0), c(1), c(2), c(3), c(4)])).toEqual(['sflush', 'straight']);
    expect(kinds([c(0), c(1), W1, c(3), c(4)])).toEqual(['sflush', 'straight']);
    expect(kinds([c(0), c(0, 2), c(1), c(1, 2), c(2), c(2, 2)])).toEqual(['pairs3']);
    expect(kinds([c(5), c(5, 1), c(5, 2), c(6), c(6, 1), c(6, 2)])).toEqual(['plates']);
    expect(kinds([c(5), c(5, 1), c(5, 2), c(5, 3)])).toEqual(['bomb']);
    expect(kinds([c(5), c(5, 1), c(5, 2), W1, W2])).toEqual(['bomb', 'fullhouse']);
    expect(gdPick([c(5), c(5, 1), c(5, 2), W1, W2], null, L2)!.kind).toBe('bomb');
    expect(kinds([SJ, SJ + 54, BJ, BJ + 54])).toEqual(['jokers4']);
  });

  it('orders bombs: 4 < 5 < straight flush < 6 < 天王炸', () => {
    const p = (cards: number[]) => gdPick(cards, null, L2)!;
    const b4 = p([c(9), c(9, 1), c(9, 2), c(9, 3)]);
    const b5 = p([c(2), c(2, 1), c(2, 2), c(2, 3), c(2, 0, 1)]);
    const sf = p([c(0), c(1), c(2), c(3), c(4)]);
    const b6 = p([c(1), c(1, 1), c(1, 2), c(1, 3), c(1, 0, 1), c(1, 1, 1)]);
    const j4 = p([SJ, SJ + 54, BJ, BJ + 54]);
    expect(sf.kind).toBe('sflush');
    expect(gdBeats(b5, b4)).toBe(true);
    expect(gdBeats(sf, b5)).toBe(true);
    expect(gdBeats(b6, sf)).toBe(true);
    expect(gdBeats(j4, b6)).toBe(true);
    expect(gdBeats(b4, p([BJ]))).toBe(true);
    // The level card beats an ace; jokers beat the level card.
    expect(gdBeats(p([c(12, 2)]), p([c(11)]))).toBe(true);
    expect(gdBeats(p([SJ]), p([c(12, 2)]))).toBe(true);
  });

  it('finds plays, using wilds only when needed', () => {
    const hand = [c(3), c(3, 2), c(4), W1, c(8), c(8, 2), c(8, 3)];
    const pairs = gdFindPlays(hand, gdPick([c(2), c(2, 2)], null, L2), L2).filter((x) => x.combo.kind === 'pair');
    expect(pairs.find((x) => x.combo.rank === 4)!.cards).not.toContain(W1);
    expect(pairs.some((x) => x.combo.rank === 5 && x.cards.includes(W1))).toBe(true);
  });
});

describe('掼蛋 table', () => {
  it('partners sit across; the hidden hands stay hidden', () => {
    const s = guandanEngine.createInitialState(seats(false), guandanEngine.getDefaultConfig(), seeded(2));
    expect(s.players.map((p) => p.team)).toEqual([0, 1, 0, 1]);
    expect(s.players.every((p) => p.hand.length === 27)).toBe(true);
    const v = guandanEngine.projectStateForViewer(s, 1);
    expect(v.myHand).toHaveLength(27);
    expect(JSON.stringify(v.players)).not.toContain('"hand"');
  });

  it('hands the lead to the partner when an out player is not beaten (接风)', () => {
    const s0 = guandanEngine.createInitialState(seats(false), guandanEngine.getDefaultConfig(), seeded(4)) as GdState;
    const s = structuredClone(s0);
    s.currentSeat = 0;
    s.players[0].hand = [c(5)];
    s.players[1].hand = [c(0), c(1)];
    s.players[2].hand = [c(2), c(9)];
    s.players[3].hand = [c(3), c(10)];
    let t = applyGdAction(s, 0, { type: 'play', cards: [c(5)] });
    expect(t.players[0].place).toBe(1);
    t = applyGdAction(t, 1, { type: 'pass' });
    t = applyGdAction(t, 2, { type: 'pass' });
    t = applyGdAction(t, 3, { type: 'pass' });
    expect(t.currentSeat).toBe(2);
    expect(t.trick).toBeNull();
  });

  it('pays tribute after a hand, or resists with both big jokers', () => {
    const s = guandanEngine.createInitialState(seats(false), guandanEngine.getDefaultConfig(), seeded(6)) as GdState;
    s.lastHand = { winners: 0, places: [0, 1, 2, 3], steps: 2, levelsAfter: [2, 0] };
    s.levels = [2, 0];
    s.levelTeam = 0;
    const rng = seeded(7);
    const t = structuredClone(s);
    startGdHand(t, rng);
    if (!t.resisted) {
      expect(t.phase).toBe('tribute');
      expect(t.tributes).toHaveLength(1);
      expect(t.tributes[0]).toMatchObject({ from: 3, to: 0 });
      const receiver = t.players.find((p) => p.seatIndex === 0)!;
      expect(receiver.hand).toHaveLength(28);
      // Has to give back 10 or lower.
      const big = receiver.hand.find((x) => x % 54 === 53 || x % 54 === 52);
      if (big !== undefined) expect(() => applyGdAction(t, 0, { type: 'give_back', card: big })).toThrow('10');
    }
    // Rig the deal so the payer holds both big jokers.
    const r = structuredClone(s);
    let tries = 0;
    do {
      startGdHand(r, seeded(100 + tries));
      r.lastHand = s.lastHand;
      tries++;
    } while (!r.resisted && tries < 300);
    expect(r.resisted).toBe(true);
    expect(r.phase).toBe('playing');
    expect(r.currentSeat).toBe(0);
  });

  it('bots play whole short matches to a winner', () => {
    for (const level of ['easy', 'normal', 'hard'] as const) {
      for (let g = 0; g < 3; g++) {
        const rng = seeded(300 + g);
        let s = guandanEngine.createInitialState(seats(), { target: 6 }, rng) as GdState;
        let steps = 0;
        while (s.phase !== 'finished' && steps++ < 20000) {
          const seat = guandanEngine.getActiveSeats!(s)[0];
          const action = guandanEngine.chooseBotAction(s, seat, rng, level);
          expect(action).not.toBeNull();
          const hand = s.handNumber;
          s = guandanEngine.applyAction(s, seat, action!, rng).state as GdState;
          // The table holds every play this hand, newest last, and is cleared for the next.
          if (s.handNumber !== hand) expect(s.discards).toEqual([]);
          if (action!.type === 'play') expect(s.discards.at(-1)).toMatchObject({ seatIndex: seat, seq: s.lastPlay!.seq });
        }
        expect(s.phase).toBe('finished');
        expect(s.winnerTeam).not.toBeNull();
        const res = guandanEngine.extractMatchResult(s);
        expect(res.participants.filter((p) => p.rank === 1)).toHaveLength(2);
      }
    }
  });
});
