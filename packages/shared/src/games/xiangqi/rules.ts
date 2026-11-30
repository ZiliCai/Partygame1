import type { XqAction, XqCell, XqSide, XqState } from './types.js';

export const XQ_ROWS = 10;
export const XQ_COLS = 9;
export const XQ_KING = 1;
export const XQ_ADVISOR = 2;
export const XQ_ELEPHANT = 3;
export const XQ_HORSE = 4;
export const XQ_ROOK = 5;
export const XQ_CANNON = 6;
export const XQ_PAWN = 7;

/** Plies without a capture after which the game is drawn (60 回合). */
export const XQ_QUIET_LIMIT = 120;

const RED_NAMES = ['', '帅', '仕', '相', '马', '车', '炮', '兵'];
const BLACK_NAMES = ['', '将', '士', '象', '马', '车', '炮', '卒'];
const CN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const AR_NUM = ['', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function xqPieceName(cell: XqCell): string {
  if (cell === 0) return '';
  return cell > 0 ? RED_NAMES[cell] : BLACK_NAMES[-cell];
}

export function xqSideName(side: XqSide): string {
  return side === 1 ? '红方' : '黑方';
}

// prettier-ignore
export const XQ_INITIAL: readonly XqCell[] = [
  -5, -4, -3, -2, -1, -2, -3, -4, -5,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, -6, 0, 0, 0, 0, 0, -6, 0,
  -7, 0, -7, 0, -7, 0, -7, 0, -7,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  7, 0, 7, 0, 7, 0, 7, 0, 7,
  0, 6, 0, 0, 0, 0, 0, 6, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  5, 4, 3, 2, 1, 2, 3, 4, 5,
];

const inBoard = (r: number, c: number) => r >= 0 && r < XQ_ROWS && c >= 0 && c < XQ_COLS;
const inPalace = (r: number, c: number, side: number) => c >= 3 && c <= 5 && (side > 0 ? r >= 7 && r <= 9 : r >= 0 && r <= 2);
const ownHalf = (r: number, side: number) => (side > 0 ? r >= 5 : r <= 4);

const ORTHO: ReadonlyArray<readonly [number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const DIAG: ReadonlyArray<readonly [number, number]> = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
/** Horse jumps with the leg square (relative to the horse) that must be empty. */
const HORSE: ReadonlyArray<readonly [number, number, number, number]> = [
  [-2, -1, -1, 0], [-2, 1, -1, 0], [2, -1, 1, 0], [2, 1, 1, 0],
  [-1, -2, 0, -1], [1, -2, 0, -1], [-1, 2, 0, 1], [1, 2, 0, 1],
];

/** Pseudo-legal targets of the piece on `from` (ignores leaving one's own general in check). */
export function xqPseudoTargets(board: readonly XqCell[], from: number, out: number[] = []): number[] {
  const piece = board[from];
  if (piece === 0) return out;
  const side = piece > 0 ? 1 : -1;
  const kind = Math.abs(piece);
  const r0 = Math.floor(from / XQ_COLS);
  const c0 = from % XQ_COLS;
  const free = (r: number, c: number) => {
    const t = board[r * XQ_COLS + c];
    return t === 0 || (t > 0 ? 1 : -1) !== side;
  };
  switch (kind) {
    case XQ_KING:
      for (const [dr, dc] of ORTHO) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (inPalace(r, c, side) && free(r, c)) out.push(r * XQ_COLS + c);
      }
      break;
    case XQ_ADVISOR:
      for (const [dr, dc] of DIAG) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (inPalace(r, c, side) && free(r, c)) out.push(r * XQ_COLS + c);
      }
      break;
    case XQ_ELEPHANT:
      for (const [dr, dc] of DIAG) {
        const r = r0 + 2 * dr;
        const c = c0 + 2 * dc;
        // 塞象眼: the midpoint must be empty; elephants never cross the river.
        if (inBoard(r, c) && ownHalf(r, side) && board[(r0 + dr) * XQ_COLS + c0 + dc] === 0 && free(r, c)) {
          out.push(r * XQ_COLS + c);
        }
      }
      break;
    case XQ_HORSE:
      for (const [dr, dc, lr, lc] of HORSE) {
        const r = r0 + dr;
        const c = c0 + dc;
        // 蹩马腿: the square next to the horse in the long direction must be empty.
        if (inBoard(r, c) && board[(r0 + lr) * XQ_COLS + c0 + lc] === 0 && free(r, c)) out.push(r * XQ_COLS + c);
      }
      break;
    case XQ_ROOK:
      for (const [dr, dc] of ORTHO) {
        let r = r0 + dr;
        let c = c0 + dc;
        while (inBoard(r, c)) {
          const t = board[r * XQ_COLS + c];
          if (t === 0) out.push(r * XQ_COLS + c);
          else {
            if ((t > 0 ? 1 : -1) !== side) out.push(r * XQ_COLS + c);
            break;
          }
          r += dr;
          c += dc;
        }
      }
      break;
    case XQ_CANNON:
      for (const [dr, dc] of ORTHO) {
        let r = r0 + dr;
        let c = c0 + dc;
        let jumped = false;
        while (inBoard(r, c)) {
          const t = board[r * XQ_COLS + c];
          if (!jumped) {
            if (t === 0) out.push(r * XQ_COLS + c);
            else jumped = true;
          } else if (t !== 0) {
            // 炮隔子吃: exactly one piece in between.
            if ((t > 0 ? 1 : -1) !== side) out.push(r * XQ_COLS + c);
            break;
          }
          r += dr;
          c += dc;
        }
      }
      break;
    case XQ_PAWN: {
      const fwd = side > 0 ? -1 : 1;
      if (inBoard(r0 + fwd, c0) && free(r0 + fwd, c0)) out.push((r0 + fwd) * XQ_COLS + c0);
      if (!ownHalf(r0, side)) {
        for (const dc of [-1, 1]) {
          if (inBoard(r0, c0 + dc) && free(r0, c0 + dc)) out.push(r0 * XQ_COLS + c0 + dc);
        }
      }
      break;
    }
  }
  return out;
}

export function xqFindKing(board: readonly XqCell[], side: XqSide): number {
  const rows = side > 0 ? [7, 8, 9] : [0, 1, 2];
  for (const r of rows) {
    for (let c = 3; c <= 5; c++) if (board[r * XQ_COLS + c] === side * XQ_KING) return r * XQ_COLS + c;
  }
  return -1;
}

/**
 * The general of `side` is attacked, counting 将帅照面 (the generals facing on an open file) as an attack.
 * A missing general counts as attacked.
 */
export function xqInCheck(board: readonly XqCell[], side: XqSide): boolean {
  const k = xqFindKing(board, side);
  if (k < 0) return true;
  const kr = Math.floor(k / XQ_COLS);
  const kc = k % XQ_COLS;
  const enemy = -side;
  // Rooks, cannons and the facing general along the lines.
  for (const [dr, dc] of ORTHO) {
    let r = kr + dr;
    let c = kc + dc;
    let screens = 0;
    while (inBoard(r, c)) {
      const t = board[r * XQ_COLS + c];
      if (t !== 0) {
        if (screens === 0) {
          if (t === enemy * XQ_ROOK) return true;
          if (dc === 0 && t === enemy * XQ_KING) return true;
          screens = 1;
        } else {
          if (t === enemy * XQ_CANNON) return true;
          break;
        }
      }
      r += dr;
      c += dc;
    }
  }
  // Horses: a horse at k - jump attacks k when its own leg is free.
  for (const [dr, dc, lr, lc] of HORSE) {
    const hr = kr - dr;
    const hc = kc - dc;
    if (!inBoard(hr, hc) || board[hr * XQ_COLS + hc] !== enemy * XQ_HORSE) continue;
    if (board[(hr + lr) * XQ_COLS + hc + lc] === 0) return true;
  }
  // Pawns: from the front, or from the side (the general's half is always across their river).
  const enemyFwd = enemy > 0 ? -1 : 1;
  const pr = kr - enemyFwd;
  if (inBoard(pr, kc) && board[pr * XQ_COLS + kc] === enemy * XQ_PAWN) return true;
  for (const dc of [-1, 1]) {
    if (inBoard(kr, kc + dc) && board[kr * XQ_COLS + kc + dc] === enemy * XQ_PAWN) return true;
  }
  return false;
}

/** Whether moving from→to leaves the mover's own general safe (no 送将, no facing generals). */
export function xqIsSafeMove(board: XqCell[], from: number, to: number): boolean {
  const piece = board[from];
  const side: XqSide = piece > 0 ? 1 : -1;
  const captured = board[to];
  board[to] = piece;
  board[from] = 0;
  const safe = !xqInCheck(board, side);
  board[from] = piece;
  board[to] = captured;
  return safe;
}

/** Legal targets of the piece on `from` for its side. */
export function xqLegalTargets(board: readonly XqCell[], from: number): number[] {
  const work = [...board];
  return xqPseudoTargets(work, from).filter((to) => xqIsSafeMove(work, from, to));
}

/** All legal moves of `side` as [from, to] pairs. */
export function xqLegalMoves(board: readonly XqCell[], side: XqSide): Array<[number, number]> {
  const work = [...board];
  const out: Array<[number, number]> = [];
  const buf: number[] = [];
  for (let i = 0; i < 90; i++) {
    const p = work[i];
    if (p === 0 || (p > 0 ? 1 : -1) !== side) continue;
    buf.length = 0;
    for (const to of xqPseudoTargets(work, i, buf)) if (xqIsSafeMove(work, i, to)) out.push([i, to]);
  }
  return out;
}

export function xqHasLegalMove(board: readonly XqCell[], side: XqSide): boolean {
  const work = [...board];
  const buf: number[] = [];
  for (let i = 0; i < 90; i++) {
    const p = work[i];
    if (p === 0 || (p > 0 ? 1 : -1) !== side) continue;
    buf.length = 0;
    for (const to of xqPseudoTargets(work, i, buf)) if (xqIsSafeMove(work, i, to)) return true;
  }
  return false;
}

export function xqPositionKey(board: readonly XqCell[], side: XqSide): string {
  let s = side > 0 ? 'r' : 'b';
  for (const v of board) s += v === 0 ? '.' : v > 0 ? 'KABNRCP'[v - 1] : 'kabnrcp'[-v - 1];
  return s;
}

/** Neither side has a piece that can cross the river to attack (车马炮兵), so nobody can win. */
export function xqDeadMaterial(board: readonly XqCell[]): boolean {
  for (const v of board) {
    const k = Math.abs(v);
    if (k === XQ_HORSE || k === XQ_ROOK || k === XQ_CANNON || k === XQ_PAWN) return false;
  }
  return true;
}

/** Chinese notation of a move, read on the board before it is made (e.g. 炮二平五, 前车进一, 马8进7). */
export function xqNotation(board: readonly XqCell[], from: number, to: number): string {
  const piece = board[from];
  if (piece === 0) return '';
  const side = piece > 0 ? 1 : -1;
  const kind = Math.abs(piece);
  const fr = Math.floor(from / XQ_COLS);
  const fc = from % XQ_COLS;
  const tr = Math.floor(to / XQ_COLS);
  const tc = to % XQ_COLS;
  const nums = side > 0 ? CN_NUM : AR_NUM;
  const fileOf = (c: number) => (side > 0 ? XQ_COLS - c : c + 1);
  const name = xqPieceName(piece);

  // Same pieces on the same file are told apart by how far forward they stand.
  const same: number[] = [];
  for (let r = 0; r < XQ_ROWS; r++) if (board[r * XQ_COLS + fc] === piece) same.push(r);
  let head = `${name}${nums[fileOf(fc)]}`;
  if (same.length >= 2 && kind !== XQ_ADVISOR && kind !== XQ_ELEPHANT && kind !== XQ_KING) {
    const ordered = side > 0 ? same : [...same].reverse(); // front first
    const pos = ordered.indexOf(fr);
    let tag: string;
    if (same.length === 2) tag = pos === 0 ? '前' : '后';
    else if (same.length === 3) tag = ['前', '中', '后'][pos];
    else tag = CN_NUM[pos + 1];
    head = `${tag}${name}`;
  }

  const forward = side > 0 ? tr < fr : tr > fr;
  if (tr === fr) return `${head}平${nums[fileOf(tc)]}`;
  const dir = forward ? '进' : '退';
  const straight = kind === XQ_KING || kind === XQ_ROOK || kind === XQ_CANNON || kind === XQ_PAWN;
  return `${head}${dir}${straight ? nums[Math.abs(tr - fr)] : nums[fileOf(tc)]}`;
}

export type XqRepetitionVerdict = null | 'draw' | 'mover_loses' | 'mover_wins';

/**
 * 长将判负，其余重复判和 (simplified): when a move brings about the same position (same side to move)
 * for the third time since the last capture, look at the moves from its first occurrence on. A side that
 * gave check with every one of its moves there, while the other did not, loses. Otherwise it is a draw.
 * 长捉 and the finer 亚洲规则 cases are not judged separately — they count as a draw.
 */
export function xqRepetitionVerdict(
  s: Pick<XqState, 'keys' | 'moves' | 'quiet'>,
  newKey: string,
  newMoveChecks: boolean,
  captured: boolean,
): XqRepetitionVerdict {
  if (captured) return null;
  const windowStart = Math.max(0, s.keys.length - 1 - s.quiet);
  let first = -1;
  let count = 1;
  for (let i = windowStart; i < s.keys.length; i++) {
    if (s.keys[i] !== newKey) continue;
    if (first < 0) first = i;
    count += 1;
  }
  if (count < 3) return null;
  // Moves first..end were made by alternating sides; the new move is the mover's.
  const checks = [...s.moves.slice(first).map((m) => m.check), newMoveChecks];
  const moverChecks: boolean[] = [];
  const otherChecks: boolean[] = [];
  for (let k = checks.length - 1, mine = true; k >= 0; k--, mine = !mine) {
    (mine ? moverChecks : otherChecks).push(checks[k]);
  }
  const moverPerpetual = moverChecks.length > 0 && moverChecks.every(Boolean);
  const otherPerpetual = otherChecks.length > 0 && otherChecks.every(Boolean);
  if (moverPerpetual && !otherPerpetual) return 'mover_loses';
  if (otherPerpetual && !moverPerpetual) return 'mover_wins';
  return 'draw';
}

/** Moves the undo would take back for the asker: their last move and the reply after it, if any. */
export function xqUndoCount(s: XqState, seat: number): number {
  const p = s.players.find((x) => x.seatIndex === seat);
  if (!p || s.moves.length === 0) return 0;
  const last = s.moves[s.moves.length - 1];
  if ((last.piece > 0 ? 1 : -1) === p.side) return 1;
  return s.moves.length >= 2 ? 2 : 0;
}

export function xqCanRequest(s: XqState, seat: number, kind: 'undo' | 'draw'): boolean {
  if (s.phase !== 'play' || s.request) return false;
  if (!s.players.some((p) => p.seatIndex === seat)) return false;
  if (s.refused[`${seat}:${kind}`] === s.moves.length) return false;
  if (kind === 'undo') return xqUndoCount(s, seat) > 0;
  return s.moves.length >= 10;
}

export function xqLegalActions(s: XqState, seat: number): XqAction[] {
  if (s.phase !== 'play') return [];
  if (s.request) {
    return s.request.fromSeat !== seat && s.players.some((p) => p.seatIndex === seat)
      ? [{ type: 'respond', accept: true }, { type: 'respond', accept: false }]
      : [];
  }
  if (s.currentSeat !== seat) return [];
  return xqLegalMoves(s.board, s.side).map(([from, to]) => ({ type: 'move', from, to }));
}
