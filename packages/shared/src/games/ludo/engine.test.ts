import { describe, expect, it } from 'vitest';
import type { RoomSeat } from '../../types/common.js';
import {
  assignLudoColors,
  getRingTileColor,
  HOME_STRETCH_COORDS,
  LAUNCH_PAD_COORDS,
  RING_COORDS,
  toGlobalRingIndex,
} from './board.js';
import { getDefaultLudoConfig, ludoEngine } from './engine.js';

function makeSeats(count: number): RoomSeat[] {
  return Array.from({ length: count }, (_, idx) => ({
    seatIndex: idx,
    userId: `u${idx}`,
    nickname: `玩家${idx + 1}`,
    avatarId: 'fox',
    isBot: true,
    isHost: idx === 0,
    ready: true,
    connected: true,
  }));
}

function fixedRng(roll: number): () => number {
  return () => (roll - 0.5) / 6;
}

describe('Ludo board & engine', () => {
  it('defines 52 symmetric ring coordinates and consistent color mapping', () => {
    expect(RING_COORDS).toHaveLength(52);
    expect(assignLudoColors(2)).toEqual(['red', 'blue']);
    expect(assignLudoColors(4)).toEqual(['red', 'yellow', 'blue', 'green']);

    for (const color of ['red', 'yellow', 'blue', 'green'] as const) {
      for (let p = 2; p <= 50; p += 4) {
        expect(getRingTileColor(toGlobalRingIndex(color, p)!)).toBe(color);
      }
      // Progress 50 is the tip of the color's own home lane
      const tip = RING_COORDS[toGlobalRingIndex(color, 50)!];
      const lane = HOME_STRETCH_COORDS[color];
      expect(Math.abs(tip.x - lane[0].x) < 1e-6 || Math.abs(tip.y - lane[0].y) < 1e-6).toBe(true);
      expect(HOME_STRETCH_COORDS[color]).toHaveLength(6);
    }
  });

  it('allows takeoff with 5 or 6 under five_or_six and only 6 under six_only', () => {
    const seats = makeSeats(2);
    const state56 = ludoEngine.createInitialState(seats, {
      ...getDefaultLudoConfig(),
      takeoffRule: 'five_or_six',
    });
    const after5 = ludoEngine.applyAction(state56, 0, { type: 'roll' }, fixedRng(5)).state;
    expect(after5.phase).toBe('move');
    expect(ludoEngine.getLegalActions(after5, 0)).toHaveLength(4);

    const state6Only = ludoEngine.createInitialState(seats, {
      ...getDefaultLudoConfig(),
      takeoffRule: 'six_only',
    });
    const skipped = ludoEngine.applyAction(state6Only, 0, { type: 'roll' }, fixedRng(5)).state;
    expect(skipped.phase).toBe('roll');
    expect(skipped.currentTurnIdx).toBe(1);
  });

  it('executes same-color +4 jump, +12 shortcut flight, and chained jump+flight', () => {
    const seats = makeSeats(2);
    let state = ludoEngine.createInitialState(seats, getDefaultLudoConfig());

    // Put red piece 0 on launch pad (-1) and roll 2 -> progress 2 (same color) -> jump to 6
    state.players[0].pieces[0].progress = -1;
    state = ludoEngine.applyAction(state, 0, { type: 'roll' }, fixedRng(2)).state;
    state = ludoEngine.applyAction(state, 0, { type: 'move', pieceId: 0 }).state;
    expect(state.players[0].pieces[0].progress).toBe(6);

    // Put red piece 0 on 13, roll 1 -> lands on 14 -> jumps +4 to 18 -> flies +12 to 30
    state.currentTurnIdx = 0;
    state.phase = 'roll';
    state.players[0].pieces[0].progress = 13;
    state = ludoEngine.applyAction(state, 0, { type: 'roll' }, fixedRng(1)).state;
    state = ludoEngine.applyAction(state, 0, { type: 'move', pieceId: 0 }).state;
    expect(state.players[0].pieces[0].progress).toBe(30);
    expect(state.players[0].flights).toBe(1);

    // Put red piece 0 on 16, roll 2 -> lands directly on 18 -> flies +12 to 30 -> jumps +4 to 34
    state.currentTurnIdx = 0;
    state.phase = 'roll';
    state.players[0].pieces[0].progress = 16;
    state = ludoEngine.applyAction(state, 0, { type: 'roll' }, fixedRng(2)).state;
    state = ludoEngine.applyAction(state, 0, { type: 'move', pieceId: 0 }).state;
    expect(state.players[0].pieces[0].progress).toBe(34);
    expect(state.players[0].flights).toBe(2);
  });

  it('shortcut flight knocks back the opposite color piece on the crossed home lane tile', () => {
    const seats = makeSeats(2); // red vs blue
    let state = ludoEngine.createInitialState(seats, getDefaultLudoConfig());
    state.players[0].pieces[0].progress = 16;
    state.players[1].pieces[0].progress = 53; // blue home lane tile crossed by red's flight
    // The crossed tile must be geometrically on red's flight path
    const from = RING_COORDS[toGlobalRingIndex('red', 18)!];
    const to = RING_COORDS[toGlobalRingIndex('red', 30)!];
    const crossed = HOME_STRETCH_COORDS.blue[53 - 51];
    expect(crossed.x).toBeCloseTo((from.x + to.x) / 2, 1);
    expect(crossed.y).toBeCloseTo((from.y + to.y) / 2, 1);

    state = ludoEngine.applyAction(state, 0, { type: 'roll' }, fixedRng(2)).state;
    state = ludoEngine.applyAction(state, 0, { type: 'move', pieceId: 0 }).state;
    expect(state.players[1].pieces[0].progress).toBe(-2);
    expect(state.players[0].captures).toBe(1);
  });

  it('places every launch pad right next to its entry tile', () => {
    for (const color of ['red', 'yellow', 'blue', 'green'] as const) {
      const pad = LAUNCH_PAD_COORDS[color];
      const entry = RING_COORDS[toGlobalRingIndex(color, 1)!];
      expect(Math.hypot(pad.x - entry.x, pad.y - entry.y)).toBeLessThan(70);
    }
  });

  it('captures opponent piece on outer ring and sends it back to hangar', () => {
    const seats = makeSeats(2);
    let state = ludoEngine.createInitialState(seats, getDefaultLudoConfig());
    // Red ENTRY=29: progress 29 -> ringIdx 5. Blue ENTRY=3: progress 3 -> ringIdx 5!
    state.players[0].pieces[0].progress = 26;
    state.players[1].pieces[0].progress = 3; // Blue
    state = ludoEngine.applyAction(state, 0, { type: 'roll' }, fixedRng(3)).state;
    state = ludoEngine.applyAction(state, 0, { type: 'move', pieceId: 0 }).state;

    expect(state.players[0].pieces[0].progress).toBe(29);
    expect(state.players[1].pieces[0].progress).toBe(-2);
    expect(state.players[0].captures).toBe(1);
  });

  it('moves only the chosen plane when two share a tile and stacking is off (default)', () => {
    const seats = makeSeats(2);
    let state = ludoEngine.createInitialState(seats, getDefaultLudoConfig());
    expect(state.config.stackingEnabled).toBe(false);
    state.players[0].pieces[0].progress = 26;
    state.players[0].pieces[1].progress = 26;
    state = ludoEngine.applyAction(state, 0, { type: 'roll' }, fixedRng(3)).state;
    state = ludoEngine.applyAction(state, 0, { type: 'move', pieceId: 1 }).state;
    expect(state.players[0].pieces[1].progress).toBe(29);
    expect(state.players[0].pieces[0].progress).toBe(26);
  });

  it('handles friendly stacking movement and fortified defense', () => {
    const seats = makeSeats(2);
    let state = ludoEngine.createInitialState(seats, {
      ...getDefaultLudoConfig(),
      stackingEnabled: true,
    });
    // Two red pieces stacked at progress 26
    state.players[0].pieces[0].progress = 26;
    state.players[0].pieces[1].progress = 26;
    state = ludoEngine.applyAction(state, 0, { type: 'roll' }, fixedRng(3)).state;
    state = ludoEngine.applyAction(state, 0, { type: 'move', pieceId: 0 }).state;
    expect(state.players[0].pieces[0].progress).toBe(29);
    expect(state.players[0].pieces[1].progress).toBe(29);

    // Single blue piece at progress 1 rolls 2 -> hits ringIdx 5 where 2 red pieces sit -> blue bounces!
    state.players[1].pieces[0].progress = 1;
    state = ludoEngine.applyAction(state, 1, { type: 'roll' }, fixedRng(2)).state;
    state = ludoEngine.applyAction(state, 1, { type: 'move', pieceId: 0 }).state;
    expect(state.players[1].pieces[0].progress).toBe(-2);
    expect(state.players[0].pieces[0].progress).toBe(29);
    expect(state.players[0].pieces[1].progress).toBe(29);
  });

  it('applies three-sixes penalty and bounce-back near goal', () => {
    const seats = makeSeats(2);
    let state = ludoEngine.createInitialState(seats, {
      ...getDefaultLudoConfig(),
      threeSixesPenalty: true,
    });
    state.players[0].pieces[0].progress = 53;
    state = ludoEngine.applyAction(state, 0, { type: 'roll' }, fixedRng(5)).state;
    state = ludoEngine.applyAction(state, 0, { type: 'move', pieceId: 0 }).state;
    // 53 + 5 = 58 -> bounce back 56 - (58 - 56) = 54
    expect(state.players[0].pieces[0].progress).toBe(54);

    // Three consecutive 6s on red's turn
    state.currentTurnIdx = 0;
    state.phase = 'roll';
    state.consecutiveSixes = 2;
    state = ludoEngine.applyAction(state, 0, { type: 'roll' }, fixedRng(6)).state;
    expect(state.players[0].pieces[0].progress).toBe(-2);
    expect(state.currentTurnIdx).toBe(1);
    expect(state.consecutiveSixes).toBe(0);
  });

  it('completes 10 full 4-bot simulated games deterministically without errors', () => {
    for (let gameIdx = 0; gameIdx < 10; gameIdx++) {
      let seed = 1000 + gameIdx * 97;
      const rng = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };

      const seats = makeSeats(4);
      let state = ludoEngine.createInitialState(seats, getDefaultLudoConfig(), rng);
      let steps = 0;

      while (state.phase !== 'finished' && steps < 4000) {
        const turnSeat = ludoEngine.getCurrentTurnSeat(state);
        expect(turnSeat).not.toBeNull();
        const action = ludoEngine.chooseBotAction(state, turnSeat!, rng);
        expect(action).not.toBeNull();
        state = ludoEngine.applyAction(state, turnSeat!, action!, rng).state;
        steps++;
      }

      expect(state.phase).toBe('finished');
      expect(state.winnerSeatIndex).not.toBeNull();
      const result = ludoEngine.extractMatchResult(state);
      expect(result.participants).toHaveLength(4);
      expect(result.participants[0].rank).toBe(1);
      expect(result.participants[0].stats.finishedPieces).toBe(4);
    }
  });
});
