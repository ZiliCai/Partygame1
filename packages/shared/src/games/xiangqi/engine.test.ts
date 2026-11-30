import { describe, expect, it } from 'vitest';
import type { BotLevel, RoomSeat } from '../../types/common.js';
import { xqChooseMove } from './bot.js';
import { applyXiangqi, createXiangqi, xiangqiEngine } from './engine.js';
import { XQ_INITIAL, xqInCheck, xqLegalMoves, xqLegalTargets, xqNotation, xqPositionKey } from './rules.js';
import type { XqCell, XqSide, XqState } from './types.js';

function rng(seed = 5) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function seats(levels: [BotLevel, BotLevel] = ['easy', 'easy']): RoomSeat[] {
  return levels.map((botLevel, i) => ({
    seatIndex: i, userId: `u${i}`, nickname: `棋手${i + 1}`, avatarId: 'a01', isBot: true, isHost: i === 0, ready: true, connected: true, botLevel,
  }));
}

const at = (r: number, c: number) => r * 9 + c;

/** Seat 0 plays red. */
function fresh(): XqState {
  return createXiangqi(seats(), { first: 'seat0' });
}

/** A position with only the given pieces, `side` to move. */
function setup(pieces: Array<[number, number, XqCell]>, side: XqSide = 1): XqState {
  const s = fresh();
  s.board = Array(90).fill(0);
  for (const [r, c, v] of pieces) s.board[at(r, c)] = v;
  s.side = side;
  s.currentSeat = side === 1 ? 0 : 1;
  s.keys = [xqPositionKey(s.board, side)];
  s.inCheck = xqInCheck(s.board, side);
  return s;
}

function move(s: XqState, from: number, to: number): XqState {
  return applyXiangqi(s, s.currentSeat, { type: 'move', from, to });
}

describe('xiangqi moves', () => {
  it('has 44 opening moves and red starts', () => {
    const s = fresh();
    expect(s.side).toBe(1);
    expect(s.players[0].side).toBe(1);
    expect(xqLegalMoves(s.board, 1).length).toBe(44);
    expect(xqLegalMoves(s.board, -1).length).toBe(44);
  });

  it('蹩马腿: a blocked leg stops the horse', () => {
    const board = [...XQ_INITIAL];
    expect(xqLegalTargets(board, at(9, 1)).sort()).toEqual([at(7, 0), at(7, 2)].sort());
    board[at(8, 1)] = 7;
    expect(xqLegalTargets(board, at(9, 1))).toEqual([]);
  });

  it('塞象眼 and elephants stay on their side of the river', () => {
    const board = [...XQ_INITIAL];
    expect(xqLegalTargets(board, at(9, 2)).sort()).toEqual([at(7, 0), at(7, 4)].sort());
    board[at(8, 3)] = -7;
    expect(xqLegalTargets(board, at(9, 2))).toEqual([at(7, 0)]);
    const s = setup([[9, 4, 1], [0, 3, -1], [5, 2, 3]]);
    expect(xqLegalTargets(s.board, at(5, 2)).sort()).toEqual([at(7, 0), at(7, 4)].sort());
  });

  it('炮隔子吃: the cannon captures only over exactly one piece', () => {
    const t = xqLegalTargets(XQ_INITIAL, at(7, 1));
    expect(t).toContain(at(0, 1)); // over the black cannon onto the horse
    expect(t).not.toContain(at(2, 1)); // cannot take the screen itself
  });

  it('pawns move sideways only after crossing the river', () => {
    expect(xqLegalTargets(XQ_INITIAL, at(6, 0))).toEqual([at(5, 0)]);
    const s = setup([[9, 4, 1], [0, 3, -1], [4, 2, 7]]);
    expect(xqLegalTargets(s.board, at(4, 2)).sort((a, b) => a - b)).toEqual([at(3, 2), at(4, 1), at(4, 3)].sort((a, b) => a - b));
  });

  it('将帅不能照面: the last piece between the generals cannot leave the file', () => {
    const s = setup([[9, 4, 1], [0, 4, -1], [5, 4, 5]]);
    expect(xqLegalTargets(s.board, at(5, 4)).every((to) => to % 9 === 4)).toBe(true);
    // The general may not step onto an open file facing the other one.
    const k = setup([[9, 3, 1], [0, 4, -1]]);
    expect(xqLegalTargets(k.board, at(9, 3))).not.toContain(at(9, 4));
  });

  it('不能送将: a pinned piece may not expose its general', () => {
    const s = setup([[9, 4, 1], [0, 3, -1], [7, 4, 4], [2, 4, -5]]);
    expect(xqLegalTargets(s.board, at(7, 4))).toEqual([]);
    expect(() => move(s, at(7, 4), at(5, 3))).toThrow();
  });

  it('writes Chinese notation', () => {
    expect(xqNotation(XQ_INITIAL, at(7, 7), at(7, 4))).toBe('炮二平五');
    expect(xqNotation(XQ_INITIAL, at(0, 7), at(2, 6))).toBe('马8进7');
    expect(xqNotation(XQ_INITIAL, at(9, 8), at(8, 8))).toBe('车一进一');
    expect(xqNotation(XQ_INITIAL, at(6, 4), at(5, 4))).toBe('兵五进一');
    const two = setup([[9, 4, 1], [0, 3, -1], [5, 0, 5], [8, 0, 5]]);
    expect(xqNotation(two.board, at(5, 0), at(5, 1))).toBe('前车平八');
    expect(xqNotation(two.board, at(8, 0), at(7, 0))).toBe('后车进一');
  });
});

describe('xiangqi endings', () => {
  it('checkmate wins', () => {
    const s = setup([[9, 3, 1], [0, 4, -1], [1, 8, 5], [5, 0, 5]]);
    const end = move(s, at(5, 0), at(0, 0));
    expect(end.phase).toBe('finished');
    expect(end.endReason).toBe('checkmate');
    expect(end.winners).toEqual([0]);
  });

  it('困毙: no legal move loses even without check', () => {
    const s = setup([[9, 4, 1], [0, 3, -1], [2, 8, 5]]);
    const end = move(s, at(2, 8), at(1, 8));
    expect(end.inCheck).toBe(false);
    expect(end.endReason).toBe('stalemate');
    expect(end.winners).toEqual([0]);
  });

  it('长将判负: repeating a position by checking every move loses', () => {
    let s = setup([[9, 5, 1], [0, 4, -1], [5, 0, 5], [3, 0, -7]]);
    const cycle: Array<[number, number]> = [
      [at(5, 0), at(5, 4)], [at(0, 4), at(0, 3)], [at(5, 4), at(5, 3)], [at(0, 3), at(0, 4)],
      [at(5, 3), at(5, 4)], [at(0, 4), at(0, 3)], [at(5, 4), at(5, 3)], [at(0, 3), at(0, 4)],
    ];
    for (const [f, t] of cycle) s = move(s, f, t);
    expect(s.phase).toBe('play');
    // The bot will not play the losing repetition.
    const pick = xqChooseMove(s, 'normal', rng());
    expect(pick).not.toEqual([at(5, 3), at(5, 4)]);
    const end = move(s, at(5, 3), at(5, 4));
    expect(end.endReason).toBe('perpetual_check');
    expect(end.winners).toEqual([1]);
  });

  it('a repetition without perpetual check is a draw', () => {
    let s = fresh();
    const shuffle: Array<[number, number]> = [
      [at(9, 1), at(7, 2)], [at(0, 1), at(2, 2)], [at(7, 2), at(9, 1)], [at(2, 2), at(0, 1)],
    ];
    for (let k = 0; k < 2; k++) for (const [f, t] of shuffle) s = move(s, f, t);
    expect(s.phase).toBe('finished');
    expect(s.endReason).toBe('repetition');
    expect(xiangqiEngine.extractMatchResult(s).participants.map((p) => p.rank)).toEqual([1, 1]);
  });

  it('60 moves without a capture is a draw', () => {
    const s = fresh();
    s.quiet = 119;
    const end = move(s, at(7, 7), at(7, 4));
    expect(end.endReason).toBe('move_limit');
  });

  it('undo, draw offers and resigning', () => {
    let s = move(fresh(), at(7, 7), at(7, 4));
    s = move(s, at(0, 7), at(2, 6));
    s = applyXiangqi(s, 0, { type: 'request', kind: 'undo' });
    expect(() => move(s, at(9, 7), at(7, 6))).toThrow();
    s = applyXiangqi(s, 1, { type: 'respond', accept: true });
    expect(s.moves.length).toBe(0);
    expect(s.board).toEqual([...XQ_INITIAL]);
    expect(s.currentSeat).toBe(0);
    expect(s.keys.length).toBe(1);
    expect(() => applyXiangqi(s, 0, { type: 'request', kind: 'draw' })).toThrow();
    const r = applyXiangqi(s, 1, { type: 'resign' });
    expect(r.winners).toEqual([0]);
    expect(xiangqiEngine.extractMatchResult(r).winnerSeatIndex).toBe(0);
  });

  it('does not change the state it was given, and hides position keys from viewers', () => {
    const s = fresh();
    const before = JSON.stringify(s);
    move(s, at(7, 7), at(7, 4));
    expect(JSON.stringify(s)).toBe(before);
    expect('keys' in xiangqiEngine.projectStateForViewer(s, 0)).toBe(false);
  });
});

describe('xiangqi bots', () => {
  it('normal takes a free rook and finds mate in one', () => {
    const s = setup([[9, 4, 1], [0, 3, -1], [5, 0, 5], [5, 6, -5], [0, 8, -4]]);
    expect(xqChooseMove(s, 'normal', rng())).toEqual([at(5, 0), at(5, 6)]);
    const m = setup([[9, 3, 1], [0, 4, -1], [1, 8, 5], [5, 0, 5], [3, 8, -7]]);
    expect(xqChooseMove(m, 'hard', rng())).toEqual([at(5, 0), at(0, 0)]);
  });

  it('hard answers within its time budget', () => {
    let s = fresh();
    for (const [f, t] of [[at(7, 7), at(7, 4)], [at(0, 7), at(2, 6)], [at(9, 7), at(7, 6)], [at(0, 8), at(0, 7)]] as const) s = move(s, f, t);
    const t0 = Date.now();
    const m = xqChooseMove(s, 'hard', rng());
    expect(m).not.toBeNull();
    expect(Date.now() - t0).toBeLessThan(2000);
  });

  it('easy bots play a game until it ends', () => {
    const r = rng(9);
    let s = xiangqiEngine.createInitialState(seats(), xiangqiEngine.getDefaultConfig(), r);
    let guard = 0;
    while (s.phase !== 'finished' && guard++ < 3000) {
      const seat = xiangqiEngine.getCurrentTurnSeat(s)!;
      const action = xiangqiEngine.chooseBotAction(s, seat, r, 'easy');
      expect(action).not.toBeNull();
      s = xiangqiEngine.applyAction(s, seat, action!, r).state;
    }
    expect(s.phase).toBe('finished');
    expect(xiangqiEngine.extractMatchResult(s).participants.length).toBe(2);
  }, 60_000);
});
