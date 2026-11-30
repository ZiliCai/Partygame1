import type { GomokuAction, GomokuColor, GomokuRuleset, GomokuState } from './types.js';

export const GOMOKU_SIZE = 15;
/** Star points of a 15×15 board: 天元 and the four 星. */
export const GOMOKU_STARS = [3 * 15 + 3, 3 * 15 + 11, 7 * 15 + 7, 11 * 15 + 3, 11 * 15 + 11];

export const GOMOKU_DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

const COLS = 'ABCDEFGHJKLMNOP';

/** Board coordinate as players read it: column letter (no I) and row counted from the bottom, e.g. H8. */
export function gomokuPointName(idx: number, size = GOMOKU_SIZE): string {
  const r = Math.floor(idx / size);
  const c = idx % size;
  return `${COLS[c] ?? c + 1}${size - r}`;
}

export function gomokuColorName(color: GomokuColor): string {
  return color === 0 ? '黑' : '白';
}

/** The run through `idx` in one direction, as cell indexes, for stones of `color`. */
function runThrough(board: readonly number[], size: number, idx: number, color: number, dr: number, dc: number): number[] {
  const r0 = Math.floor(idx / size);
  const c0 = idx % size;
  const cells = [idx];
  for (const sign of [1, -1]) {
    let r = r0 + dr * sign;
    let c = c0 + dc * sign;
    while (r >= 0 && r < size && c >= 0 && c < size && board[r * size + c] === color) {
      if (sign === 1) cells.push(r * size + c);
      else cells.unshift(r * size + c);
      r += dr * sign;
      c += dc * sign;
    }
  }
  return cells;
}

/** The longest line through `idx` when it holds five or more of its stone's colour, else empty. */
export function gomokuFiveAt(board: readonly number[], idx: number, size = GOMOKU_SIZE): number[] {
  const color = board[idx];
  if (color !== 0 && color !== 1) return [];
  let best: number[] = [];
  for (const [dr, dc] of GOMOKU_DIRS) {
    const run = runThrough(board, size, idx, color, dr, dc);
    if (run.length >= 5 && run.length > best.length) best = run;
  }
  return best;
}

/**
 * Why black may not play here under the rule set, or null when the move is allowed.
 * 'free' has no forbidden moves. 'renju' (黑棋禁手：三三、四四、长连) is not played yet; when it is,
 * only this function needs to learn the shapes — the engine, bots and board already ask it.
 */
export function gomokuForbiddenReason(
  _board: readonly number[],
  _idx: number,
  _color: GomokuColor,
  ruleset: GomokuRuleset,
): string | null {
  if (ruleset === 'free') return null;
  return null;
}

export function gomokuIsLegalPlace(s: GomokuState, seat: number, idx: number): boolean {
  if (s.phase !== 'play' || s.request || s.currentSeat !== seat) return false;
  if (!Number.isInteger(idx) || idx < 0 || idx >= s.board.length || s.board[idx] !== -1) return false;
  const p = s.players.find((x) => x.seatIndex === seat);
  if (!p) return false;
  return gomokuForbiddenReason(s.board, idx, p.color, s.config.ruleset) === null;
}

/** Stones the asker would take back if an undo is accepted: their last one and any reply after it. */
export function gomokuUndoCount(s: GomokuState, seat: number): number {
  const p = s.players.find((x) => x.seatIndex === seat);
  if (!p || s.moves.length === 0) return 0;
  // Colours alternate from black, so the last stone's colour follows from the move count.
  const lastColor = (s.moves.length - 1) % 2;
  if (lastColor === p.color) return 1;
  return s.moves.length >= 2 ? 2 : 0;
}

export function gomokuCanRequest(s: GomokuState, seat: number, kind: 'undo' | 'draw'): boolean {
  if (s.phase !== 'play' || s.request) return false;
  if (!s.players.some((p) => p.seatIndex === seat)) return false;
  if (s.refused[`${seat}:${kind}`] === s.moves.length) return false;
  if (kind === 'undo') return gomokuUndoCount(s, seat) > 0;
  return s.moves.length >= 10;
}

/** Moves and answers a seat may make right now (resigning and asking are always open and not listed). */
export function gomokuLegalActions(s: GomokuState, seat: number): GomokuAction[] {
  if (s.phase !== 'play') return [];
  if (s.request) {
    return s.request.fromSeat !== seat && s.players.some((p) => p.seatIndex === seat)
      ? [{ type: 'respond', accept: true }, { type: 'respond', accept: false }]
      : [];
  }
  if (s.currentSeat !== seat) return [];
  const out: GomokuAction[] = [];
  for (let i = 0; i < s.board.length; i++) {
    if (gomokuIsLegalPlace(s, seat, i)) out.push({ type: 'place', idx: i });
  }
  return out;
}
