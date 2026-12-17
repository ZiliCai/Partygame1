import { describe, expect, it } from 'vitest';
import type { GameEngine } from '../../engine/types.js';
import { GAME_CATALOG, GAME_CATEGORY } from '../../constants/catalog.js';
import { GUIDES } from '../../constants/discovery.js';
import type { RoomSeat } from '../../types/common.js';
import { STORY_ENGINES, STORY_IDS, STORY_LIBRARY, type StoryAction, type StoryConfig, type StoryState, type StoryView } from './index.js';

type Harness = GameEngine<StoryState<unknown>, StoryAction, StoryConfig, StoryView>;
function seeded(seed: number) {
  let x = seed;
  return () => (x = (Math.imul(1664525, x) + 1013904223) >>> 0) / 4294967296;
}
function seats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i, userId: 'p' + i, avatarId: 'a01', nickname: '故事玩家' + i,
    isBot: true, isHost: i === 0, ready: true, connected: true,
  }));
}
describe('story collection', () => {
  it('keeps seat counts, server ids and the 30/40/30 difficulty split aligned', () => {
    expect(GAME_CATALOG.filter((g) => (STORY_IDS as readonly string[]).includes(g.id)).map((g) => g.id)).toEqual(STORY_IDS);
    // Shelved by how they play: only the narrative ones are 剧情冒险.
    expect(GAME_CATALOG.filter((g) => GAME_CATEGORY[g.id] === 'story').map((g) => g.id)).toEqual(['pilgrim', 'starlit', 'duet']);
    expect(STORY_IDS.filter((id) => GAME_CATEGORY[id] === 'party')).toEqual(['skylift', 'gallery', 'beacon', 'archive', 'rewind']);
    expect(STORY_IDS.filter((id) => GAME_CATEGORY[id] === 'strategy')).toEqual(['undertow', 'express']);
    expect([0, 1, 2].map((k) => STORY_IDS.filter((id) => {
      const d = GUIDES[id].difficulty;
      return (d < 3 ? 0 : d === 3 ? 1 : 2) === k;
    }).length)).toEqual([3, 4, 3]);
    for (const id of STORY_IDS) {
      const e = STORY_ENGINES[id], { minPlayers, maxPlayers } = STORY_LIBRARY[id].listing;
      expect(e.gameType).toBe(id);
      expect(() => e.createInitialState(seats(minPlayers - 1), e.getDefaultConfig())).toThrow();
      expect(() => e.createInitialState(seats(maxPlayers + 1), e.getDefaultConfig())).toThrow();
      expect(e.normalizeConfig({ mode: 'challenge', key: 15 })).toEqual({ mode: 'challenge' });
      expect(e.normalizeConfig({ mode: ['challenge'] })).toEqual({ mode: 'standard' });
    }
  });
  it.each(STORY_IDS)('%s resolves simultaneous choices independently of packet order', (id) => {
    const e: Harness = STORY_ENGINES[id];
    const list = seats(STORY_LIBRARY[id].listing.maxPlayers).reverse();
    const first = e.createInitialState(list, e.getDefaultConfig(), seeded(71));
    expect(first).toEqual(e.createInitialState(list, e.getDefaultConfig(), seeded(71)));
    let state = first;
    for (let wave = 0; wave < 4 && !state.ending; wave++) {
      const actors = e.getActiveSeats!(state);
      const moves = actors.map((seat) => ({ seat, move: e.getLegalActions(state, seat)[0] }));
      const start = state;
      const apply = (order: typeof moves) => {
        const rng = seeded(110 + wave);
        return order.reduce((s, a) => e.applyAction(s, a.seat, a.move, rng).state, start);
      };
      state = apply(moves);
      expect(apply(moves.slice().reverse())).toEqual(state);
      expect(start.step).toBe(wave + 1);
      expect(start.answers.every((a) => a === null)).toBe(true);
      expect(() => e.applyAction(state, actors[0], moves[0].move)).toThrow();
    }
  });
  it.each(STORY_IDS)('%s rejects invalid and duplicate intents without changing the snapshot', (id) => {
    const e: Harness = STORY_ENGINES[id];
    const s = e.createInitialState(seats(STORY_LIBRARY[id].listing.maxPlayers), e.getDefaultConfig(), seeded(478));
    const original = structuredClone(s);
    const seat = e.getCurrentTurnSeat(s)!, a = e.getLegalActions(s, seat)[0];
    expect(e.getLegalActions(s, -1)).toEqual([]);
    expect(e.chooseBotAction(s, -1)).toBeNull();
    expect(e.projectStateForViewer(s, -1)).toEqual(e.projectStateForViewer(s, null));
    expect(() => e.applyAction(s, -1, a)).toThrow();
    expect(() => e.applyAction(s, seat, { ...a, step: a.step + 1 })).toThrow();
    expect(() => e.applyAction(s, seat, { ...a, key: '__proto__' })).toThrow();
    const next = e.applyAction(s, seat, a, seeded(88)).state;
    expect(s).toEqual(original);
    expect(() => e.applyAction(next, seat, a)).toThrow();
    if (next.step === s.step) {
      const mine = e.projectStateForViewer(next, seat);
      expect(mine.picked?.key).toBe(a.key);
      expect(mine.choices).toEqual([]);
      expect(e.chooseBotAction(next, seat)).toBeNull();
      for (const other of [null, ...e.getActiveSeats!(next)]) {
        const v = e.projectStateForViewer(next, other);
        expect(v.picked).toBeNull();
        expect(v.body).toEqual(e.projectStateForViewer(s, other).body);
      }
    }
  });
  it.each(STORY_IDS)('%s finishes every supported table size in both modes with mixed bots and restored snapshots', (id) => {
    const e: Harness = STORY_ENGINES[id];
    const { minPlayers, maxPlayers } = STORY_LIBRARY[id].listing;
    for (let n = minPlayers; n <= maxPlayers; n++) {
      for (const mode of ['standard', 'challenge'] as const) {
        const rng = seeded(n * 347 + (mode === 'standard' ? 103 : 886));
        let state = e.createInitialState(seats(n), { mode }, rng);
        let moves = 0;
        while (!state.ending) {
          if (++moves > n * 30) throw new Error(id + ' did not terminate');
          const active = e.getActiveSeats!(state);
          expect(active.length).toBeGreaterThan(0);
          expect(e.getCurrentTurnSeat(state)).toBe(active[0]);
          const seat = active[Math.floor(rng() * active.length)];
          const legal = e.getLegalActions(state, seat);
          expect(new Set(legal.map((a) => a.key)).size).toBe(legal.length);
          const level = (['easy', 'normal', 'hard'] as const)[(moves + seat) % 3];
          const a = e.chooseBotAction(state, seat, rng, level)!;
          expect(legal).toContainEqual(a);
          const guest = e.projectStateForViewer(state, null);
          expect(guest.choices).toEqual([]);
          expect(guest.me).toBeNull();
          expect(guest.players.some((p) => 'userId' in p)).toBe(false);
          expect(guest).not.toHaveProperty('data');
          expect(guest).not.toHaveProperty('answers');
          expect(guest.events.length).toBeLessThanOrEqual(60);
          const serial = JSON.parse(JSON.stringify(state));
          const outcome = e.applyAction(serial, seat, a, rng);
          expect(outcome.finished).toBe(Boolean(outcome.state.ending));
          state = outcome.state;
        }
        const ended = e.projectStateForViewer(state, null);
        expect(ended.ending!.title.length).toBeGreaterThan(0);
        expect(ended.waiting).toEqual([]);
        expect(e.getCurrentTurnSeat(state)).toBeNull();
        expect(e.getActiveSeats!(state)).toEqual([]);
        const result = e.extractMatchResult(state);
        expect(result.participants).toHaveLength(n);
        expect(new Set(result.participants.map((p) => p.seatIndex)).size).toBe(n);
        expect(result.winnerSeatIndex).toBe(result.participants.find((p) => p.rank === 1)?.seatIndex ?? -1);
        for (const p of result.participants) {
          expect(p.rank === 1).toBe(Boolean(p.stats.win));
          expect(Object.values(p.stats).every(Number.isFinite)).toBe(true);
        }
      }
    }
  }, 30_000);
});
