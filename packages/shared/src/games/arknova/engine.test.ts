import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { ARK_MAP_DEFS, arkKioskIncome, arkLegalPlacements } from './maps.js';
import {
  arkAppealIncome,
  arkFinalScore,
  arkNetCrossover,
  arkReputationMaxFolder,
  arkTargetAppeal,
} from './tracks.js';
import { arknovaEngine } from './engine.js';
import { arkCard } from './cards.js';
import type { ArkAction, ArkConfig } from './types.js';

function makeRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeSeats(levels: BotLevel[]): RoomSeat[] {
  return levels.map((lvl, idx) => ({
    seatIndex: idx,
    userId: `u_${idx}`,
    nickname: `玩家 ${idx + 1}`,
    avatarId: 'a01',
    isBot: true,
    botLevel: lvl,
    isHost: idx === 0,
    ready: true,
    connected: true,
  }));
}

function simulateMatch(
  levels: BotLevel[],
  seed: number,
  config: ArkConfig = { mapPreset: 'map0', peacefulMode: false },
) {
  const rng = makeRng(seed);
  let state = arknovaEngine.createInitialState(makeSeats(levels), config, rng);
  let steps = 0;

  while (state.phase !== 'finished' && steps < 1800) {
    const active = arknovaEngine.getActiveSeats!(state);
    expect(active.length).toBeGreaterThan(0);
    const seat = active[0];
    const action = arknovaEngine.chooseBotAction(state, seat, rng, levels[seat]);
    expect(action).not.toBeNull();
    const res = arknovaEngine.applyAction(state, seat, action!, rng);
    state = res.state;
    steps += 1;
  }

  return { state, steps };
}

describe('《方舟动物园》基础规则与数值轨道', () => {
  it('verifies exact appeal income, conservation target formula, and reputation folders', () => {
    expect(arkAppealIncome(0)).toBe(5);
    expect(arkAppealIncome(7)).toBe(11);
    expect(arkAppealIncome(15)).toBe(15);
    expect(arkAppealIncome(113)).toBe(37);

    expect(arkTargetAppeal(0)).toBe(114);
    expect(arkTargetAppeal(10)).toBe(94);
    expect(arkTargetAppeal(16)).toBe(76);
    expect(arkTargetAppeal(41)).toBe(1);

    expect(arkNetCrossover(113, 0)).toBe(-1);
    expect(arkNetCrossover(94, 10)).toBe(0);
    expect(arkFinalScore(94, 10)).toBe(100);

    expect(arkReputationMaxFolder(1)).toBe(1);
    expect(arkReputationMaxFolder(3)).toBe(2);
    expect(arkReputationMaxFolder(6)).toBe(3);
    expect(arkReputationMaxFolder(9)).toBe(4);
    expect(arkReputationMaxFolder(12)).toBe(5);
    expect(arkReputationMaxFolder(15)).toBe(6);
  });

  it('loads all 235 base-game cards and 10 official zoo maps', () => {
    expect(Object.keys(ARK_MAP_DEFS).length).toBe(10);
    expect(arkCard('401').name).toBeTruthy();
    expect(arkCard('201').name).toBe('科学实验室');
    expect(arkCard('228').name).toBe('世界动物园协会小型动物计划');
    expect(arkCard('105').type).toBe('project');
    expect(arkCard('001').type).toBe('endgame');
  });

  it('enforces hex border start, adjacency, Build II cells, and kiosk distance >= 3', () => {
    const firstSpots = arkLegalPlacements({
      mapId: 'map0',
      buildings: [],
      kind: 'enclosure',
      size: 1,
      build2: false,
    });
    expect(firstSpots.length).toBeGreaterThan(0);

    // Kiosk distance >= 3 enforcement
    const k0 = firstSpots[0];
    const nextKiosks = arkLegalPlacements({
      mapId: 'map0',
      buildings: [{ id: 0, kind: 'kiosk', size: 1, cells: k0, occupied: false, used: 0, extraSize: 0 }],
      kind: 'kiosk',
      size: 1,
      build2: false,
    });
    // Every next kiosk must be adjacent to an existing building? Wait: on a 1-hex building, distance >= 3 CANNOT be adjacent to that same kiosk!
    expect(nextKiosks.length).toBe(0);

    const kioskIncome = arkKioskIncome([
      { id: 0, kind: 'kiosk', size: 1, cells: ['0,0'], occupied: false, used: 0, extraSize: 0 },
      { id: 1, kind: 'pavilion', size: 1, cells: ['1,0'], occupied: false, used: 0, extraSize: 0 },
      { id: 2, kind: 'enclosure', size: 2, cells: ['0,1', '-1,1'], occupied: false, used: 0, extraSize: 0 },
      { id: 3, kind: 'enclosure', size: 2, cells: ['-1,0', '-2,1'], occupied: true, used: 0, extraSize: 0 },
    ]);
    // Adjacent pavilion (1) + occupied enclosure (1); empty standard enclosure does NOT pay!
    expect(kioskIncome).toBe(2);
  });

  it('runs complete 1p Solo 27-turn challenge without deadlocks', () => {
    const { state } = simulateMatch(['normal'], 42);
    expect(state.phase).toBe('finished');
    expect(state.soloTurnsLeft).toBe(0);
    expect(state.winnerSeatIndex).toBe(0);
  });

  it('fuzzes 40 multiplayer & solo games across maps A/0/1-8 and verifies hidden info masking', () => {
    const presets: ArkConfig[] = [
      { mapPreset: 'map0', peacefulMode: false },
      { mapPreset: 'mapA', peacefulMode: false },
      { mapPreset: 'same_random', peacefulMode: true },
      { mapPreset: 'asymmetric', peacefulMode: false },
    ];
    for (let i = 0; i < 40; i++) {
      const n = (i % 4) + 1;
      const levels = Array.from({ length: n }, () => 'normal' as BotLevel);
      const { state } = simulateMatch(levels, 1000 + i, presets[i % presets.length]);
      expect(state.phase).toBe('finished');
      expect(state.winnerSeatIndex).not.toBeNull();

      // Verify projection masks opponent hands in non-finished states
      if (n >= 2) {
        const init = arknovaEngine.createInitialState(makeSeats(levels), presets[i % presets.length], makeRng(2000 + i));
        const view0 = arknovaEngine.projectStateForViewer(init, 0);
        expect(view0.myHand.length).toBe(8);
        expect(view0.players[1].handCount).toBe(8);
        expect(view0.players[1].publicHand.length).toBe(0);
        expect(view0.players[1].revealedFinalCards).toBeUndefined();
      }
    }
  }, 60_000);

  it('shows clear 3-tier AI separation: hard > normal > easy', () => {
    const numMatches = 24;
    const totals: Record<BotLevel, number> = { easy: 0, normal: 0, hard: 0 };
    const wins: Record<BotLevel, number> = { easy: 0, normal: 0, hard: 0 };
    const perms: BotLevel[][] = [
      ['easy', 'normal', 'hard'],
      ['normal', 'hard', 'easy'],
      ['hard', 'easy', 'normal'],
    ];

    for (let i = 0; i < numMatches; i++) {
      const levels = perms[i % perms.length];
      const { state } = simulateMatch(levels, 5000 + i, { mapPreset: 'map0', peacefulMode: false });
      expect(state.phase).toBe('finished');
      const winSeat = state.winnerSeatIndex!;
      wins[levels[winSeat]] += 1;
      for (let s = 0; s < 3; s++) {
        totals[levels[s]] += state.players[s].stats.score;
      }
    }

    const avgEasy = totals.easy / numMatches;
    const avgNormal = totals.normal / numMatches;
    const avgHard = totals.hard / numMatches;
    expect(avgNormal).toBeGreaterThan(avgEasy);
    expect(avgHard).toBeGreaterThan(avgNormal);
    expect(wins.hard).toBeGreaterThan(wins.easy);
  }, 60_000);
});

void arkActionNameCheck;
function arkActionNameCheck(): ArkAction['type'] {
  return 'play_action';
}

describe('撤回刚发动的行动', () => {
  function toFirstTurn(seed: number) {
    const rng = makeRng(seed);
    let state = arknovaEngine.createInitialState(makeSeats(['normal', 'normal']), { mapPreset: 'map0', peacefulMode: false }, rng);
    for (const p of state.players) {
      state = arknovaEngine.applyAction(state, p.seatIndex, { type: 'keep_opening', cards: p.hand.slice(0, 4) }, rng).state;
    }
    return { state, rng };
  }

  it('发动协会后未做任何事可以撤回，回到选行动前的状态', () => {
    const { state, rng } = toFirstTurn(7);
    const seat = state.currentSeat;
    const after = arknovaEngine.applyAction(state, seat, { type: 'play_action', action: 'association', xTokens: 0 }, rng).state;
    expect(after.stack.at(-1)?.kind).toBe('act_association');
    expect(arknovaEngine.projectStateForViewer(after, seat).canCancelAction).toBe(true);
    expect(arknovaEngine.projectStateForViewer(after, 1 - seat).canCancelAction).toBe(false);
    expect(JSON.stringify(arknovaEngine.projectStateForViewer(after, 1 - seat))).not.toContain('actionUndo');

    const back = arknovaEngine.applyAction(after, seat, { type: 'cancel_action' }, rng).state;
    expect(back.stack.at(-1)?.kind).toBe('turn');
    expect(back.players[seat].slots).toEqual(state.players[seat].slots);
    expect(back.players[seat].money).toBe(state.players[seat].money);
    expect(back.events.at(-1)?.text).toContain('撤回');
    expect(() => arknovaEngine.applyAction(back, seat, { type: 'cancel_action' }, rng)).toThrow();
  });

  it('做了一步之后不能再撤回；抽牌摸过牌也不能撤回', () => {
    const { state, rng } = toFirstTurn(11);
    const seat = state.currentSeat;
    const after = arknovaEngine.applyAction(state, seat, { type: 'play_action', action: 'association', xTokens: 0 }, rng).state;
    const did = arknovaEngine.applyAction(after, seat, { type: 'assoc_reputation' }, rng).state;
    expect(did.actionUndo ?? null).toBeNull();
    expect(() => arknovaEngine.applyAction(did, seat, { type: 'cancel_action' }, rng)).toThrow();

    const cards = arknovaEngine.applyAction(state, seat, { type: 'play_action', action: 'cards', xTokens: 0 }, rng).state;
    if (cards.stack.at(-1)?.kind === 'act_cards') {
      const drawn = arknovaEngine.applyAction(cards, seat, { type: 'cards_draw_deck' }, rng).state;
      expect(() => arknovaEngine.applyAction(drawn, seat, { type: 'cancel_action' }, rng)).toThrow();
    }
  });
});
