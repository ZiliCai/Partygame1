import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import {
  FOUNDRY_CITIES,
  FOUNDRY_MERCHANTS,
  foundryActiveEdges,
  foundryDropIncomeLevels,
  foundryIncomeLevel,
  foundryIsCityActive,
  foundryIsMerchantActive,
} from './board.js';
import { foundryEngine, projectFoundryForViewer } from './engine.js';
import { foundryCanDevelopIndustry } from './rules.js';
import type { FoundryState } from './types.js';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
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
    avatarId: `a0${i + 1}`,
    isBot: true,
    isHost: i === 0,
    ready: true,
    connected: true,
    botLevel: 'normal',
  }));
}

describe('foundry (工业革命：伯明翰) engine', () => {
  it('keeps all active cities and merchants connected in both canal and rail networks at 2/3/4 players', () => {
    for (const playerCount of [2, 3, 4]) {
      const nodes = [
        ...FOUNDRY_CITIES.filter((c) => foundryIsCityActive(c.id, playerCount)).map((c) => c.id),
        ...FOUNDRY_MERCHANTS.filter((m) => foundryIsMerchantActive(m.id, playerCount)).map((m) => m.id),
      ];
      const edges = foundryActiveEdges(playerCount);

      for (const era of ['canal', 'rail'] as const) {
        const adj = new Map<string, string[]>(nodes.map((id) => [id, []]));
        for (const e of edges) {
          if (era === 'canal' ? e.canal : e.rail) {
            adj.get(e.a)!.push(e.b);
            adj.get(e.b)!.push(e.a);
          }
        }
        const seen = new Set<string>([nodes[0]]);
        const q = [nodes[0]];
        while (q.length) {
          const cur = q.shift()!;
          for (const nxt of adj.get(cur)!) {
            if (!seen.has(nxt)) {
              seen.add(nxt);
              q.push(nxt);
            }
          }
        }
        expect([...seen].sort()).toEqual([...nodes].sort());
      }
    }
  });

  it('implements non-linear Brass income track and loan drop math', () => {
    expect(foundryIncomeLevel(0)).toBe(-10);
    expect(foundryIncomeLevel(10)).toBe(0);
    expect(foundryIncomeLevel(11)).toBe(1);
    expect(foundryIncomeLevel(12)).toBe(1);
    expect(foundryIncomeLevel(30)).toBe(10);
    expect(foundryIncomeLevel(31)).toBe(11);
    expect(foundryIncomeLevel(60)).toBe(20);
    expect(foundryIncomeLevel(99)).toBe(30);

    // Dropping 3 levels from income 10 (pos 29 or 30) lands at highest space of level 7 (pos 24)
    expect(foundryIncomeLevel(foundryDropIncomeLevels(29, 3))).toBe(7);
    expect(foundryDropIncomeLevels(29, 3)).toBe(24);
    expect(foundryIncomeLevel(foundryDropIncomeLevels(10, 3))).toBe(-3);
  });

  it('forbids developing pottery lightbulb levels 1 and 3', () => {
    // mat index 0 is level 1 (noDevelop), index 1 is level 2 (developable), index 2 is level 3 (noDevelop)
    expect(foundryCanDevelopIndustry('pottery', 0)).toMatch(/灯泡/);
    expect(foundryCanDevelopIndustry('pottery', 1)).toBeNull();
    expect(foundryCanDevelopIndustry('pottery', 2)).toMatch(/灯泡/);
  });

  it('hides drawDeck and opponent hands in viewer projection', () => {
    const state = foundryEngine.createInitialState(makeSeats(3), { mode: 'standard' }, mulberry32(11));
    const v0 = projectFoundryForViewer(state, 0);
    expect(v0.myHand.length).toBe(8);
    expect(v0.players[1].handCount).toBe(8);
    expect((v0 as unknown as { drawDeck?: unknown }).drawDeck).toBeUndefined();
    const spec = projectFoundryForViewer(state, null);
    expect(spec.myHand).toEqual([]);
    expect(spec.drawDeckCount).toBe(state.drawDeck.length);
  });

  it('completes full 2p, 3p, and 4p quick and standard bot games through canal->rail transition to settlement', () => {
    const cases: Array<{ count: number; mode: 'quick' | 'standard'; seed: number }> = [
      { count: 2, mode: 'quick', seed: 101 },
      { count: 3, mode: 'quick', seed: 202 },
      { count: 4, mode: 'quick', seed: 303 },
      { count: 3, mode: 'standard', seed: 404 },
    ];

    for (const tc of cases) {
      const rng = mulberry32(tc.seed);
      let state: FoundryState = foundryEngine.createInitialState(makeSeats(tc.count), { mode: tc.mode }, rng);
      let sawRailTransition = false;
      let steps = 0;

      while (state.phase !== 'finished') {
        steps += 1;
        expect(steps).toBeLessThan(1200);
        const seat = foundryEngine.getCurrentTurnSeat(state);
        expect(seat).not.toBeNull();
        const act = foundryEngine.chooseBotAction(state, seat!, rng, seat! % 2 === 0 ? 'hard' : 'normal');
        expect(act).not.toBeNull();
        const res = foundryEngine.applyAction(state, seat!, act!, rng);
        state = res.state;
        if (state.era === 'rail') sawRailTransition = true;
      }

      expect(sawRailTransition).toBe(true);
      const result = foundryEngine.extractMatchResult(state);
      expect(result.participants).toHaveLength(tc.count);
      expect(result.participants[0].seatIndex).toBe(result.winnerSeatIndex);
      expect(result.participants[0].score).toBeGreaterThanOrEqual(result.participants[1].score);
    }
  });

  it('shows clear skill advantage: hard bot beats easy bot over simulated 2p quick matches', () => {
    let hardWins = 0;
    const total = 16;
    for (let i = 0; i < total; i++) {
      const rng = mulberry32(900 + i * 37);
      const seats = makeSeats(2);
      const hardSeat = i % 2;
      let state = foundryEngine.createInitialState(seats, { mode: 'quick' }, rng);
      while (state.phase !== 'finished') {
        const seat = foundryEngine.getCurrentTurnSeat(state)!;
        const lvl = seat === hardSeat ? 'hard' : 'easy';
        const act = foundryEngine.chooseBotAction(state, seat, rng, lvl)!;
        state = foundryEngine.applyAction(state, seat, act, rng).state;
      }
      const res = foundryEngine.extractMatchResult(state);
      if (res.winnerSeatIndex === hardSeat) hardWins += 1;
    }
    expect(hardWins).toBeGreaterThanOrEqual(11);
  });
});
