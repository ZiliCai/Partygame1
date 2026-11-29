/** 超级幸运盒子 (Super Mega Lucky Box) replica. Rules: docs/luckybox/RULES.md */

export type LbBonus =
  | { kind: 'num'; n: number }
  | { kind: 'wild' }
  | { kind: 'star' }
  | { kind: 'bolt'; n: 1 | 2 }
  | { kind: 'moon' };

export interface LbBoxCard {
  id: number;
  /** 9 numbers, row-major. */
  grid: number[];
  /** Bonuses for rows 0-2 then columns 0-2 (line index 0-5). */
  lines: LbBonus[];
}

export interface LbBox {
  cardId: number;
  marks: boolean[];
  /** Line bonuses already earned (rows 0-2, cols 3-5). */
  claimed: boolean[];
  /** Round in which this box was filled (scored at that round's end). */
  doneRound: number | null;
}

/** A bonus waiting for the player to pick a square. */
export interface LbPending {
  kind: 'num' | 'wild';
  n?: number;
}

export type LbStatus = 'draft' | 'mark' | 'bonus' | 'done';

export interface LbPlayer {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatarId: string;
  isBot: boolean;
  boxes: LbBox[];
  bolts: number;
  moons: number;
  /** Stars per round (index = round - 1), counted up to 3. */
  stars: number[];
  /** Points from filled boxes per round. */
  boxPoints: number[];
  status: LbStatus;
  pending: LbPending[];
  /** Draft offer (private); how many to keep. */
  offer: number[];
  keep: number;
  /** Last square crossed this turn, for highlighting: [box, cell]. */
  lastMarks: Array<[number, number]>;
  /** Final breakdown, filled when the game ends. */
  final: LbFinal | null;
  stats: { filled: number; crosses: number; boltsUsed: number };
}

export interface LbFinal {
  stars: number;
  boxes: number;
  leftover: number;
  moons: number;
  total: number;
}

export interface LbLog {
  id: number;
  seatIndex: number;
  text: string;
  tone: 'info' | 'good' | 'round';
}

export interface LbConfig {
  /** Reserved for future variants. */
  _?: never;
}

export interface LbState {
  phase: 'draft' | 'play' | 'finished';
  round: number;
  /** Number cards revealed this round (current one is last). */
  revealed: number[];
  /** Remaining number cards for this round (hidden). */
  numberDeck: number[];
  numberDeckCount: number;
  boxDeck: number[];
  boxDeckCount: number;
  boxDiscard: number[];
  /** Two sets of box cards at 7+ players. */
  boxSets: 1 | 2;
  players: LbPlayer[];
  logs: LbLog[];
  seq: number;
  startedAt: number;
  winnerSeatIndices: number[];
}

export type LbAction =
  | { type: 'draft'; keep: number[] }
  /** Cross `cell` of box `box` for the revealed number; bolts are paid automatically. */
  | { type: 'mark'; box: number; cell: number }
  /** Resolve pending bonus `pending` on a square. */
  | { type: 'bonus'; pending: number; box: number; cell: number }
  /** Decline: nothing to cross (or not paying bolts). */
  | { type: 'skip' };
