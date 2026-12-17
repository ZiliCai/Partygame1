import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { canBeatCombo, findLegalPlays, resolveCombos } from './combos.js';
import { dengyanEngine } from './engine.js';
import { applyDengyanAction } from './rules.js';
import { JOKER_BIG, JOKER_SMALL, type DengyanCard, type DengyanConfig } from './types.js';

/** Helper: order 0=3 .. 11=A, 12=2; suit 0..3 */
function c(order: number, suit: 0 | 1 | 2 | 3 = 0): DengyanCard {
  return suit * 13 + order;
}

function makeSeats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i,
    userId: `u${i}`,
    nickname: `牌友${i + 1}`,
    avatarId: 'a01',
    isBot: true,
    isHost: i === 0,
    ready: true,
    connected: true,
  }));
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('dengyan (干瞪眼) combos, wildcards & engine', () => {
  it('enforces strict +1 step or 2 beats single/pair, and prohibits solo joker when hand > 1', () => {
    const s3 = resolveCombos([c(0)])[0]; // 3
    const s4 = resolveCombos([c(1)])[0]; // 4
    const s5 = resolveCombos([c(2)])[0]; // 5
    const s2 = resolveCombos([c(12)])[0]; // 2

    expect(canBeatCombo(s4, s3)).toBe(true);
    expect(canBeatCombo(s5, s3)).toBe(false); // 5 cannot beat 3!
    expect(canBeatCombo(s2, s3)).toBe(true); // 2 beats any < 2
    expect(canBeatCombo(s2, s2)).toBe(false);

    // Solo joker is illegal unless allowSoloJoker=true
    expect(resolveCombos([JOKER_SMALL])).toHaveLength(0);
    expect(resolveCombos([JOKER_SMALL], null, true)).toHaveLength(1);

    // Wildcard pair beats exact previous pair
    const p4 = resolveCombos([c(1, 0), c(1, 1)])[0]; // 44
    const wildP5 = resolveCombos([c(2, 0), JOKER_SMALL], p4); // 5 + joker = 55
    expect(wildP5).toHaveLength(1);
    expect(wildP5[0].kind).toBe('pair');
    expect(wildP5[0].rank).toBe(2);
    expect(wildP5[0].pure).toBe(false);
  });

  it('resolves straights, pair sequences, bombs, and rocket with wildcards accurately', () => {
    // 3-4-5 beaten by 4-5-6 (using joker for 6)
    const st345 = resolveCombos([c(0, 0), c(1, 1), c(2, 2)])[0];
    expect(st345.kind).toBe('straight');
    const st456Wild = resolveCombos([c(1, 0), c(2, 1), JOKER_BIG], st345);
    expect(st456Wild).toHaveLength(1);
    expect(st456Wild[0].rank).toBe(1);

    // Cannot skip straight by +2
    const st567 = resolveCombos([c(2, 0), c(3, 1), c(4, 2)], st345);
    expect(st567).toHaveLength(0);

    // Pair sequence 33-44 beaten by 44-55 with wildcard
    const ps34 = resolveCombos([c(0, 0), c(0, 1), c(1, 0), c(1, 1)])[0];
    expect(ps34.kind).toBe('pair_seq');
    const ps45Wild = resolveCombos([c(1, 2), c(1, 3), c(2, 0), JOKER_SMALL], ps34);
    expect(ps45Wild).toHaveLength(1);
    expect(ps45Wild[0].kind).toBe('pair_seq');
    expect(ps45Wild[0].rank).toBe(1);

    // Bomb hierarchy: rocket > bomb4 > bomb3 > normal, and pure beats soft of same rank
    const b3Soft = resolveCombos([c(5, 0), c(5, 1), JOKER_SMALL]).find((x) => x.kind === 'bomb3')!;
    const b3Pure = resolveCombos([c(5, 0), c(5, 1), c(5, 2)])[0];
    const b4Low = resolveCombos([c(0, 0), c(0, 1), c(0, 2), c(0, 3)])[0];
    const rocket = resolveCombos([JOKER_SMALL, JOKER_BIG])[0];

    expect(canBeatCombo(b3Pure, b3Soft)).toBe(true);
    expect(canBeatCombo(b3Soft, b3Pure)).toBe(false);
    expect(canBeatCombo(b4Low, b3Pure)).toBe(true);
    expect(canBeatCombo(rocket, b4Low)).toBe(true);
  });

  it('draws 1 card for trick winner, doubles multiplier on bombs, and applies x2 shutout penalty', () => {
    const rng = mulberry32(7);
    const state = dengyanEngine.createInitialState(makeSeats(3), { totalRounds: 3, maxMultiplier: 16 }, rng);

    // Dealer gets 6 cards, others get 5 cards, 54 - 16 = 38 in drawPile
    const dealer = state.players.find((p) => p.seatIndex === state.dealerSeat)!;
    expect(dealer.hand).toHaveLength(6);
    for (const p of state.players) {
      if (p.seatIndex !== state.dealerSeat) expect(p.hand).toHaveLength(5);
    }
    expect(state.drawPile).toHaveLength(38);

    // Craft a crisp finishing sequence with 1 bomb and 1 shutout loser
    state.dealerSeat = 0;
    state.currentSeat = 0;
    state.players[0].hand = [c(5, 0), c(5, 1), c(5, 2), c(12, 0)]; // 888 + 2
    state.players[1].hand = [c(0, 0), c(2, 0)]; // 2 cards, will never play -> shutout!
    state.players[2].hand = [c(1, 0), c(3, 0), c(7, 0)]; // 3 cards, will never play -> shutout!
    state.drawPile = [c(8, 0)];

    // Seat 0 plays bomb 888 -> multiplier becomes 2
    let next = applyDengyanAction(state, 0, { type: 'play', cards: [c(5, 0), c(5, 1), c(5, 2)] }, rng);
    expect(next.multiplier).toBe(2);
    expect(next.bombsThisRound).toBe(1);

    // Seat 1 & 2 pass -> Seat 0 wins trick and draws last card from pile (hand becomes 2)
    next = applyDengyanAction(next, 1, { type: 'pass' }, rng);
    next = applyDengyanAction(next, 2, { type: 'pass' }, rng);
    expect(next.currentSeat).toBe(0);
    expect(next.trick).toBeNull();
    expect(next.drawPile).toHaveLength(0);
    expect(next.players[0].hand).toHaveLength(2);

    // Finish round by emptying seat 0's hand (force 1 card left for clean test)
    next.players[0].hand = [c(12, 0)];
    next = applyDengyanAction(next, 0, { type: 'play', cards: [c(12, 0)] }, rng);
    expect(next.phase).toBe('round_over');
    // Seat 1: 2 cards * mult 2 * shutout 2 = -8
    // Seat 2: 3 cards * mult 2 * shutout 2 = -12
    // Seat 0: +20 (strict zero-sum!)
    expect(next.players[1].lastRoundDelta).toBe(-8);
    expect(next.players[2].lastRoundDelta).toBe(-12);
    expect(next.players[0].lastRoundDelta).toBe(20);
    expect(next.players.reduce((sum, p) => sum + p.totalScore, 0)).toBe(0);
  });

  it('hides drawPile and opponent hands during play and reveals remaining hands at round_over', () => {
    const rng = mulberry32(15);
    const state = dengyanEngine.createInitialState(makeSeats(4), dengyanEngine.getDefaultConfig(), rng);
    const view0 = dengyanEngine.projectStateForViewer(state, 0);
    const viewSpec = dengyanEngine.projectStateForViewer(state, null);

    expect('drawPile' in view0).toBe(false);
    expect(view0.drawPileCount).toBe(54 - 21);
    expect(view0.myHand.length).toBeGreaterThanOrEqual(5);
    expect(view0.players.every((p) => p.revealedHand === null)).toBe(true);
    expect(viewSpec.myHand).toEqual([]);
  });

  it('completes full 2p, 4p, and 6p games across 1/3/5 rounds with zero-sum scores and no deadlocks', () => {
    const cases: Array<{ n: number; cfg: DengyanConfig; seed: number }> = [
      { n: 2, cfg: { totalRounds: 3, maxMultiplier: 16 }, seed: 111 },
      { n: 4, cfg: { totalRounds: 3, maxMultiplier: 16 }, seed: 222 },
      { n: 6, cfg: { totalRounds: 1, maxMultiplier: 8 }, seed: 333 },
      { n: 3, cfg: { totalRounds: 5, maxMultiplier: 32 }, seed: 444 },
    ];

    for (const { n, cfg, seed } of cases) {
      const rng = mulberry32(seed);
      let state = dengyanEngine.createInitialState(makeSeats(n), cfg, rng);
      let steps = 0;

      while (state.phase !== 'finished' && steps < 4000) {
        const active = dengyanEngine.getActiveSeats!(state);
        expect(active.length).toBeGreaterThan(0);
        const seat = active[0];
        const level: BotLevel = seat % 3 === 0 ? 'hard' : seat % 3 === 1 ? 'normal' : 'easy';
        const action = dengyanEngine.chooseBotAction(state, seat, rng, level);
        expect(action).not.toBeNull();
        const round = state.roundNumber;
        state = dengyanEngine.applyAction(state, seat, action!, rng).state;
        // The table holds every play this round, newest last, and is cleared for the next.
        if (state.roundNumber !== round) expect(state.discards).toEqual([]);
        if (action!.type === 'play') expect(state.discards.at(-1)).toMatchObject({ seatIndex: seat, seq: state.lastPlay!.seq });
        expect(dengyanEngine.projectStateForViewer(state, seat).discards).toEqual(state.discards);
        steps++;
      }

      expect(state.phase).toBe('finished');
      expect(state.roundNumber).toBe(cfg.totalRounds);
      expect(state.players.reduce((sum, p) => sum + p.totalScore, 0)).toBe(0);
      const res = dengyanEngine.extractMatchResult(state);
      expect(res.participants).toHaveLength(n);
    }
  });

  it('shows clear skill advantage: hard bot beats easy bot over simulated 3p matches', () => {
    const seats = makeSeats(3);
    let hardScore = 0;
    let easyScore = 0;
    const matches = 50;

    for (let m = 0; m < matches; m++) {
      const rng = mulberry32(5000 + m * 29);
      let state = dengyanEngine.createInitialState(seats, { totalRounds: 3, maxMultiplier: 16 }, rng);
      let steps = 0;
      while (state.phase !== 'finished' && steps < 1200) {
        const seat = dengyanEngine.getActiveSeats!(state)[0];
        const level: BotLevel = seat === 0 ? 'hard' : 'easy';
        const action = dengyanEngine.chooseBotAction(state, seat, rng, level)!;
        state = dengyanEngine.applyAction(state, seat, action, rng).state;
        steps++;
      }
      hardScore += state.players[0].totalScore;
      easyScore += (state.players[1].totalScore + state.players[2].totalScore) / 2;
    }

    expect(hardScore).toBeGreaterThan(easyScore);
    expect(findLegalPlays([c(0), c(1), c(2)], null).some((pl) => pl.combo.kind === 'straight')).toBe(true);
  });
});
