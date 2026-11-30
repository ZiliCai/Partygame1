import type { BotLevel } from '../../types/common.js';
import {
  XQ_CANNON,
  XQ_COLS,
  XQ_HORSE,
  XQ_KING,
  XQ_PAWN,
  XQ_ROOK,
  xqCanRequest,
  xqInCheck,
  xqLegalMoves,
  xqPositionKey,
  xqPseudoTargets,
  xqRepetitionVerdict,
} from './rules.js';
import type { XqAction, XqCell, XqSide, XqState } from './types.js';

/**
 * Xiangqi bot: negamax alpha-beta on material and piece placement, with a capture-only quiescence.
 * - easy: one ply, no follow-up captures, a lot of noise — it hangs pieces.
 * - normal: three plies plus captures, small noise.
 * - hard: iterative deepening up to seven plies within a time budget.
 * At the root it never plays a move that loses by 长将, and treats a repetition draw as level.
 */

const VALUE = [0, 0, 120, 120, 270, 600, 285, 30];
const MATE = 100_000;

/** Placement bonus for a piece of `side` on row r, col c (red's view: red moves toward row 0). */
function placement(kind: number, side: number, r: number, c: number): number {
  const fr = side > 0 ? r : 9 - r; // rows from the enemy back rank (0) to one's own (9)
  const centre = 4 - Math.abs(c - 4);
  switch (kind) {
    case XQ_PAWN:
      if (fr >= 5) return fr === 5 && (c === 2 || c === 4 || c === 6) ? 5 : 0;
      // Crossed the river: worth much more, most near the palace, less on the last rank.
      return fr === 0 ? 20 : 40 + centre * 6 + (fr <= 3 && c >= 2 && c <= 6 ? 20 : 0);
    case XQ_HORSE:
      return centre * 6 + (fr <= 6 && fr >= 2 ? 12 : 0) - (c === 0 || c === 8 ? 15 : 0);
    case XQ_CANNON:
      return (c === 4 ? 12 : 0) + (fr >= 7 ? 4 : 0);
    case XQ_ROOK:
      return centre * 3 + (fr <= 4 ? 12 : 0) + (fr === 9 && (c === 0 || c === 8) ? -10 : 0);
    default:
      return 0;
  }
}

function evaluate(board: readonly XqCell[], side: XqSide): number {
  let score = 0;
  for (let i = 0; i < 90; i++) {
    const v = board[i];
    if (v === 0) continue;
    const s = v > 0 ? 1 : -1;
    const kind = v * s;
    const val = VALUE[kind] + placement(kind, s, Math.floor(i / XQ_COLS), i % XQ_COLS);
    score += s * val;
  }
  return score * side;
}

interface Search {
  board: XqCell[];
  nodes: number;
  deadline: number;
  stopped: boolean;
  quiescence: boolean;
}

function genMoves(board: readonly XqCell[], side: XqSide): number[] {
  const moves: number[] = [];
  const buf: number[] = [];
  for (let i = 0; i < 90; i++) {
    const p = board[i];
    if (p === 0 || (p > 0 ? 1 : -1) !== side) continue;
    buf.length = 0;
    xqPseudoTargets(board, i, buf);
    for (const to of buf) moves.push(i * 90 + to);
  }
  return moves;
}

/** Captures first, most valuable victim by least valuable attacker. */
function orderMoves(board: readonly XqCell[], moves: number[]): number[] {
  const keyed = moves.map((m) => {
    const victim = Math.abs(board[m % 90]);
    const attacker = Math.abs(board[Math.floor(m / 90)]);
    return { m, k: victim ? VALUE[victim] * 10 - VALUE[attacker] + (victim === XQ_KING ? 1e6 : 0) : 0 };
  });
  keyed.sort((a, b) => b.k - a.k);
  return keyed.map((x) => x.m);
}

function quiesce(st: Search, side: XqSide, alpha: number, beta: number, depth: number): number {
  st.nodes += 1;
  const stand = evaluate(st.board, side);
  if (stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  if (depth <= 0) return stand;
  const b = st.board;
  for (const m of orderMoves(b, genMoves(b, side))) {
    const to = m % 90;
    if (b[to] === 0) continue;
    const from = Math.floor(m / 90);
    const piece = b[from];
    const cap = b[to];
    b[to] = piece;
    b[from] = 0;
    if (!xqInCheck(b, side)) {
      const score = -quiesce(st, -side as XqSide, -beta, -alpha, depth - 1);
      b[from] = piece;
      b[to] = cap;
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    } else {
      b[from] = piece;
      b[to] = cap;
    }
  }
  return alpha;
}

function negamax(st: Search, side: XqSide, depth: number, alpha: number, beta: number, ply: number): number {
  if ((st.nodes & 1023) === 0 && Date.now() > st.deadline) st.stopped = true;
  if (st.stopped) return 0;
  st.nodes += 1;
  if (depth <= 0) return st.quiescence ? quiesce(st, side, alpha, beta, 4) : evaluate(st.board, side);
  const b = st.board;
  let best = -Infinity;
  let any = false;
  for (const m of orderMoves(b, genMoves(b, side))) {
    const from = Math.floor(m / 90);
    const to = m % 90;
    const piece = b[from];
    const cap = b[to];
    b[to] = piece;
    b[from] = 0;
    if (xqInCheck(b, side)) {
      b[from] = piece;
      b[to] = cap;
      continue;
    }
    any = true;
    const score = -negamax(st, -side as XqSide, depth - 1, -beta, -alpha, ply + 1);
    b[from] = piece;
    b[to] = cap;
    if (st.stopped) return 0;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  // No legal move: checkmated or stalemated — both lose in xiangqi.
  if (!any) return -MATE + ply;
  return best;
}

interface RootMove {
  from: number;
  to: number;
  /** Fixed result from the repetition rule, if this move triggers it. */
  fixed: number | null;
}

function rootMoves(s: XqState): RootMove[] {
  const out: RootMove[] = [];
  const board = [...s.board];
  for (const [from, to] of xqLegalMoves(board, s.side)) {
    const piece = board[from];
    const cap = board[to];
    board[to] = piece;
    board[from] = 0;
    const check = xqInCheck(board, -s.side as XqSide);
    const verdict = xqRepetitionVerdict(s, xqPositionKey(board, -s.side as XqSide), check, cap !== 0);
    board[from] = piece;
    board[to] = cap;
    const fixed = verdict === 'mover_loses' ? -MATE / 2 : verdict === 'mover_wins' ? MATE / 2 : verdict === 'draw' ? 0 : null;
    out.push({ from, to, fixed });
  }
  return out;
}

export function xqChooseMove(s: XqState, level: BotLevel, rng: () => number): [number, number] | null {
  const roots = rootMoves(s);
  if (roots.length === 0) return null;
  const st: Search = {
    board: [...s.board],
    nodes: 0,
    deadline: Date.now() + (level === 'hard' ? 700 : level === 'normal' ? 350 : 100),
    stopped: false,
    quiescence: level !== 'easy',
  };
  const maxDepth = level === 'hard' ? 7 : level === 'normal' ? 3 : 1;
  const noise = level === 'easy' ? 160 : level === 'normal' ? 12 : 2;
  const side = s.side;
  // Order by captures first so that a search cut short still looks at the obvious moves.
  const orderKey = new Map(orderMoves(s.board, roots.map((r) => r.from * 90 + r.to)).map((m, i) => [m, i]));
  let ordered = [...roots].sort((a, b) => orderKey.get(a.from * 90 + a.to)! - orderKey.get(b.from * 90 + b.to)!);
  let bestScores: Map<RootMove, number> | null = null;

  for (let depth = 1; depth <= maxDepth; depth++) {
    const scores = new Map<RootMove, number>();
    let alpha = -Infinity;
    for (const rm of ordered) {
      let score: number;
      if (rm.fixed !== null) score = rm.fixed;
      else {
        const b = st.board;
        const piece = b[rm.from];
        const cap = b[rm.to];
        b[rm.to] = piece;
        b[rm.from] = 0;
        // A window just below the best so far keeps near-equal moves comparable for the noise.
        score = -negamax(st, -side as XqSide, depth - 1, -Infinity, -(alpha - noise - 1), 1);
        b[rm.from] = piece;
        b[rm.to] = cap;
      }
      if (st.stopped) break;
      scores.set(rm, score);
      if (score > alpha) alpha = score;
    }
    if (st.stopped) {
      // An unfinished depth only counts when nothing deeper is known yet.
      if (!bestScores) bestScores = scores;
      break;
    }
    bestScores = scores;
    ordered = [...ordered].sort((a, b) => scores.get(b)! - scores.get(a)!);
    // A forced mate found: no need to look deeper.
    if (alpha >= MATE / 2) break;
  }

  const scored = [...(bestScores ?? new Map())].map(([rm, score]) => ({ rm, score: score + (rng() * 2 - 1) * noise }));
  if (scored.length === 0) return [roots[0].from, roots[0].to];
  scored.sort((a, b) => b.score - a.score);
  return [scored[0].rm.from, scored[0].rm.to];
}

export function xqBot(s: XqState, seat: number, level: BotLevel, rng: () => number): XqAction | null {
  if (s.phase !== 'play') return null;
  const me = s.players.find((p) => p.seatIndex === seat);
  if (!me) return null;
  if (s.request) {
    if (s.request.fromSeat === seat) return null;
    // Practice bots let people take moves back. A draw is taken when the bot is not clearly ahead.
    if (s.request.kind === 'undo') return { type: 'respond', accept: true };
    return { type: 'respond', accept: evaluate(s.board, me.side) < 150 };
  }
  if (s.currentSeat !== seat || me.side !== s.side) return null;
  // Far behind in a long game: offer a draw once.
  if (s.moves.length > 160 && evaluate(s.board, me.side) < -400 && xqCanRequest(s, seat, 'draw') && !s.refused[`${seat}:draw`]) {
    return { type: 'request', kind: 'draw' };
  }
  const move = xqChooseMove(s, level, rng);
  return move ? { type: 'move', from: move[0], to: move[1] } : null;
}

