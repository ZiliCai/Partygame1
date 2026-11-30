/** 0 = black (moves first), 1 = white. */
export type GomokuColor = 0 | 1;

/**
 * Rule sets. Only 'free' (无禁手：五连或更长都算赢) is played today. 'renju' is reserved for black's
 * forbidden moves (三三、四四、长连); `gomokuForbiddenReason` is the single place that will check them.
 */
export type GomokuRuleset = 'free' | 'renju';

/** Who holds black: seat 0, seat 1, or decided by lot when the game starts. */
export type GomokuFirst = 'random' | 'seat0' | 'seat1';

export interface GomokuConfig {
  ruleset: GomokuRuleset;
  first: GomokuFirst;
}

export type GomokuPhase = 'play' | 'finished';

export type GomokuEndReason = 'five' | 'resign' | 'full' | 'agreed';

export type GomokuRequestKind = 'undo' | 'draw';

export interface GomokuRequest {
  kind: GomokuRequestKind;
  fromSeat: number;
}

export interface GomokuPlayer {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  color: GomokuColor;
  stones: number;
  undosUsed: number;
}

export type GomokuAction =
  | { type: 'place'; idx: number }
  | { type: 'request'; kind: GomokuRequestKind }
  | { type: 'respond'; accept: boolean }
  | { type: 'cancel_request' }
  | { type: 'resign' };

export interface GomokuState {
  phase: GomokuPhase;
  config: GomokuConfig;
  size: number;
  /** size*size cells: -1 empty, 0 black, 1 white. Index = row * size + col. */
  board: number[];
  /** Every stone in the order it was placed. */
  moves: number[];
  currentSeat: number;
  request: GomokuRequest | null;
  /**
   * After a refused request the asker waits for the next stone before asking the same again:
   * `${seat}:${kind}` → length of `moves` when it was refused.
   */
  refused: Record<string, number>;
  winners: number[];
  endReason: GomokuEndReason | null;
  /** The five (or more) that won, when there is one. */
  winLine: number[];
  seq: number;
  log: string[];
  players: GomokuPlayer[];
}

export interface GomokuView extends GomokuState {
  viewer: number | null;
}
