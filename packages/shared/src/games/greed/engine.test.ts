import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import { GREED_COPIES_PER_HAZARD, GREED_HAZARDS, GREED_TREASURE_VALUES } from './data.js';
import {
  applyGreed,
  createGreed,
  greedActiveSeats,
  greedEngine,
  normalizeGreedConfig,
  projectGreed,
} from './engine.js';
import { greedBot } from './bot.js';
import { greedPathGems, greedRelicValue, greedRemainingDeckStats } from './rules.js';
import type { GreedCard, GreedHazardKind, GreedState } from './types.js';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSeats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i,
    userId: `u${i}`,
    nickname: `玩家${i}`,
    avatarId: `a0${(i % 9) + 1}`,
    isBot: i > 0,
    isHost: i === 0,
    ready: true,
    connected: true,
  }));
}

function customState(overrides: Partial<GreedState>, seatsCount = 4): GreedState {
  const base = createGreed(makeSeats(seatsCount), { rounds: 5, hideBank: true }, mulberry32(1));
  return { ...base, ...overrides };
}

describe('greed (贪心秘境) engine', () => {
  it('initializes with 3–8 players and correct round-1 card counts', () => {
    expect(() => createGreed(makeSeats(2))).toThrow('3–8');
    expect(() => createGreed(makeSeats(9))).toThrow('3–8');

    for (let seed = 1; seed <= 10; seed++) {
      const s = createGreed(makeSeats(5), { rounds: 5, hideBank: true }, mulberry32(seed));
      expect(s.round).toBe(1);
      expect(s.step).toBe(1);
      expect(s.path).toHaveLength(1);
      // 15 treasures + 15 hazards + 1 relic = 31 cards total, 1 flipped at step 1 => 30 in deck
      expect(s.deck).toHaveLength(30);
      expect(greedActiveSeats(s)).toEqual([0, 1, 2, 3, 4]);

      const first = s.path[0];
      if (first.card.kind === 'treasure') {
        const expectedShare = Math.floor(first.card.value / 5);
        const expectedRem = first.card.value % 5;
        expect(first.gemsLeft).toBe(expectedRem);
        expect(s.players.every((p) => p.pocket === expectedShare)).toBe(true);
      } else {
        expect(first.gemsLeft).toBe(0);
      }
    }
  });

  it('normalizes arbitrary junk configs safely', () => {
    expect(normalizeGreedConfig(null)).toEqual({ rounds: 5, hideBank: true });
    expect(normalizeGreedConfig({ rounds: 99, hideBank: 'yes' })).toEqual({
      rounds: 5,
      hideBank: true,
    });
    expect(normalizeGreedConfig({ rounds: 3, hideBank: false })).toEqual({
      rounds: 3,
      hideBank: false,
    });
  });

  it('splits treasures evenly and accumulates remainder gems on the path', () => {
    const tCard: GreedCard = { id: 't-13', kind: 'treasure', value: 13 };
    let s = customState({
      path: [{ card: { id: 'h-0', kind: 'hazard', hazard: 'boulder' }, gemsLeft: 2, claimedBy: null, step: 1 }],
      deck: [{ id: 't-tail', kind: 'treasure', value: 5 }, tCard],
    });
    for (const p of s.players) p.pocket = 1;

    // Seat 0 retreats alone -> takes pocket(1) + path(2) = 3; leaves 3 explorers in temple.
    s = applyGreed(s, 0, { type: 'decide', go: false });
    s = applyGreed(s, 1, { type: 'decide', go: true });
    s = applyGreed(s, 2, { type: 'decide', go: true });
    s = applyGreed(s, 3, { type: 'decide', go: true });

    expect(s.players[0].bank).toBe(3);
    expect(s.players[0].inTemple).toBe(false);
    // 13 / 3 explorers => 4 each + 1 remainder on path
    expect(s.players[1].pocket).toBe(5);
    expect(s.players[2].pocket).toBe(5);
    expect(s.players[3].pocket).toBe(5);
    expect(greedPathGems(s.path)).toBe(1);
    expect(s.path[0].gemsLeft).toBe(0);
    expect(s.path[1].gemsLeft).toBe(1);
  });

  it('awards unclaimed path relics only to a solo retreater with escalating 5/5/5/10/10 values', () => {
    expect(greedRelicValue(0, 5)).toBe(5);
    expect(greedRelicValue(2, 5)).toBe(5);
    expect(greedRelicValue(3, 5)).toBe(10);
    expect(greedRelicValue(4, 5)).toBe(10);
    expect(greedRelicValue(1, 3)).toBe(5);
    expect(greedRelicValue(2, 3)).toBe(10);

    // Case 1: Two retreat together -> neither gets the relic
    let s = customState({
      relicsClaimedTotal: 2,
      path: [
        { card: { id: 't-1', kind: 'treasure', value: 7 }, gemsLeft: 3, claimedBy: null, step: 1 },
        { card: { id: 'rel-1', kind: 'relic', relicId: 1, name: '青铜日晷' }, gemsLeft: 0, claimedBy: null, step: 2 },
      ],
      deck: [{ id: 'safe', kind: 'treasure', value: 4 }],
    });
    for (const p of s.players) p.pocket = 2;

    s = applyGreed(s, 0, { type: 'decide', go: false });
    s = applyGreed(s, 1, { type: 'decide', go: false });
    s = applyGreed(s, 2, { type: 'decide', go: true });
    s = applyGreed(s, 3, { type: 'decide', go: true });

    // Path had 3 gems -> 2 retreaters get 1 each, 1 left on path; relic stays unclaimed!
    expect(s.players[0].bank).toBe(2 + 1);
    expect(s.players[1].bank).toBe(2 + 1);
    expect(greedPathGems(s.path.slice(0, 2))).toBe(1);
    expect(s.path[1].claimedBy).toBeNull();
    expect(s.relicsClaimedTotal).toBe(2);

    // Case 2: Seat 2 retreats alone next step -> claims the unclaimed relic for 5 (3rd overall),
    // while Seat 3 continues to deck/treasure.
    s.deck.push({ id: 'rel-2', kind: 'relic', relicId: 2, name: '翡翠玉璧' });
    s = applyGreed(s, 2, { type: 'decide', go: false });
    s = applyGreed(s, 3, { type: 'decide', go: true });

    expect(s.players[2].stats.relicsClaimed).toBe(1);
    expect(s.players[2].stats.relicGems).toBe(5);
    expect(s.relicsClaimedTotal).toBe(3);
  });

  it('triggers bust on duplicate hazard, zeroes pockets, removes 1 hazard copy permanently, and carries over unflipped deck relics', () => {
    const h: GreedHazardKind = 'lava';
    let s = customState({
      round: 1,
      path: [
        { card: { id: 'h-lava-0', kind: 'hazard', hazard: h }, gemsLeft: 0, claimedBy: null, step: 1 },
        { card: { id: 'lost-relic', kind: 'relic', relicId: 1, name: '青铜日晷' }, gemsLeft: 0, claimedBy: null, step: 2 },
      ],
      deck: [
        { id: 'carry-relic', kind: 'relic', relicId: 99, name: '翡翠玉璧' },
        { id: 'h-lava-1', kind: 'hazard', hazard: h },
      ],
    });
    s.players[0].pocket = 10;
    s.players[1].pocket = 12;
    s.players[2].pocket = 12;
    s.players[3].pocket = 12;

    // Seat 0 retreats alone -> gets pocket (10) + unclaimed path relic (5) = 15;
    // seats 1,2,3 stay and hit duplicate lava!
    s = applyGreed(s, 0, { type: 'decide', go: false });
    s = applyGreed(s, 1, { type: 'decide', go: true });
    s = applyGreed(s, 2, { type: 'decide', go: true });
    s = applyGreed(s, 3, { type: 'decide', go: true });

    expect(s.round).toBe(2);
    expect(s.players[0].bank).toBe(15);
    expect(s.players[1].bank).toBe(0);
    expect(s.players[1].stats.busts).toBe(1);
    expect(s.players[1].stats.lostGems).toBe(12);
    expect(s.removedHazards[h]).toBe(1);
    // Round 2 deck count = 15 treasures + (15 - 1 removed hazard) + 1 carried over + 1 new relic = 31; minus 1 opening flip = 30.
    expect(s.deck).toHaveLength(30);
    expect(s.lastStep?.bustHazard).toBe(h);
    expect(s.lastStep?.roundEnd?.endReason).toBe('bust');
  });

  it('rejects illegal actions cleanly with readable Chinese errors', () => {
    const s = customState({});
    s.players[0].inTemple = false;
    expect(() => applyGreed(s, 0, { type: 'decide', go: true })).toThrow('离开');
    expect(() => applyGreed(s, 9, { type: 'decide', go: true })).toThrow('不在');
    expect(() => applyGreed(s, 1, { type: 'bad' } as never)).toThrow();
    const fin = { ...s, phase: 'finished' as const };
    expect(() => applyGreed(fin, 1, { type: 'decide', go: false })).toThrow('结束');
  });

  it('strictly masks deck, pending choices, and opponent banks in projectGreed when hideBank=true', () => {
    let s = customState({ config: { rounds: 5, hideBank: true } });
    s.players[0].bank = 18;
    s.players[1].bank = 27;
    s.players[2].bank = 9;
    s = applyGreed(s, 0, { type: 'decide', go: true });

    const viewP0 = projectGreed(s, 0);
    expect('deck' in viewP0).toBe(false);
    expect(viewP0.myChoice).toBe('explore');
    expect(viewP0.myBank).toBe(18);
    expect(viewP0.players[0].bank).toBe(18);
    expect(viewP0.players[1].bank).toBeNull();
    expect(viewP0.players[2].bank).toBeNull();
    expect(viewP0.players[0].decided).toBe(true);
    expect(viewP0.players[1].decided).toBe(false);
    expect('choice' in viewP0.players[0]).toBe(false);

    const viewSpec = projectGreed(s, null);
    expect(viewSpec.myChoice).toBeNull();
    expect(viewSpec.myBank).toBeNull();
    expect(viewSpec.players.every((p) => p.bank === null)).toBe(true);

    const finView = projectGreed({ ...s, phase: 'finished' }, null);
    expect(finView.players[0].bank).toBe(18);
    expect(finView.players[1].bank).toBe(27);

    // Remaining deck stats from public view matches exact server deck composition.
    const stats = greedRemainingDeckStats(viewP0);
    expect(stats.deckCount).toBe(s.deck.length);
  });

  it('maintains card inventory & completes full 3p/5p/8p matches without stalling', () => {
    expect(GREED_TREASURE_VALUES).toHaveLength(15);
    expect(GREED_HAZARDS).toHaveLength(5);
    expect(GREED_COPIES_PER_HAZARD).toBe(3);

    for (const count of [3, 5, 8]) {
      const rng = mulberry32(100 + count);
      let s = createGreed(makeSeats(count), { rounds: count === 5 ? 3 : 5, hideBank: count !== 8 }, rng);
      let guards = 0;
      while (s.phase !== 'finished') {
        const active = greedActiveSeats(s);
        expect(active.length).toBeGreaterThan(0);
        const seat = active[0];
        const level = seat % 3 === 0 ? 'hard' : seat % 3 === 1 ? 'normal' : 'easy';
        const act = greedEngine.chooseBotAction(s, seat, rng, level);
        expect(act).not.toBeNull();
        s = greedEngine.applyAction(s, seat, act!, rng).state;
        guards += 1;
        expect(guards).toBeLessThan(600);
      }
      const result = greedEngine.extractMatchResult(s);
      expect(result.participants).toHaveLength(count);
      expect(s.winners.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('orders bot strength cleanly: hard > normal > easy over 150 rotated matches', () => {
    const rng = mulberry32(4242);
    const scores = { easy: 0, normal: 0, hard: 0 };
    const wins = { easy: 0, normal: 0, hard: 0 };
    const levels = ['easy', 'normal', 'hard'] as const;

    for (let g = 0; g < 150; g++) {
      const seats = makeSeats(3);
      let s = createGreed(seats, { rounds: 5, hideBank: true }, rng);
      while (s.phase !== 'finished') {
        for (const seat of greedActiveSeats(s)) {
          const lvl = levels[(seat + g) % 3];
          const act = greedBot(projectGreed(s, seat), lvl, rng)!;
          s = applyGreed(s, seat, act, rng);
          if (s.phase === 'finished') break;
        }
      }
      for (const p of s.players) {
        const lvl = levels[(p.seatIndex + g) % 3];
        scores[lvl] += p.bank;
        if (s.winners.includes(p.seatIndex)) wins[lvl] += 1 / s.winners.length;
      }
    }

    expect(scores.hard).toBeGreaterThan(scores.normal);
    expect(scores.normal).toBeGreaterThan(scores.easy);
    expect(wins.hard).toBeGreaterThan(wins.normal);
    expect(wins.normal).toBeGreaterThan(wins.easy);
  }, 60_000);
});
