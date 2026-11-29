import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import { MONO_BOARD_SIZE, MONO_CHANCE_CARDS, MONO_FATE_CARDS, MONO_TILES } from './board.js';
import {
  applyMonopoly,
  createMonopoly,
  monoActiveSeats,
  monopolyEngine,
  normalizeMonoConfig,
  projectMonopoly,
} from './engine.js';
import { monoBot } from './bot.js';
import { monoCalcRent, monoCanBuild, monoCanMortgage, monoNetWorth } from './rules.js';
import type { MonoState } from './types.js';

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

describe('monopoly (地产强手) engine', () => {
  it('validates 28-tile board, cards, and 2–4p initialization', () => {
    expect(MONO_TILES).toHaveLength(MONO_BOARD_SIZE);
    expect(MONO_CHANCE_CARDS.length).toBeGreaterThanOrEqual(10);
    expect(MONO_FATE_CARDS.length).toBeGreaterThanOrEqual(10);
    expect(() => createMonopoly(makeSeats(1))).toThrow('2–4');
    expect(() => createMonopoly(makeSeats(5))).toThrow('2–4');

    expect(normalizeMonoConfig(null)).toEqual({ mode: 'fast30', startingCash: 1500 });
    expect(normalizeMonoConfig({ mode: 'classic', startingCash: 2000 })).toEqual({
      mode: 'classic',
      startingCash: 2000,
    });

    const s = createMonopoly(makeSeats(4), { mode: 'fast30', startingCash: 1500 }, mulberry32(1));
    expect(s.players.every((p) => p.cash === 1500 && p.pos === 0)).toBe(true);
    expect(monoActiveSeats(s)).toEqual([0]);
  });

  it('handles buying, monopoly 2x rent, station rent scaling, even building, and mortgaging', () => {
    const s = createMonopoly(makeSeats(2), { mode: 'fast30', startingCash: 1500 }, mulberry32(2));
    // Give seat 0 brown group (1 & 2) + 2 stations (3 & 10)
    s.tiles[1].owner = 0;
    s.tiles[2].owner = 0;
    s.tiles[3].owner = 0;
    s.tiles[10].owner = 0;

    expect(monoCalcRent(s.tiles, 1)).toBe(8); // brown[0]=4 doubled for monopoly
    expect(monoCalcRent(s.tiles, 3)).toBe(50); // 2 stations => 50

    // Even-building: cannot build on tile 2 twice before tile 1 has 1 house
    s.phase = 'manage';
    let next = applyMonopoly(s, 0, { type: 'build', tile: 1 });
    expect(next.tiles[1].houses).toBe(1);
    expect(monoCanBuild(next.tiles, next.players[0].cash, 0, 1)).toContain('均匀');
    expect(monoCanMortgage(next.tiles, 0, 2)).toContain('拆光');

    next = applyMonopoly(next, 0, { type: 'build', tile: 2 });
    expect(next.tiles[2].houses).toBe(1);
    expect(monoCalcRent(next.tiles, 1)).toBe(20);
  });

  it('enforces debt liquidation, bankruptcy transfer, and hidden deck projection', () => {
    let s: MonoState = createMonopoly(makeSeats(2), { mode: 'classic', startingCash: 1500 }, mulberry32(3));
    s.players[0].cash = 10;
    s.tiles[1].owner = 0;
    s.tiles[27].owner = 1;
    s.tiles[25].owner = 1;
    s.phase = 'debt';
    s.debt = { debtor: 0, creditor: 1, amount: 200, reason: '地租（天际峰顶）' };

    const view = projectMonopoly(s, 0);
    expect('chanceDeck' in view).toBe(false);
    expect('fateDeck' in view).toBe(false);
    expect(view.chanceDeckCount).toBe(MONO_CHANCE_CARDS.length);

    expect(() => applyMonopoly(s, 0, { type: 'pay_debt' })).toThrow('抵押');
    // Liquidation capacity of cash $10 + mortgage(30) = $40 < $200 => bankrupt!
    s = applyMonopoly(s, 0, { type: 'bankrupt' });
    expect(s.phase).toBe('finished');
    expect(s.players[0].bankrupt).toBe(true);
    expect(s.tiles[1].owner).toBe(1);
    expect(s.winners).toEqual([1]);
  });

  it('completes 2p/3p/4p bot matches in both fast30 and classic modes without stalling', () => {
    for (const count of [2, 3, 4]) {
      const mode = count === 2 ? 'classic' : 'fast30';
      const rng = mulberry32(900 + count);
      let s = createMonopoly(makeSeats(count), { mode, startingCash: 1500 }, rng);
      let guards = 0;
      while (s.phase !== 'finished') {
        const active = monoActiveSeats(s);
        expect(active).toHaveLength(1);
        const seat = active[0];
        const lvl = seat % 3 === 0 ? 'hard' : seat % 3 === 1 ? 'normal' : 'easy';
        const act = monopolyEngine.chooseBotAction(s, seat, rng, lvl);
        expect(act).not.toBeNull();
        s = monopolyEngine.applyAction(s, seat, act!, rng).state;
        guards += 1;
        expect(guards).toBeLessThan(2500);
      }
      const result = monopolyEngine.extractMatchResult(s);
      expect(result.participants).toHaveLength(count);
      expect(monoNetWorth(s.players[0], s.tiles)).toBeGreaterThanOrEqual(0);
    }
  });

  it('shows clear 3-tier AI strength ordering: hard > normal > easy', () => {
    const rng = mulberry32(2026);
    const levels = ['easy', 'normal', 'hard'] as const;
    const wins = { easy: 0, normal: 0, hard: 0 };
    const worthSum = { easy: 0, normal: 0, hard: 0 };

    for (let m = 0; m < 120; m++) {
      let s = createMonopoly(makeSeats(3), { mode: 'fast30', startingCash: 1500 }, rng);
      while (s.phase !== 'finished') {
        const seat = monoActiveSeats(s)[0];
        const lvl = levels[(seat + m) % 3];
        const act = monoBot(projectMonopoly(s, seat), lvl, rng)!;
        s = applyMonopoly(s, seat, act, rng);
      }
      for (const p of s.players) {
        const lvl = levels[(p.seatIndex + m) % 3];
        worthSum[lvl] += monoNetWorth(p, s.tiles);
        if (s.winners.includes(p.seatIndex)) wins[lvl] += 1 / s.winners.length;
      }
    }

    expect(wins.hard).toBeGreaterThan(wins.normal);
    expect(wins.normal).toBeGreaterThan(wins.easy);
    expect(worthSum.hard).toBeGreaterThan(worthSum.normal);
    expect(worthSum.normal).toBeGreaterThan(worthSum.easy);
  }, 60_000);
});
