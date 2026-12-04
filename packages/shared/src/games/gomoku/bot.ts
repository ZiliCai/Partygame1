import type { BotLevel } from '../../types/common.js';
import { GOMOKU_DIRS, gomokuCanRequest, gomokuFiveAt, gomokuForbiddenReason } from './rules.js';
import type { GomokuAction, GomokuColor, GomokuState } from './types.js';

/**
 * Gomoku bot. Every empty point near the stones gets a score for what it builds for the bot
 * (attack) and what it takes away from the opponent (defence), read from the line shapes through it.
 * - easy: weighs defence lightly and picks among the better points with a lot of noise.
 * - normal: plays the best scored point.
 * - hard: also searches continuous fours (VCF) for a forced win, and refuses points that leave the
 *   opponent one.
 */

type Shape = 'five' | 'open4' | 'four' | 'open3' | 'three' | 'open2' | 'two' | 'one' | 'none';

// Within a 9-cell window centred on the point ('1' own incl. the point, '0' empty, '2' blocked).
const SHAPES: Array<[Shape, string[]]> = [
  ['five', ['11111']],
  ['open4', ['011110']],
  ['four', ['11110', '01111', '11101', '10111', '11011']],
  ['open3', ['011100', '001110', '011010', '010110']],
  ['three', ['11100', '00111', '11010', '01011', '10110', '01101', '10011', '11001', '10101', '211100', '001112']],
  ['open2', ['001100', '011000', '000110', '001010', '010100', '010010']],
  ['two', ['11000', '00011', '10100', '00101', '10010', '01001', '10001']],
];

function windowString(board: readonly number[], size: number, idx: number, color: number, dr: number, dc: number): string {
  const r0 = Math.floor(idx / size);
  const c0 = idx % size;
  let out = '';
  for (let k = -4; k <= 4; k++) {
    if (k === 0) {
      out += '1';
      continue;
    }
    const r = r0 + dr * k;
    const c = c0 + dc * k;
    if (r < 0 || r >= size || c < 0 || c >= size) out += '2';
    else {
      const v = board[r * size + c];
      out += v === -1 ? '0' : v === color ? '1' : '2';
    }
  }
  return out;
}

function shapeOf(line: string): Shape {
  for (const [shape, patterns] of SHAPES) {
    for (const p of patterns) {
      let from = line.indexOf(p);
      while (from !== -1) {
        if (from <= 4 && from + p.length > 4) return shape;
        from = line.indexOf(p, from + 1);
      }
    }
  }
  return 'one';
}

const SHAPE_SCORE: Record<Shape, number> = {
  five: 0,
  open4: 0,
  four: 1200,
  open3: 1000,
  three: 150,
  open2: 120,
  two: 15,
  one: 2,
  none: 0,
};

/** How good it is for `color` to have a stone on `idx` (assumed empty). */
export function gomokuPointValue(board: readonly number[], size: number, idx: number, color: number): number {
  let fours = 0;
  let open3 = 0;
  let sum = 0;
  for (const [dr, dc] of GOMOKU_DIRS) {
    const shape = shapeOf(windowString(board, size, idx, color, dr, dc));
    if (shape === 'five') return 10_000_000;
    if (shape === 'open4') return 1_000_000;
    if (shape === 'four') fours += 1;
    if (shape === 'open3') open3 += 1;
    sum += SHAPE_SCORE[shape];
  }
  if (fours >= 2) return 900_000;
  if (fours >= 1 && open3 >= 1) return 500_000;
  if (open3 >= 2) return 100_000;
  return sum;
}

/** Empty points within `radius` of any stone; the centre on an empty board. */
function candidates(board: readonly number[], size: number, radius = 2): number[] {
  const near = new Uint8Array(board.length);
  let any = false;
  for (let i = 0; i < board.length; i++) {
    if (board[i] === -1) continue;
    any = true;
    const r0 = Math.floor(i / size);
    const c0 = i % size;
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r >= 0 && r < size && c >= 0 && c < size) near[r * size + c] = 1;
      }
    }
  }
  if (!any) return [Math.floor(size / 2) * size + Math.floor(size / 2)];
  const out: number[] = [];
  for (let i = 0; i < board.length; i++) if (near[i] && board[i] === -1) out.push(i);
  return out;
}

/** Points where `color` would complete five. */
function fivePoints(board: number[], size: number, color: number, around?: number): number[] {
  const out: number[] = [];
  const cells = around === undefined ? candidates(board, size, 1) : lineCells(size, around);
  for (const i of cells) {
    if (board[i] !== -1) continue;
    board[i] = color;
    if (gomokuFiveAt(board, i, size).length >= 5) out.push(i);
    board[i] = -1;
  }
  return out;
}

/** Cells on the four lines through `idx`, up to four steps away. */
function lineCells(size: number, idx: number): number[] {
  const r0 = Math.floor(idx / size);
  const c0 = idx % size;
  const out: number[] = [];
  for (const [dr, dc] of GOMOKU_DIRS) {
    for (let k = -4; k <= 4; k++) {
      if (k === 0) continue;
      const r = r0 + dr * k;
      const c = c0 + dc * k;
      if (r >= 0 && r < size && c >= 0 && c < size) out.push(r * size + c);
    }
  }
  return out;
}

/**
 * Victory by continuous fours: `color` keeps making fours, each forcing the single block, until one
 * cannot be blocked. Returns the first move of such a sequence, or -1.
 */
function vcf(board: number[], size: number, color: number, depth: number, deadline: number): number {
  const opp = 1 - color;
  const own = fivePoints(board, size, color);
  if (own.length > 0) return own[0];
  if (depth <= 0 || Date.now() > deadline) return -1;
  // The opponent already threatens five: a four that does not win is too slow.
  if (fivePoints(board, size, opp).length > 0) return -1;
  for (const i of candidates(board, size, 1)) {
    board[i] = color;
    const threats = fivePoints(board, size, color, i);
    let win = false;
    if (threats.length >= 2) win = true;
    else if (threats.length === 1) {
      const block = threats[0];
      board[block] = opp;
      // Blocking may make the opponent's own five: then our sequence fails.
      if (gomokuFiveAt(board, block, size).length < 5) win = vcf(board, size, color, depth - 1, deadline) !== -1;
      board[block] = -1;
    }
    board[i] = -1;
    if (win) return i;
  }
  return -1;
}

function noisyPick(scored: Array<{ idx: number; score: number }>, top: number, rng: () => number): number {
  const pool = scored.slice(0, Math.max(1, top));
  const weights = pool.map((_, k) => 1 / (k + 1));
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  for (let k = 0; k < pool.length; k++) {
    roll -= weights[k];
    if (roll <= 0) return pool[k].idx;
  }
  return pool[0].idx;
}

export function gomokuChooseMove(s: GomokuState, color: GomokuColor, level: BotLevel, rng: () => number): number {
  const size = s.size;
  const board = [...s.board];
  const opp = 1 - color;
  const legal = (i: number) => board[i] === -1 && gomokuForbiddenReason(board, i, color, s.config.ruleset) === null;
  const cands = candidates(board, size).filter(legal);
  if (cands.length === 0) {
    const any = board.findIndex((_, i) => legal(i));
    return any;
  }
  if (s.moves.length === 0) return cands[0];

  // Never miss a win, and block an immediate five (easy sometimes misses the block).
  const win = fivePoints(board, size, color).filter(legal);
  if (win.length > 0) return win[0];
  const mustBlock = fivePoints(board, size, opp).filter(legal);
  if (mustBlock.length > 0 && (level !== 'easy' || rng() < 0.9)) return mustBlock[0];

  if (level === 'hard') {
    const deadline = Date.now() + 250;
    const forced = vcf(board, size, color, 10, deadline);
    if (forced !== -1 && legal(forced)) return forced;
  }

  const defenseWeight = level === 'easy' ? 0.55 : 0.9;
  const scored = cands
    .map((idx) => {
      const attack = gomokuPointValue(board, size, idx, color);
      const defense = gomokuPointValue(board, size, idx, opp);
      const noise = level === 'easy' ? 0.6 + rng() * 0.8 : 1 + rng() * 0.04;
      return { idx, score: (attack + defense * defenseWeight) * noise };
    })
    .sort((a, b) => b.score - a.score);

  if (level === 'easy') return noisyPick(scored, 5, rng);
  if (level === 'normal') return scored[0].idx;

  // Hard: of the best few points, avoid one that hands the opponent a forced win.
  const deadline = Date.now() + 350;
  for (const { idx } of scored.slice(0, 8)) {
    board[idx] = color;
    const theirs = Date.now() < deadline ? vcf(board, size, opp, 8, deadline) : -1;
    board[idx] = -1;
    if (theirs === -1) return idx;
  }
  return scored[0].idx;
}

export function gomokuBot(s: GomokuState, seat: number, level: BotLevel, rng: () => number): GomokuAction | null {
  if (s.phase !== 'play') return null;
  const me = s.players.find((p) => p.seatIndex === seat);
  if (!me) return null;
  if (s.request) {
    if (s.request.fromSeat === seat) return null;
    // Practice bots let people take moves back. A draw is taken only when the bot is not ahead.
    if (s.request.kind === 'undo') return { type: 'respond', accept: true };
    const board = s.board;
    let mine = 0;
    let theirs = 0;
    for (const i of candidates(board, s.size, 1)) {
      mine = Math.max(mine, gomokuPointValue(board, s.size, i, me.color));
      theirs = Math.max(theirs, gomokuPointValue(board, s.size, i, 1 - me.color));
    }
    return { type: 'respond', accept: theirs >= mine || s.moves.length > 150 };
  }
  if (s.currentSeat !== seat) return null;
  // A long, crowded game the bot cannot win any more: offer peace once.
  if (s.moves.length > 180 && gomokuCanRequest(s, seat, 'draw') && !s.refused[`${seat}:draw`]) {
    return { type: 'request', kind: 'draw' };
  }
  const idx = gomokuChooseMove(s, me.color, level, rng);
  return idx >= 0 ? { type: 'place', idx } : null;
}
