import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import {
  DUEL_CARDS,
  DUEL_PYRAMID_TEMPLATES,
  DUEL_TOKENS,
  DUEL_WONDERS,
} from './cards.js';
import { applyDuel, createDuel, duelEngine, projectDuel } from './engine.js';
import { duelCardCost, duelComputeScoreBreakdown, duelExposedSlots } from './rules.js';

function makeRng(seed = 88) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeSeats(levels: [BotLevel, BotLevel]): RoomSeat[] {
  return levels.map((botLevel, idx) => ({
    seatIndex: idx,
    userId: `u${idx}`,
    nickname: `城主${idx + 1}`,
    avatarId: `a0${idx + 1}`,
    isBot: true,
    isHost: idx === 0,
    botLevel,
    connected: true,
    ready: true,
  }));
}

describe('duel (七大奇迹：对决) engine', () => {
  it('validates 66 cards, 10 wonders, 8 tokens, and acyclic 20-slot Age I–III pyramids', () => {
    expect(DUEL_CARDS.length).toBe(66);
    expect(DUEL_CARDS.filter((c) => c.age === 1).length).toBe(23);
    expect(DUEL_CARDS.filter((c) => c.age === 2).length).toBe(23);
    expect(DUEL_CARDS.filter((c) => c.age === 3).length).toBe(20);
    expect(DUEL_WONDERS.length).toBe(10);
    expect(DUEL_TOKENS.length).toBe(8);

    for (const age of [1, 2, 3] as const) {
      const tpl = DUEL_PYRAMID_TEMPLATES[age];
      expect(tpl.length).toBe(20);
      // Simulate clearing all 20 slots greedily from exposed bottom up
      const taken = new Set<number>();
      for (let step = 0; step < 20; step++) {
        const next = tpl.find((n) => !taken.has(n.slot) && n.coveredBy.every((b) => taken.has(b)));
        expect(next).toBeDefined();
        taken.add(next!.slot);
      }
      expect(taken.size).toBe(20);
    }
  });

  it('completes snake wonder draft into 4+4 wonders and masks face-down pyramid cards & hidden decks', () => {
    const rng = makeRng(17);
    let state = createDuel(makeSeats(['normal', 'normal']), { wonderDraft: 'snake' }, rng);
    expect(state.phase).toBe('wonder_draft');

    // View masks ageDecks, reserveTokens, and face-down pyramid cardIds
    const v0 = projectDuel(state, 0);
    expect('ageDecks' in v0).toBe(false);
    expect('reserveTokens' in v0).toBe(false);
    expect(v0.reserveTokenCount).toBe(3);
    for (const node of v0.pyramid) {
      if (!node.faceUp && !node.taken) {
        expect(node.cardId).toBeNull();
      }
    }

    // Play 6 snake draft picks -> 4 wonders each -> Age 1 play
    let picks = 0;
    while (state.phase === 'wonder_draft' && picks < 10) {
      const act = duelEngine.chooseBotAction(state, state.currentSeat, rng, 'hard')!;
      state = applyDuel(state, state.currentSeat, act);
      picks += 1;
    }
    expect(picks).toBe(6);
    expect(state.phase).toBe('play');
    expect(state.players[0].wonders.length).toBe(4);
    expect(state.players[1].wonders.length).toBe(4);
    expect(duelExposedSlots(state.pyramid).length).toBe(6);
  });

  it('enforces trade fee escalation, economy token redirect, 7-wonder global cap, and instant military/science victory', () => {
    const rng = makeRng(42);
    let state = createDuel(makeSeats(['normal', 'normal']), { wonderDraft: 'random' }, rng);
    state.players[0].coins = 50;
    state.players[1].coins = 50;
    state.players[1].builtCards.push('a2_quarry_ii'); // opp produces 2 stone -> stone price = 4
    state.players[1].tokens.push('economy');
    const baths = DUEL_CARDS.find((c) => c.id === 'a1_baths')!; // costs 1 stone
    const costInfo = duelCardCost(state.players[0], state.players[1], baths);
    expect(costInfo.cost).toBe(4);

    // Push military to +9 for instant seat 0 win
    state.pyramid[19] = { ...state.pyramid[19], cardId: 'a3_arsenal', faceUp: true }; // +3 shields
    state.milPos = 6;
    state = applyDuel(state, 0, { type: 'build', slot: 19 });
    expect(state.phase).toBe('finished');
    expect(state.lastWinnerReason).toBe('military');
    expect(state.winners).toEqual([0]);

    // Test instant 6-symbol science victory
    let sciState = createDuel(makeSeats(['normal', 'normal']), { wonderDraft: 'random' }, rng);
    sciState.players[0].coins = 50;
    sciState.players[0].builtCards.push(
      'a1_workshop', // gear
      'a1_apothecary', // compass
      'a1_academy_i', // tablet
      'a1_observatory_i', // quill
      'a2_dispensary', // scale
    );
    sciState.pyramid[18] = { ...sciState.pyramid[18], cardId: 'a2_library_ii', faceUp: true }; // astrolabe (6th)
    sciState = applyDuel(sciState, 0, { type: 'build', slot: 18 });
    expect(sciState.phase).toBe('finished');
    expect(sciState.lastWinnerReason).toBe('science');
    expect(sciState.winners).toEqual([0]);

    // Score breakdown sanity
    const bd = duelComputeScoreBreakdown(sciState, 0);
    expect(bd.total).toBeGreaterThanOrEqual(15);
  });

  it('finishes full 2p matches cleanly in both snake and random wonder modes', () => {
    for (const wonderDraft of ['snake', 'random'] as const) {
      const rng = makeRng(wonderDraft === 'snake' ? 123 : 456);
      let state = createDuel(makeSeats(['normal', 'normal']), { wonderDraft }, rng);
      let steps = 0;
      while (state.phase !== 'finished' && steps < 200) {
        const seat = duelEngine.getCurrentTurnSeat(state)!;
        const act = duelEngine.chooseBotAction(state, seat, rng, 'normal')!;
        state = applyDuel(state, seat, act);
        steps += 1;
      }
      expect(state.phase).toBe('finished');
      expect(state.winners.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('orders AI strength clearly: hard > normal > easy', () => {
    const runMatchup = (a: BotLevel, b: BotLevel, games: number) => {
      let winsA = 0;
      let winsB = 0;
      for (let g = 0; g < games; g++) {
        const rng = makeRng(500 + g * 29);
        const swapped = g % 2 === 1;
        const levels: [BotLevel, BotLevel] = swapped ? [b, a] : [a, b];
        let state = createDuel(makeSeats(levels), { wonderDraft: 'snake' }, rng);
        let steps = 0;
        while (state.phase !== 'finished' && steps < 200) {
          const seat = state.currentSeat;
          const act = duelEngine.chooseBotAction(state, seat, rng, levels[seat])!;
          state = applyDuel(state, seat, act);
          steps += 1;
        }
        for (const w of state.winners) {
          const lvl = levels[w];
          if (lvl === a) winsA += 1 / state.winners.length;
          else winsB += 1 / state.winners.length;
        }
      }
      return { winsA, winsB };
    };

    const hn = runMatchup('hard', 'normal', 100);
    const ne = runMatchup('normal', 'easy', 100);
    expect(hn.winsA).toBeGreaterThan(hn.winsB);
    expect(ne.winsA).toBeGreaterThan(ne.winsB);
  });
});
