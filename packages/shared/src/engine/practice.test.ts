import { describe, expect, it } from 'vitest';
import { avalonEngine } from '../games/avalon/engine.js';
import { STORY_ENGINES } from '../games/story/index.js';
import type { RoomSeat } from '../types/common.js';
import { dealForLearner } from './practice.js';
import type { GameEngine } from './types.js';

function seeded(seed: number) {
  let x = seed;
  return () => (x = (Math.imul(1664525, x) + 1013904223) >>> 0) / 4294967296;
}
/** Seat 0 is the learner, the rest are computers, as on a 教我玩 table. */
function seats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i, userId: 'p' + i, avatarId: 'a01', nickname: '玩家' + i,
    isBot: i > 0, isHost: i === 0, ready: true, connected: true,
  }));
}
type AnyEngine = GameEngine<unknown, unknown, unknown, unknown>;
const tables: [string, AnyEngine, number][] = [
  ['浮灯渡', STORY_ENGINES.skylift as AnyEngine, 4],
  ['失色画廊', STORY_ENGINES.gallery as AnyEngine, 4],
  ['深海回声', STORY_ENGINES.undertow as AnyEngine, 3],
  ['极夜灯塔', STORY_ENGINES.beacon as AnyEngine, 3],
  ['回环钟楼', STORY_ENGINES.rewind as AnyEngine, 3],
  ['阿瓦隆', avalonEngine as AnyEngine, 5],
];

describe('教我玩 deals the learner a beginner role', () => {
  it.each(tables)('%s: the learner is never dealt a secret role, but computers still are', (_, engine, n) => {
    expect(engine.isBeginnerRole).toBeTypeOf('function');
    const rng = seeded(4242);
    let plainDealsWithSecretLearner = 0, botsWithSecretRole = 0;
    for (let k = 0; k < 200; k++) {
      const config = engine.getDefaultConfig();
      if (!engine.isBeginnerRole!(engine.createInitialState(seats(n), config, rng), 0)) plainDealsWithSecretLearner++;
      const state = dealForLearner(engine, seats(n), config, 0, rng);
      expect(engine.isBeginnerRole!(state, 0)).toBe(true);
      if ([...Array(n).keys()].slice(1).some((seat) => !engine.isBeginnerRole!(state, seat))) botsWithSecretRole++;
    }
    // Without the re-deal the learner would often get the secret role; the computers keep getting it.
    expect(plainDealsWithSecretLearner).toBeGreaterThan(10);
    expect(botsWithSecretRole).toBeGreaterThan(100);
  });

  it('leaves games without secret roles to a single deal', () => {
    let deals = 0;
    const engine = { createInitialState: () => ++deals };
    expect(dealForLearner(engine, seats(2), {}, 0)).toBe(1);
  });
});
