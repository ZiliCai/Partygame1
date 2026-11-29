import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import {
  MOSAIC_COLORS,
  MOSAIC_FACTORY_COUNT,
  MOSAIC_TILES_PER_COLOR,
} from './data.js';
import { applyMosaic, createMosaic, mosaicEngine, projectMosaic } from './engine.js';
import { mosaicEndgameBonuses, mosaicFloorPenalty, mosaicPlacementPoints } from './rules.js';
import type { MosaicState } from './types.js';

function makeRng(seed = 77) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeSeats(levels: BotLevel[]): RoomSeat[] {
  return levels.map((botLevel, idx) => ({
    seatIndex: idx,
    userId: `u${idx}`,
    nickname: `玩家${idx + 1}`,
    avatarId: `a0${idx + 1}`,
    isBot: true,
    isHost: idx === 0,
    botLevel,
    connected: true,
    ready: true,
  }));
}

function countAllTiles(s: MosaicState): number {
  let total = s.bag.length + s.discard.length + s.center.length;
  for (const f of s.factories) total += f.length;
  for (const p of s.players) {
    for (const line of p.lines) total += line.count;
    for (const r of p.wall) for (const b of r) if (b) total += 1;
    for (const item of p.floor) if (item !== 'first') total += 1;
  }
  return total;
}

describe('mosaic (琉璃拼砖) engine', () => {
  it('initializes 100 tiles and 5/7/9 factories for 2–4p, and strips hidden bag from view', () => {
    for (const count of [2, 3, 4] as const) {
      const levels = Array.from({ length: count }, () => 'normal' as BotLevel);
      const state = createMosaic(makeSeats(levels), { wallPreset: 'classic' }, makeRng(count + 1));
      expect(state.factories.length).toBe(MOSAIC_FACTORY_COUNT[count]);
      expect(state.factories.every((f) => f.length === 4)).toBe(true);
      expect(countAllTiles(state)).toBe(MOSAIC_COLORS.length * MOSAIC_TILES_PER_COLOR);
      expect(state.firstPlayerTokenInCenter).toBe(true);

      const view = projectMosaic(state, 0);
      expect('bag' in view).toBe(false);
      expect(view.bagCount).toBe(100 - countAllTiles({ ...state, bag: [] }));
    }
  });

  it('builds valid latin square walls without row or column duplicates', () => {
    const state = createMosaic(makeSeats(['normal', 'normal']), { wallPreset: 'latin' }, makeRng(99));
    for (let r = 0; r < 5; r++) {
      expect(new Set(state.wallPattern[r]).size).toBe(5);
    }
    for (let c = 0; c < 5; c++) {
      const col = [0, 1, 2, 3, 4].map((r) => state.wallPattern[r][c]);
      expect(new Set(col).size).toBe(5);
    }
  });

  it('scores adjacency intersections, floor penalties clamped at 0, and +2/+7/+10 endgame bonuses', () => {
    const wall = [0, 1, 2, 3, 4].map(() => [false, false, false, false, false]);
    wall[2][2] = true;
    expect(mosaicPlacementPoints(wall, 2, 2)).toBe(1);
    wall[2][1] = true;
    expect(mosaicPlacementPoints(wall, 2, 2)).toBe(2);
    wall[1][2] = true;
    wall[3][2] = true;
    // Horizontal run = 2, Vertical run = 3 => intersection adds both = 5
    expect(mosaicPlacementPoints(wall, 2, 2)).toBe(5);

    expect(mosaicFloorPenalty(1)).toBe(-1);
    expect(mosaicFloorPenalty(4)).toBe(-6);
    expect(mosaicFloorPenalty(7)).toBe(-14);
    expect(mosaicFloorPenalty(99)).toBe(-14);

    // 1 complete row (+2) + 1 complete column (+7) + all 5 classic diagonal tiles (+10)
    const bonusWall = [0, 1, 2, 3, 4].map(() => [false, false, false, false, false]);
    for (let i = 0; i < 5; i++) {
      bonusWall[0][i] = true; // row 0 complete (+2)
      bonusWall[i][0] = true; // col 0 complete (+7)
      bonusWall[i][i] = true; // all 5 cobalt (+10)
    }
    const classic = createMosaic(makeSeats(['normal', 'normal']), { wallPreset: 'classic' }, makeRng(1)).wallPattern;
    const b = mosaicEndgameBonuses(bonusWall, classic);
    expect(b.rowsDone).toBe(1);
    expect(b.colsDone).toBe(1);
    expect(b.setsDone).toBe(1);
    expect(b.bonus).toBe(19);
  });

  it('conserves all 100 ceramic tiles across 2p/3p/4p complete matches and finishes cleanly', () => {
    for (const count of [2, 3, 4] as const) {
      const levels = Array.from({ length: count }, () => 'normal' as BotLevel);
      const rng = makeRng(300 + count);
      let state = createMosaic(makeSeats(levels), { wallPreset: count === 3 ? 'latin' : 'classic' }, rng);
      let steps = 0;
      while (state.phase === 'draft' && steps < 400) {
        expect(countAllTiles(state)).toBe(100);
        const seat = mosaicEngine.getCurrentTurnSeat(state)!;
        const level = levels[seat];
        const act = mosaicEngine.chooseBotAction(state, seat, rng, level)!;
        state = applyMosaic(state, seat, act, rng);
        steps += 1;
      }
      expect(state.phase).toBe('finished');
      expect(countAllTiles(state)).toBe(100);
      expect(state.winners.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('orders AI strength clearly: hard > normal > easy', () => {
    const games = 90;
    const wins = { hard: 0, normal: 0, easy: 0 };
    const totalScore = { hard: 0, normal: 0, easy: 0 };
    const order: BotLevel[] = ['hard', 'normal', 'easy'];

    for (let g = 0; g < games; g++) {
      const rng = makeRng(1000 + g * 31);
      const rotated: BotLevel[] = [order[g % 3], order[(g + 1) % 3], order[(g + 2) % 3]];
      let state = createMosaic(makeSeats(rotated), { wallPreset: 'classic' }, rng);
      let steps = 0;
      while (state.phase === 'draft' && steps < 400) {
        const seat = state.currentSeat;
        const act = mosaicEngine.chooseBotAction(state, seat, rng, rotated[seat])!;
        state = applyMosaic(state, seat, act, rng);
        steps += 1;
      }
      for (const p of state.players) {
        totalScore[rotated[p.seatIndex]] += p.score;
      }
      for (const w of state.winners) {
        wins[rotated[w]] += 1 / state.winners.length;
      }
    }

    expect(wins.hard).toBeGreaterThan(wins.normal);
    expect(wins.normal).toBeGreaterThan(wins.easy);
    expect(totalScore.hard / games).toBeGreaterThan(totalScore.normal / games);
    expect(totalScore.normal / games).toBeGreaterThan(totalScore.easy / games);
  });
});
