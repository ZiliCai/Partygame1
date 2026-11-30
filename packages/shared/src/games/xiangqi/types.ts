/** 1 = red (moves first, starts at the bottom rows 5–9), -1 = black (top rows 0–4). */
export type XqSide = 1 | -1;

/**
 * A cell holds 0 when empty, else side × piece kind:
 * 1 帅/将, 2 仕/士, 3 相/象, 4 马, 5 车, 6 炮, 7 兵/卒. Red is positive, black negative.
 */
export type XqCell = number;

/** Who plays red: seat 0, seat 1, or decided by lot. */
export type XqFirst = 'random' | 'seat0' | 'seat1';

export interface XqConfig {
  first: XqFirst;
}

export type XqPhase = 'play' | 'finished';

export type XqEndReason =
  | 'checkmate' // 将死
  | 'stalemate' // 困毙：无子可走也判负
  | 'resign'
  | 'perpetual_check' // 长将：一方连续将军造成局面三次重复，判负
  | 'repetition' // 其他三次重复局面，判和
  | 'move_limit' // 60 回合（120 步）未吃子，判和
  | 'material' // 双方都没有能过河进攻的子力，判和
  | 'agreed'; // 求和被接受

export type XqRequestKind = 'undo' | 'draw';

export interface XqRequest {
  kind: XqRequestKind;
  fromSeat: number;
}

export interface XqMoveRecord {
  from: number;
  to: number;
  piece: XqCell;
  captured: XqCell;
  /** The move put the other general in check. */
  check: boolean;
  /** Chinese notation, e.g. 炮二平五. */
  notation: string;
  /** Plies without a capture before this move (restored on undo). */
  quietBefore: number;
}

export interface XqPlayer {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  side: XqSide;
  undosUsed: number;
}

export type XqAction =
  | { type: 'move'; from: number; to: number }
  | { type: 'request'; kind: XqRequestKind }
  | { type: 'respond'; accept: boolean }
  | { type: 'cancel_request' }
  | { type: 'resign' };

export interface XqState {
  phase: XqPhase;
  config: XqConfig;
  /** 90 cells, index = row * 9 + col, row 0 at black's back rank. */
  board: XqCell[];
  /** Side to move. */
  side: XqSide;
  currentSeat: number;
  moves: XqMoveRecord[];
  /** Position keys: [initial, after move 1, after move 2, …]. Used for repetition. */
  keys: string[];
  /** Plies since the last capture. */
  quiet: number;
  /** The side to move is in check. */
  inCheck: boolean;
  request: XqRequest | null;
  /** `${seat}:${kind}` → number of moves when that request was refused. */
  refused: Record<string, number>;
  winners: number[];
  endReason: XqEndReason | null;
  seq: number;
  log: string[];
  players: XqPlayer[];
}

export interface XqView extends Omit<XqState, 'keys'> {
  viewer: number | null;
}
