import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { gomokuChooseMove } from './bot.js';
import { applyGomoku, createGomoku, gomokuEngine } from './engine.js';
import { gomokuFiveAt, gomokuPointName } from './rules.js';
import type { GomokuState } from './types.js';

function rng(seed = 11) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function seats(levels: [BotLevel, BotLevel] = ['normal', 'normal'], bots = true): RoomSeat[] {
  return levels.map((botLevel, i) => ({
    seatIndex: i, userId: `u${i}`, nickname: `棋手${i + 1}`, avatarId: 'a01', isBot: bots, isHost: i === 0, ready: true, connected: true, botLevel,
  }));
}

const at = (r: number, c: number) => r * 15 + c;

function fresh(): GomokuState {
  return createGomoku(seats(), { ruleset: 'free', first: 'seat0' });
}

function play(s: GomokuState, ...cells: number[]): GomokuState {
  for (const idx of cells) s = applyGomoku(s, s.currentSeat, { type: 'place', idx });
  return s;
}

describe('gomoku rules', () => {
  it('black moves first and five in a row wins', () => {
    let s = fresh();
    expect(s.players[0].color).toBe(0);
    expect(s.currentSeat).toBe(0);
    // Black on row 7, white on row 8.
    s = play(s, at(7, 3), at(8, 3), at(7, 4), at(8, 4), at(7, 5), at(8, 5), at(7, 6), at(8, 6));
    expect(s.phase).toBe('play');
    s = play(s, at(7, 7));
    expect(s.phase).toBe('finished');
    expect(s.winners).toEqual([0]);
    expect(s.endReason).toBe('five');
    expect([...s.winLine].sort((a, b) => a - b)).toEqual([at(7, 3), at(7, 4), at(7, 5), at(7, 6), at(7, 7)]);
  });

  it('counts diagonals and lines longer than five (free rule set)', () => {
    const board = Array(225).fill(-1);
    for (let k = 0; k < 6; k++) board[at(2 + k, 9 - k)] = 1;
    expect(gomokuFiveAt(board, at(4, 7)).length).toBe(6);
    board[at(4, 7)] = -1;
    expect(gomokuFiveAt(board, at(2, 9)).length).toBe(0);
  });

  it('refuses occupied points and moves out of turn', () => {
    const s = play(fresh(), at(7, 7));
    expect(() => applyGomoku(s, 1, { type: 'place', idx: at(7, 7) })).toThrow();
    expect(() => applyGomoku(s, 0, { type: 'place', idx: at(0, 0) })).toThrow();
    expect(() => applyGomoku(s, 1, { type: 'place', idx: 225 })).toThrow();
  });

  it('undo needs the opponent to agree, and takes back the asker\'s last stone and any reply', () => {
    let s = play(fresh(), at(7, 7), at(7, 8), at(8, 8));
    // White asks while it is white's turn: white's stone and black's reply go back.
    s = applyGomoku(s, 1, { type: 'request', kind: 'undo' });
    expect(() => applyGomoku(s, 1, { type: 'place', idx: at(0, 0) })).toThrow();
    const refused = applyGomoku(s, 0, { type: 'respond', accept: false });
    expect(refused.moves.length).toBe(3);
    expect(() => applyGomoku(refused, 1, { type: 'request', kind: 'undo' })).toThrow();
    s = applyGomoku(s, 0, { type: 'respond', accept: true });
    expect(s.moves).toEqual([at(7, 7)]);
    expect(s.board[at(7, 8)]).toBe(-1);
    expect(s.currentSeat).toBe(1);
    // Black asks right after its own stone: only that stone goes back.
    s = play(s, at(6, 6), at(5, 5));
    s = applyGomoku(s, 0, { type: 'request', kind: 'undo' });
    s = applyGomoku(s, 1, { type: 'respond', accept: true });
    expect(s.moves).toEqual([at(7, 7), at(6, 6)]);
    expect(s.currentSeat).toBe(0);
  });

  it('resigning ends the game for the other side; agreed draws rank both first', () => {
    const s = play(fresh(), at(7, 7));
    const resigned = applyGomoku(s, 0, { type: 'resign' });
    expect(resigned.winners).toEqual([1]);
    const r = gomokuEngine.extractMatchResult(resigned);
    expect(r.winnerSeatIndex).toBe(1);
    expect(r.participants.map((p) => p.rank)).toEqual([1, 2]);

    let d = play(fresh(), at(7, 7), at(7, 8), at(6, 7), at(6, 8), at(5, 6), at(5, 9), at(4, 4), at(4, 10), at(3, 3), at(3, 11));
    d = applyGomoku(d, 0, { type: 'request', kind: 'draw' });
    d = applyGomoku(d, 1, { type: 'respond', accept: true });
    expect(d.phase).toBe('finished');
    const dr = gomokuEngine.extractMatchResult(d);
    expect(dr.winnerSeatIndex).toBe(-1);
    expect(dr.participants.map((p) => p.rank)).toEqual([1, 1]);
  });

  it('does not change the state it was given', () => {
    const s = play(fresh(), at(7, 7));
    const before = JSON.stringify(s);
    applyGomoku(s, 1, { type: 'place', idx: at(7, 8) });
    expect(JSON.stringify(s)).toBe(before);
  });

  it('names points like players do', () => {
    expect(gomokuPointName(at(7, 7))).toBe('H8');
    expect(gomokuPointName(at(14, 0))).toBe('A1');
  });
});

describe('gomoku bots', () => {
  it('take a win and block an open four threat', () => {
    let s = fresh();
    s = play(s, at(7, 3), at(0, 0), at(7, 4), at(0, 2), at(7, 5), at(0, 4), at(7, 6));
    // White to move must block black's four.
    const block = gomokuChooseMove(s, 1, 'normal', rng());
    expect([at(7, 2), at(7, 7)]).toContain(block);
    const s2 = play(s, at(14, 14));
    expect([at(7, 2), at(7, 7)]).toContain(gomokuChooseMove(s2, 0, 'easy', rng()));
  });

  it('normal blocks an open three', () => {
    const s = play(fresh(), at(7, 5), at(0, 0), at(7, 6), at(0, 14), at(7, 7));
    expect([at(7, 4), at(7, 8), at(7, 3), at(7, 9)]).toContain(gomokuChooseMove(s, 1, 'normal', rng()));
  });

  it('hard finds a win by continuous fours', () => {
    // A closed three on row 7 and two stones on column 8: the four at (7,8) forces white's block,
    // then the column becomes an open four. Black wins with every white reply forced.
    let s = fresh();
    const black = [at(7, 5), at(7, 6), at(7, 7), at(5, 8), at(6, 8)];
    const white = [at(7, 4), at(14, 0), at(14, 2), at(14, 4), at(14, 6)];
    for (let k = 0; k < black.length; k++) s = play(s, black[k], white[k]);
    for (let step = 0; step < 6 && s.phase === 'play'; step++) {
      s = play(s, gomokuChooseMove(s, 0, 'hard', rng()));
      if (s.phase !== 'play') break;
      // White blocks the point that would complete five.
      s = play(s, gomokuChooseMove(s, 1, 'normal', rng()));
    }
    expect(s.winners).toEqual([0]);
  });

  for (const levels of [['easy', 'normal'], ['normal', 'hard'], ['hard', 'easy']] as Array<[BotLevel, BotLevel]>) {
    it(`${levels.join(' vs ')} play a full game to the end`, () => {
      const r = rng(levels.length + levels[0].length);
      let s = gomokuEngine.createInitialState(seats(levels), gomokuEngine.getDefaultConfig(), r);
      let guard = 0;
      while (s.phase !== 'finished' && guard++ < 400) {
        const seat = gomokuEngine.getCurrentTurnSeat(s)!;
        const action = gomokuEngine.chooseBotAction(s, seat, r, levels[seat]);
        expect(action).not.toBeNull();
        s = gomokuEngine.applyAction(s, seat, action!, r).state;
      }
      expect(s.phase).toBe('finished');
      const res = gomokuEngine.extractMatchResult(s);
      expect(res.participants.length).toBe(2);
    }, 20_000);
  }
});
