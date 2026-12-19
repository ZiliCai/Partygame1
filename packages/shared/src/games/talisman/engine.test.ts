import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { MAX_HP, SPELL_IDS, TOTAL_SPELLS } from './data.js';
import { holdChances, talismanEngine as E } from './engine.js';
import type { RackSlot, SpellId, TalismanAction, TalismanState } from './types.js';

function seats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i,
    userId: `u${i}`,
    nickname: `玩家${i + 1}`,
    avatarId: 'fox',
    isBot: true,
    isHost: i === 0,
    ready: true,
    connected: true,
  }));
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const start = (n = 3, seed = 7) => E.createInitialState(seats(n), E.getDefaultConfig(), seeded(seed));

/** Overwrite a player's rack (and put seat 0 on turn) to stage a position. */
function stage(state: TalismanState, racks: Record<number, SpellId[]>, extra: Partial<TalismanState> = {}): TalismanState {
  let seq = 900;
  const s: TalismanState = {
    ...state,
    ...extra,
    currentTurnIdx: extra.currentTurnIdx ?? 0,
    turnCasts: extra.turnCasts ?? 0,
    minNext: extra.minNext ?? 1,
    players: state.players.map((p) => ({
      ...p,
      rack: racks[p.seatIndex]
        ? racks[p.seatIndex].map((spell): RackSlot => ({ id: `x${seq++}`, spell, known: false, ruled: [] }))
        : p.rack,
    })),
  };
  return s;
}

const cast = (spell: SpellId): TalismanAction => ({ type: 'cast', spell });
const act = (s: TalismanState, seat: number, a: TalismanAction, rng: () => number = () => 0.5) => E.applyAction(s, seat, a, rng).state;

function countAll(s: TalismanState): number {
  return s.deck.length + s.secret.length + s.removed.length + s.discard.length + s.players.reduce((n, p) => n + p.rack.filter(Boolean).length, 0);
}

describe('出包魔法师 dealing', () => {
  it.each([
    [2, 12, 10],
    [3, 6, 11],
    [4, 0, 12],
  ])('%i players: %i removed face up, 4 set aside, 5 each, %i in the pile', (n, removed, pile) => {
    const s = start(n);
    expect(s.removed).toHaveLength(removed);
    expect(s.secret).toHaveLength(4);
    expect(s.deckCount).toBe(pile);
    for (const p of s.players) {
      expect(p.rack.filter(Boolean)).toHaveLength(5);
      expect(p.hp).toBe(MAX_HP);
    }
    expect(countAll(s)).toBe(TOTAL_SPELLS);
  });

  it('has as many copies of each talisman as its number', () => {
    const s = start(4);
    const all = [...s.deck, ...s.secret, ...s.removed, ...s.players.flatMap((p) => p.rack.map((r) => r!.spell))];
    for (const id of SPELL_IDS) expect(all.filter((x) => x === id)).toHaveLength(id);
  });
});

describe('hidden information', () => {
  it('hides your own talismans, the pile and the set-aside four', () => {
    const s = start(3);
    const v = E.projectStateForViewer(s, 1);
    expect(v.deck).toEqual([]);
    expect(v.secret).toEqual([]);
    expect(v.deckCount).toBe(s.deckCount);
    expect(v.players[1].rack.every((r) => r!.spell === 0)).toBe(true);
    expect(v.players[0].rack.map((r) => r!.spell)).toEqual(s.players[0].rack.map((r) => r!.spell));
  });

  it('slot ids do not give the talisman away', () => {
    const s = start(4);
    const ids = s.players.flatMap((p) => p.rack.map((r) => r!.id));
    expect(ids.every((id) => /^s\d+$/.test(id))).toBe(true);
  });

  it('spectators see every rack but not the pile', () => {
    const s = start(2);
    const v = E.projectStateForViewer(s, null);
    expect(v.players.every((p) => p.rack.every((r) => r!.spell !== 0))).toBe(true);
    expect(v.deck).toEqual([]);
  });

  it('照架 shows the owner one talisman and keeps the mark private', () => {
    const s0 = stage(start(3), { 0: [4, 8, 8, 7, 6] });
    const s = act(s0, 0, cast(4), () => 0);
    const mine = E.projectStateForViewer(s, 0).players[0].rack;
    const seen = mine.filter((r) => r && r.known);
    expect(seen).toHaveLength(1);
    expect(seen[0]!.spell).not.toBe(0);
    expect(mine.filter((r) => r && !r.known).every((r) => r!.spell === 0)).toBe(true);
    // Others still see the talisman but not the mark.
    expect(E.projectStateForViewer(s, 1).players[0].rack.some((r) => r?.known)).toBe(false);
  });
});

describe('casting', () => {
  it('a hit moves the talisman to the discard and applies it', () => {
    const s0 = stage(start(3), { 0: [7, 8, 8, 6, 5] });
    const s = act(s0, 0, cast(7));
    expect(s.discard).toEqual([7]);
    expect(s.players[1].hp).toBe(5); // 烈火: next player
    expect(s.players[0].rack.filter(Boolean)).toHaveLength(4);
    expect(s.turnCasts).toBe(1);
    expect(s.minNext).toBe(7);
  });

  it('calls in one turn must not go down', () => {
    const s = act(stage(start(3), { 0: [7, 8, 8, 6, 5] }), 0, cast(7));
    expect(() => act(s, 0, cast(6))).toThrow();
    expect(E.getLegalActions(s, 0).map((a) => a.spell ?? 'stop')).toEqual([7, 8, 'stop']);
  });

  it('you must call at least once before stopping', () => {
    const s = stage(start(3), { 0: [7, 8, 8, 6, 5] });
    expect(() => act(s, 0, { type: 'stop' })).toThrow();
  });

  it('stopping refills empty slots in place and passes the turn', () => {
    let s = act(stage(start(3), { 0: [7, 8, 8, 6, 5] }), 0, cast(7));
    const ids = s.players[0].rack.map((r) => r?.id);
    s = act(s, 0, { type: 'stop' });
    expect(s.players[0].rack.filter(Boolean)).toHaveLength(5);
    expect(s.players[0].rack.slice(1).map((r) => r?.id)).toEqual(ids.slice(1));
    expect(s.currentTurnIdx).toBe(1);
  });

  it('a miss costs 1 (雷霆 costs 2), ends the turn and rules that talisman out', () => {
    const base = stage(start(3), { 0: [8, 8, 8, 6, 5] });
    const s = act(base, 0, cast(7));
    expect(s.players[0].hp).toBe(MAX_HP - 1);
    expect(s.currentTurnIdx).toBe(1);
    expect(s.players[0].rack.every((r) => r!.ruled.includes(7))).toBe(true);
    expect(act(base, 0, cast(1)).players[0].hp).toBe(MAX_HP - 2);
  });

  it('雷霆 rolls 1–3 for everyone else', () => {
    const s0 = stage(start(4), { 0: [1, 8, 8, 6, 5] });
    const s = act(s0, 0, cast(1), () => 0.99); // roll 3
    expect(s.lastCast?.roll).toBe(3);
    expect(s.players.slice(1).map((p) => p.hp)).toEqual([3, 3, 3]);
    expect(s.players[0].hp).toBe(MAX_HP);
  });

  it('借气 drains each other player and heals you; heals cap at 6', () => {
    const s0 = stage(start(3), { 0: [2, 8, 8, 6, 5] });
    s0.players[0].hp = 4;
    const s = act(s0, 0, cast(2));
    expect(s.players.map((p) => p.hp)).toEqual([5, 5, 5]);
    const full = act(stage(start(3), { 0: [3, 8, 8, 6, 5] }), 0, cast(3));
    expect(full.players[0].hp).toBe(MAX_HP);
  });

  it('穿堂 hits both neighbours, but the only opponent just once in two-player games', () => {
    const s4 = act(stage(start(4), { 0: [5, 8, 8, 6, 7] }), 0, cast(5));
    expect(s4.players.map((p) => p.hp)).toEqual([6, 5, 6, 5]);
    const s2 = act(stage(start(2), { 0: [5, 8, 8, 6, 7] }), 0, cast(5));
    expect(s2.players[1].hp).toBe(5);
  });

  it('寒冰 hits the player before you', () => {
    const s = act(stage(start(4), { 0: [6, 8, 8, 6, 7] }), 0, cast(6));
    expect(s.players[3].hp).toBe(5);
  });
});

describe('ending a round', () => {
  it('a knockout: finisher +3, other survivors +1; the next round starts after the finisher', () => {
    const s0 = stage(start(3), { 0: [7, 8, 8, 6, 5] });
    s0.players[1].hp = 1;
    const s = act(s0, 0, cast(7));
    expect(s.lastRound?.kind).toBe('ko');
    expect(s.players.map((p) => p.score)).toEqual([3, 0, 1]);
    expect(s.round).toBe(2);
    expect(s.currentTurnIdx).toBe(1);
    expect(s.players.every((p) => p.hp === MAX_HP && p.rack.filter(Boolean).length === 5)).toBe(true);
    expect(countAll(s)).toBe(TOTAL_SPELLS);
  });

  it('emptying your rack ends the round at once: +3 for you, nothing for the others', () => {
    let s = stage(start(3), { 0: [5, 6] });
    s = act(s, 0, cast(5));
    s = act(s, 0, cast(6));
    expect(s.lastRound?.kind).toBe('empty');
    expect(s.lastRound?.points).toEqual({ 0: 3, 1: 0, 2: 0 });
  });

  it('knocking yourself out gives everyone else +1 and they start after you', () => {
    const s0 = stage(start(3), { 0: [8, 8, 8, 6, 5] });
    s0.players[0].hp = 1;
    const s = act(s0, 0, cast(7));
    expect(s.lastRound?.kind).toBe('backfire');
    expect(s.lastRound?.finisher).toBeNull();
    expect(s.players.map((p) => p.score)).toEqual([0, 1, 1]);
    expect(s.currentTurnIdx).toBe(1);
  });

  it('reveals the set-aside four and every rack in the round summary', () => {
    const s0 = stage(start(3), { 0: [7, 8, 8, 6, 5] });
    s0.players[1].hp = 1;
    const s = act(s0, 0, cast(7));
    expect(s.lastRound?.secret).toHaveLength(4);
    expect(s.lastRound?.racks[0]).toEqual([8, 8, 6, 5]);
  });

  it('reaching 8 ends the game; ties go to the one with more HP left', () => {
    const s0 = stage(start(3), { 0: [7, 8, 8, 6, 5] });
    s0.players[0].score = 5;
    s0.players[2].score = 7;
    s0.players[2].hp = 6;
    s0.players[0].hp = 4;
    s0.players[1].hp = 1;
    const s = act(s0, 0, cast(7));
    expect(s.phase).toBe('finished');
    expect(s.players.map((p) => p.score)).toEqual([8, 0, 8]);
    expect(s.winnerSeatIndices).toEqual([2]);
    expect(E.extractMatchResult(s).winnerSeatIndex).toBe(2);
  });
});

describe('bots', () => {
  it.each([2, 3, 4])('%i bots finish a game at every level', (n) => {
    for (const level of ['easy', 'normal', 'hard'] as BotLevel[]) {
      const rng = seeded(11 * n);
      let s = E.createInitialState(seats(n), E.getDefaultConfig(), rng);
      let guard = 0;
      while (s.phase !== 'finished' && guard++ < 3000) {
        const seat = E.getCurrentTurnSeat(s)!;
        const a = E.chooseBotAction(s, seat, rng, level)!;
        s = E.applyAction(s, seat, a, rng).state;
        expect(countAll(s)).toBe(TOTAL_SPELLS);
      }
      expect(s.phase).toBe('finished');
    }
  });

  it('never peeks at its own talismans', () => {
    const s = start(3, 21);
    // Swap seat 0's hidden talismans for something else: its choice must not change.
    const swapped: TalismanState = {
      ...s,
      players: s.players.map((p, i) => (i === 0 ? { ...p, rack: p.rack.map((r) => (r ? { ...r, spell: r.spell === 8 ? 7 : 8 } : null)) } : p)),
    };
    for (const level of ['easy', 'normal', 'hard'] as BotLevel[]) {
      expect(E.chooseBotAction(swapped, 0, seeded(3), level)).toEqual(E.chooseBotAction(s, 0, seeded(3), level));
    }
  });

  it('knows for sure what a slot holds once the count rules everything else out', () => {
    const s = stage(start(2), { 0: [8, 8, 8, 8, 8] });
    // Every 8 is accounted for elsewhere except the five on its own rack.
    s.removed = [];
    s.discard = [];
    const v = E.projectStateForViewer(s, 0);
    expect(holdChances(v, 0)[8]).toBeGreaterThan(0.5);
  });
});
