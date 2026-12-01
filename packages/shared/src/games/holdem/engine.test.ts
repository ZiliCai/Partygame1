import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { computePots, evaluateBestHand, evaluateFive } from './evaluator.js';
import { holdemEngine } from './engine.js';
import { applyHoldemAction, getHoldemActionBounds } from './rules.js';
import type { HoldemCard, HoldemConfig } from './types.js';

function makeCard(rank: number, suit: 0 | 1 | 2 | 3): HoldemCard {
  return suit * 13 + (rank - 2);
}

function makeSeats(n: number): RoomSeat[] {
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i,
    userId: `u${i}`,
    nickname: `玩家${i + 1}`,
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

describe('holdem (德州扑克) evaluator & engine', () => {
  it('ranks all 10 hand categories accurately including wheel straight and kickers', () => {
    const royal = evaluateFive([makeCard(14, 0), makeCard(13, 0), makeCard(12, 0), makeCard(11, 0), makeCard(10, 0)]);
    const sf = evaluateFive([makeCard(9, 1), makeCard(8, 1), makeCard(7, 1), makeCard(6, 1), makeCard(5, 1)]);
    const wheelSf = evaluateFive([makeCard(14, 2), makeCard(2, 2), makeCard(3, 2), makeCard(4, 2), makeCard(5, 2)]);
    const quads = evaluateFive([makeCard(10, 0), makeCard(10, 1), makeCard(10, 2), makeCard(10, 3), makeCard(14, 0)]);
    const fh = evaluateFive([makeCard(12, 0), makeCard(12, 1), makeCard(12, 2), makeCard(4, 0), makeCard(4, 1)]);
    const flush = evaluateFive([makeCard(14, 3), makeCard(11, 3), makeCard(8, 3), makeCard(4, 3), makeCard(2, 3)]);
    const straight6 = evaluateFive([makeCard(6, 0), makeCard(5, 1), makeCard(4, 2), makeCard(3, 3), makeCard(2, 0)]);
    const wheel = evaluateFive([makeCard(14, 0), makeCard(5, 1), makeCard(4, 2), makeCard(3, 3), makeCard(2, 0)]);
    const trips = evaluateFive([makeCard(8, 0), makeCard(8, 1), makeCard(8, 2), makeCard(13, 0), makeCard(7, 1)]);
    const twoPairHi = evaluateFive([makeCard(13, 0), makeCard(13, 1), makeCard(9, 2), makeCard(9, 3), makeCard(14, 0)]);
    const twoPairLo = evaluateFive([makeCard(13, 2), makeCard(13, 3), makeCard(9, 0), makeCard(9, 1), makeCard(12, 0)]);
    const pair = evaluateFive([makeCard(14, 0), makeCard(14, 1), makeCard(11, 2), makeCard(7, 3), makeCard(3, 0)]);
    const high = evaluateFive([makeCard(14, 0), makeCard(12, 1), makeCard(9, 2), makeCard(6, 3), makeCard(2, 0)]);

    expect(royal.category).toBe(9);
    expect(sf.category).toBe(8);
    expect(wheelSf.category).toBe(8);
    expect(quads.category).toBe(7);
    expect(fh.category).toBe(6);
    expect(flush.category).toBe(5);
    expect(straight6.category).toBe(4);
    expect(wheel.category).toBe(4);
    expect(trips.category).toBe(3);
    expect(twoPairHi.category).toBe(2);
    expect(pair.category).toBe(1);
    expect(high.category).toBe(0);

    const ordered = [royal, sf, wheelSf, quads, fh, flush, straight6, wheel, trips, twoPairHi, twoPairLo, pair, high];
    for (let i = 0; i < ordered.length - 1; i++) {
      expect(ordered[i].score).toBeGreaterThan(ordered[i + 1].score);
    }

    // 7-card best hand picks flush over two pair
    const best7 = evaluateBestHand([
      makeCard(14, 1),
      makeCard(10, 1),
      makeCard(7, 1),
      makeCard(4, 1),
      makeCard(2, 1),
      makeCard(14, 0),
      makeCard(10, 2),
    ]);
    expect(best7.category).toBe(5);
    expect(best7.bestFive).toHaveLength(5);
  });

  it('splits main pot and multiple side pots accurately while conserving chips', () => {
    const pots = computePots([
      { seatIndex: 0, handBet: 100, folded: false },
      { seatIndex: 1, handBet: 300, folded: false },
      { seatIndex: 2, handBet: 500, folded: false },
      { seatIndex: 3, handBet: 200, folded: true },
    ]);
    // Layer 100: 4*100 = 400 (eligible 0,1,2)
    // Layer 200: 3*100 = 300 (eligible 1,2) + Layer 300: 2*100 = 200 (eligible 1,2) => merged 500 (eligible 1,2)
    // Layer 500: 1*200 = 200 (eligible 2)
    expect(pots).toEqual([
      { amount: 400, eligibleSeats: [0, 1, 2] },
      { amount: 500, eligibleSeats: [1, 2] },
      { amount: 200, eligibleSeats: [2] },
    ]);
    const total = pots.reduce((s, p) => s + p.amount, 0);
    expect(total).toBe(1100);
  });

  it('enforces heads-up blind order and hides opponent hole cards & deck in projections', () => {
    const seats = makeSeats(2);
    const rng = mulberry32(42);
    const state = holdemEngine.createInitialState(seats, holdemEngine.getDefaultConfig(), rng);

    // Heads-up: dealer is SB and acts first preflop
    expect(state.sbSeat).toBe(state.dealerSeat);
    expect(state.bbSeat).not.toBe(state.dealerSeat);
    expect(state.currentSeat).toBe(state.dealerSeat);

    const view0 = holdemEngine.projectStateForViewer(state, 0);
    const viewSpec = holdemEngine.projectStateForViewer(state, null);

    expect('deck' in view0).toBe(false);
    expect(view0.players.find((p) => p.seatIndex === 0)?.hole).toHaveLength(2);
    expect(view0.players.find((p) => p.seatIndex === 1)?.hole).toBeNull();
    expect(view0.players.find((p) => p.seatIndex === 1)?.hasCards).toBe(true);
    expect(viewSpec.players.every((p) => p.hole === null)).toBe(true);
  });

  it('locks re-raising for already-acted players after a short all-in that is less than min raise', () => {
    const seats = makeSeats(3);
    const rng = mulberry32(99);
    const state = holdemEngine.createInitialState(seats, { mode: 'hands', handLimit: 8, startingChips: 1000, smallBlind: 10 }, rng);

    // Arrange: dealer=0, sb=1, bb=2, currentSeat=0.
    // Force seat 0 to raise to 100, seat 1 has only 130 total so goes all-in to 130 (delta=30 < minRaiseDelta=80).
    state.dealerSeat = 0;
    state.sbSeat = 1;
    state.bbSeat = 2;
    state.currentSeat = 0;
    state.currentBet = 20;
    state.minRaiseDelta = 20;
    state.players[0].chips = 1000;
    state.players[0].streetBet = 0;
    state.players[0].handBet = 0;
    state.players[1].chips = 120;
    state.players[1].streetBet = 10;
    state.players[1].handBet = 10;
    state.players[2].chips = 980;
    state.players[2].streetBet = 20;
    state.players[2].handBet = 20;

    // Seat 0 raises to 100 (delta = 80)
    let next = applyHoldemAction(state, 0, { type: 'raise', to: 100 }, rng);
    expect(next.currentSeat).toBe(1);
    expect(next.minRaiseDelta).toBe(80);

    // Seat 1 pushes all-in to 130 (delta = 30 < 80 -> short all-in)
    next = applyHoldemAction(next, 1, { type: 'raise', to: 130 }, rng);
    expect(next.players[1].allIn).toBe(true);
    expect(next.currentSeat).toBe(2);

    // Seat 2 hasn't acted yet, so seat 2 CAN still raise
    expect(getHoldemActionBounds(next, 2).canRaise).toBe(true);
    // Seat 2 just calls 130
    next = applyHoldemAction(next, 2, { type: 'call' }, rng);
    expect(next.currentSeat).toBe(0);

    // Seat 0 already acted before the short all-in: can call 30 or fold, but CANNOT re-raise!
    const b0 = getHoldemActionBounds(next, 0);
    expect(b0.canCall).toBe(true);
    expect(b0.callAmount).toBe(30);
    expect(b0.canRaise).toBe(false);
  });

  it('completes full 2p, 4p, and 6p games in both fixed-hand and SNG modes while strictly conserving total chips', () => {
    const configs: Array<{ n: number; cfg: HoldemConfig; seed: number }> = [
      { n: 2, cfg: { mode: 'hands', handLimit: 8, startingChips: 500, smallBlind: 10 }, seed: 101 },
      { n: 4, cfg: { mode: 'hands', handLimit: 12, startingChips: 1000, smallBlind: 10 }, seed: 202 },
      { n: 6, cfg: { mode: 'hands', handLimit: 8, startingChips: 500, smallBlind: 10 }, seed: 303 },
      { n: 4, cfg: { mode: 'sng', handLimit: 12, startingChips: 500, smallBlind: 20 }, seed: 404 },
    ];

    for (const { n, cfg, seed } of configs) {
      const rng = mulberry32(seed);
      const totalChips = n * cfg.startingChips;
      let state = holdemEngine.createInitialState(makeSeats(n), cfg, rng);
      let steps = 0;

      while (state.phase !== 'finished' && steps < 4000) {
        const active = holdemEngine.getActiveSeats!(state);
        expect(active.length).toBeGreaterThan(0);
        const seat = active[0];
        const level: BotLevel = seat % 3 === 0 ? 'hard' : seat % 3 === 1 ? 'normal' : 'easy';
        const action = holdemEngine.chooseBotAction(state, seat, rng, level);
        expect(action).not.toBeNull();
        const res = holdemEngine.applyAction(state, seat, action!, rng);
        state = res.state;
        steps++;

        // Chip conservation invariant at every single step
        const onTable =
          state.phase === 'playing'
            ? state.players.reduce((sum, p) => sum + p.chips + p.handBet, 0)
            : state.players.reduce((sum, p) => sum + p.chips, 0);
        expect(onTable).toBe(totalChips);
      }

      expect(state.phase).toBe('finished');
      const result = holdemEngine.extractMatchResult(state);
      expect(result.participants).toHaveLength(n);
      expect(result.participants.reduce((sum, p) => sum + p.score, 0)).toBe(totalChips);
    }
  });

  it('shows clear skill advantage: hard bot outperforms easy bot over simulated 2p matches', () => {
    const seats = makeSeats(2);
    let hardWins = 0;
    let hardChipTotal = 0;
    let easyChipTotal = 0;
    const matches = 60;

    for (let m = 0; m < matches; m++) {
      const rng = mulberry32(1000 + m * 37);
      let state = holdemEngine.createInitialState(
        seats,
        { mode: 'hands', handLimit: 20, startingChips: 1000, smallBlind: 20 },
        rng,
      );
      let steps = 0;
      while (state.phase !== 'finished' && steps < 1000) {
        const seat = holdemEngine.getActiveSeats!(state)[0];
        const level: BotLevel = seat === 0 ? 'hard' : 'easy';
        const action = holdemEngine.chooseBotAction(state, seat, rng, level)!;
        state = holdemEngine.applyAction(state, seat, action, rng).state;
        steps++;
      }
      const p0 = state.players.find((p) => p.seatIndex === 0)!;
      const p1 = state.players.find((p) => p.seatIndex === 1)!;
      hardChipTotal += p0.chips;
      easyChipTotal += p1.chips;
      if (p0.chips > p1.chips) hardWins += 1;
    }

    expect(hardChipTotal).toBeGreaterThan(easyChipTotal);
    expect(hardWins).toBeGreaterThanOrEqual(matches * 0.52);
  });
});
